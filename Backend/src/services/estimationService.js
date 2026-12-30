const Property = require("../models/Property");
const { toSqft } = require("./comparisonService");
const {
  ALLOWED_PROPERTY_TYPES,
  ALLOWED_LISTING_TYPES,
  ALLOWED_FURNISHING_TYPES,
} = require("./propertySearchService");

const MIN_COMPARABLES = 2;
const MAX_COMPARABLE_SCAN = 100;

const DISCLAIMER_TEXT =
  "PropNexa provides indicative estimates based on available listing data. These estimates are not professional property valuations, guaranteed market prices, or financial advice. Actual transaction values may differ.";

// Conservative furnishing adjustment relative to baseline unfurnished
const FURNISHING_FACTOR = {
  furnished: 1.08,
  "semi-furnished": 1.03,
  unfurnished: 1.0,
};

const norm = (val) => String(val || "").trim().toLowerCase();

const escapeRegex = (str) =>
  str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const quantile = (sorted, q) => {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
};

/**
 * Pure, deterministic IQR outlier filter (applied when sample size >= 4).
 */
const filterOutliersIQR = (items) => {
  if (items.length < 4) {
    return { cleaned: items, outliersRemoved: 0 };
  }
  const rates = items.map((i) => i.ratePerSqft).sort((a, b) => a - b);
  const q1 = quantile(rates, 0.25);
  const q3 = quantile(rates, 0.75);
  const iqr = q3 - q1;

  if (iqr === 0) {
    return { cleaned: items, outliersRemoved: 0 };
  }

  const lower = q1 - 1.5 * iqr;
  const upper = q3 + 1.5 * iqr;
  const cleaned = items.filter((i) => i.ratePerSqft >= lower && i.ratePerSqft <= upper);

  // Never discard everything if data is naturally spread wide
  if (cleaned.length < MIN_COMPARABLES) {
    return { cleaned: items, outliersRemoved: 0 };
  }

  return { cleaned, outliersRemoved: items.length - cleaned.length };
};

/**
 * Pure deterministic estimation calculation from eligible comparable records.
 * Strictly separates sale and rent; returns honest insufficient_data if < MIN_COMPARABLES.
 */
const calculateEstimateFromComparables = (
  target,
  rawComparables = [],
  { locationScope = "city" } = {}
) => {
  const listingType = norm(target.listingType);
  const targetAreaSqft = toSqft(target.area, target.areaUnit);
  const targetId = target._id ? String(target._id) : null;
  const targetFurnishing = norm(target.furnishing) || "unfurnished";
  const isRent = listingType === "rent";

  if (!ALLOWED_LISTING_TYPES.includes(listingType)) {
    return {
      status: "invalid_input",
      listingType,
      message: "Listing type must be sale or rent.",
      disclaimer: DISCLAIMER_TEXT,
    };
  }

  if (!targetAreaSqft || targetAreaSqft <= 0) {
    return {
      status: "insufficient_data",
      listingType,
      comparableCount: 0,
      confidence: "none",
      locationUsed: target.city || target.state || "Not specified",
      locationScope,
      message:
        "Valid property area is required to calculate a price-per-sqft comparable estimate.",
      disclaimer: DISCLAIMER_TEXT,
    };
  }

  // Filter strictly: exclude self, duplicates, wrong listingType, non-approved, invalid price/area
  const seen = new Set();
  const valid = [];

  for (const comp of rawComparables) {
    const cid = comp._id ? String(comp._id) : null;
    if (cid && (cid === targetId || seen.has(cid))) continue;
    if (comp.status && comp.status !== "approved") continue;
    if (norm(comp.listingType) !== listingType) continue;
    if (
      target.propertyType &&
      comp.propertyType &&
      norm(comp.propertyType) !== norm(target.propertyType)
    ) {
      continue;
    }

    const price = Number(comp.price);
    const areaSqft = toSqft(comp.area, comp.areaUnit);
    if (!Number.isFinite(price) || price <= 0 || !areaSqft || areaSqft <= 0) {
      continue;
    }

    if (cid) seen.add(cid);
    const compFurnishing = norm(comp.furnishing) || "unfurnished";
    valid.push({
      id: cid,
      title: comp.title || "Comparable listing",
      city: comp.city || "",
      state: comp.state || "",
      bedrooms: comp.bedrooms ?? null,
      furnishing: compFurnishing,
      price,
      areaSqft: Math.round(areaSqft),
      ratePerSqft: price / areaSqft,
      updatedAt: comp.updatedAt || comp.createdAt || null,
    });
  }

  if (valid.length < MIN_COMPARABLES) {
    return {
      status: "insufficient_data",
      listingType,
      frequency: isRent ? "monthly" : "one_time",
      currency: "INR",
      comparableCount: valid.length,
      minRequiredComparables: MIN_COMPARABLES,
      confidence: "none",
      locationUsed:
        locationScope === "state"
          ? target.state || "State"
          : target.city || "City",
      locationScope,
      factors: [],
      limitations: [
        `At least ${MIN_COMPARABLES} approved comparable ${listingType} ${target.propertyType || "property"} listings are required. Found ${valid.length}.`,
        "PropNexa does not fabricate comparable listings or guarantee market valuations.",
      ],
      explanation: `Insufficient comparable approved ${listingType} listings in the dataset (${valid.length} found; minimum ${MIN_COMPARABLES} required).`,
      disclaimer: DISCLAIMER_TEXT,
    };
  }

  // Outlier filtering
  const { cleaned, outliersRemoved } = filterOutliersIQR(valid);

  // Conservative furnishing normalization to baseline before applying target furnishing factor
  const adjustedRates = cleaned
    .map((c) => {
      const compFactor = FURNISHING_FACTOR[c.furnishing] || 1.0;
      const targetFactor = FURNISHING_FACTOR[targetFurnishing] || 1.0;
      return (c.ratePerSqft / compFactor) * targetFactor;
    })
    .sort((a, b) => a - b);

  const p25Rate = quantile(adjustedRates, 0.25);
  const medianRate = quantile(adjustedRates, 0.5);
  const p75Rate = quantile(adjustedRates, 0.75);

  // Conservative range padding when sample is very small (2–3 comps)
  const spreadLow = cleaned.length <= 3 ? 0.94 : 0.97;
  const spreadHigh = cleaned.length <= 3 ? 1.06 : 1.03;

  const estimatedMinRate = Math.round(p25Rate * spreadLow);
  const estimatedMidRate = Math.round(medianRate);
  const estimatedMaxRate = Math.round(p75Rate * spreadHigh);

  const roundValue = (val) =>
    isRent ? Math.round(val / 500) * 500 : Math.round(val / 10000) * 10000;

  const estimatedMin = Math.max(
    isRent ? 500 : 10000,
    roundValue(estimatedMinRate * targetAreaSqft)
  );
  const estimatedMid = Math.max(
    estimatedMin,
    roundValue(estimatedMidRate * targetAreaSqft)
  );
  const estimatedMax = Math.max(
    estimatedMid,
    roundValue(estimatedMaxRate * targetAreaSqft)
  );

  // Honest data-sufficiency confidence (NO fabricated accuracy %)
  let confidence = "low";
  if (locationScope === "city" && cleaned.length >= 6) confidence = "high";
  else if (locationScope === "city" && cleaned.length >= 3) confidence = "medium";

  const factors = [
    `Normalized ${cleaned.length} approved ${listingType} comparable listing${cleaned.length === 1 ? "" : "s"} to sqft`,
    `Matched property type (${target.propertyType}) and ${locationScope === "city" ? `city (${target.city})` : `state (${target.state})`}`,
    `Applied conservative furnishing alignment for ${targetFurnishing} listings`,
  ];
  if (outliersRemoved > 0) {
    factors.push(
      `Filtered out ${outliersRemoved} extreme price-per-sqft outlier${outliersRemoved === 1 ? "" : "s"} using IQR`
    );
  }

  const limitations = [
    "Based solely on currently listed asking prices on PropNexa, not closed transaction records.",
    "Floor level, building age, view, exact micro-location, and negotiation can significantly alter actual prices.",
  ];
  if (locationScope === "state") {
    limitations.unshift(
      `Not enough city-level comparables in ${target.city}; expanded search to approved listings in ${target.state}.`
    );
  }
  if (cleaned.length < 4) {
    limitations.push("Small comparable sample size — treat this range as indicative only.");
  }

  // Pick latest timestamp among comparables for data freshness
  const latestTimestamp = cleaned.reduce((latest, c) => {
    if (!c.updatedAt) return latest;
    const d = new Date(c.updatedAt).getTime();
    return d > latest ? d : latest;
  }, 0);

  return {
    status: "estimated",
    listingType,
    frequency: isRent ? "monthly" : "one_time",
    currency: "INR",
    estimatedMin,
    estimatedMid,
    estimatedMax,
    estimatedRatePerSqft: estimatedMidRate,
    estimatedRateRange: { min: estimatedMinRate, max: estimatedMaxRate },
    targetAreaSqft: Math.round(targetAreaSqft),
    comparableCount: cleaned.length,
    outliersRemoved,
    locationUsed:
      locationScope === "state" ? target.state : target.city,
    locationScope,
    confidence,
    factors,
    limitations,
    explanation: `Estimated using ${cleaned.length} comparable approved ${target.propertyType} ${
      isRent ? "rental" : "sale"
    } listing${cleaned.length === 1 ? "" : "s"} in ${
      locationScope === "state" ? target.state : target.city
    }, normalized to sqft.`,
    dataFreshness: latestTimestamp > 0 ? new Date(latestTimestamp) : null,
    comparables: cleaned
      .sort((a, b) => a.price - b.price)
      .slice(0, 8)
      .map((c) => ({
        id: c.id,
        title: c.title,
        city: c.city,
        price: c.price,
        areaSqft: c.areaSqft,
        ratePerSqft: Math.round(c.ratePerSqft),
        bedrooms: c.bedrooms,
        furnishing: c.furnishing,
      })),
    disclaimer: DISCLAIMER_TEXT,
  };
};

const COMP_SELECT =
  "title propertyType listingType price area areaUnit bedrooms bathrooms furnishing city state status createdAt updatedAt";

/**
 * Run sale or rent estimation against approved MongoDB listings (city first, state fallback).
 */
const estimatePropertyValue = async (targetInput) => {
  const listingType = norm(targetInput.listingType);
  const propertyType = norm(targetInput.propertyType);

  if (!ALLOWED_LISTING_TYPES.includes(listingType)) {
    return {
      status: "invalid_input",
      message: "listingType must be sale or rent.",
      disclaimer: DISCLAIMER_TEXT,
    };
  }
  if (!ALLOWED_PROPERTY_TYPES.includes(propertyType)) {
    return {
      status: "invalid_input",
      message: "Invalid propertyType.",
      disclaimer: DISCLAIMER_TEXT,
    };
  }

  const baseFilter = {
    status: "approved",
    isRemoved: { $ne: true },
    listingType,
    propertyType,
    price: { $gt: 0 },
    area: { $gt: 0 },
  };
  if (targetInput._id) {
    baseFilter._id = { $ne: targetInput._id };
  }

  let locationScope = "city";
  let comps = [];

  if (targetInput.city && String(targetInput.city).trim()) {
    comps = await Property.find({
      ...baseFilter,
      city: new RegExp(`^${escapeRegex(String(targetInput.city).trim())}$`, "i"),
    })
      .select(COMP_SELECT)
      .sort({ updatedAt: -1 })
      .limit(MAX_COMPARABLE_SCAN)
      .lean();
  }

  if (comps.length < MIN_COMPARABLES && targetInput.state && String(targetInput.state).trim()) {
    locationScope = "state";
    comps = await Property.find({
      ...baseFilter,
      state: new RegExp(`^${escapeRegex(String(targetInput.state).trim())}$`, "i"),
    })
      .select(COMP_SELECT)
      .sort({ updatedAt: -1 })
      .limit(MAX_COMPARABLE_SCAN)
      .lean();
  }

  return calculateEstimateFromComparables(
    {
      ...targetInput,
      listingType,
      propertyType,
      furnishing: ALLOWED_FURNISHING_TYPES.includes(norm(targetInput.furnishing))
        ? norm(targetInput.furnishing)
        : "unfurnished",
    },
    comps,
    { locationScope }
  );
};

module.exports = {
  MIN_COMPARABLES,
  DISCLAIMER_TEXT,
  filterOutliersIQR,
  calculateEstimateFromComparables,
  estimatePropertyValue,
};
