const Property = require("../models/Property");
const User = require("../models/User");
const UserActivity = require("../models/UserActivity");
const Favorite = require("../models/Favorite");
const Inquiry = require("../models/Inquiry");
const RecommendationFeedback = require("../models/RecommendationFeedback");
const { getRecommendationSignals } = require("./activityService");
const {
  ALLOWED_PROPERTY_TYPES,
  ALLOWED_LISTING_TYPES,
} = require("./propertySearchService");

// Configurable Phase 7.3 weighted scoring (total = 100)
const PERSONALIZED_WEIGHTS = {
  location: 25,
  budget: 25,
  propertyType: 15,
  listingType: 10,
  bedroomsBathrooms: 10,
  amenities: 10,
  furnishingArea: 5,
};

// Configurable Phase 7.5 similarity scoring (total = 100)
const SIMILARITY_WEIGHTS = {
  location: 25,
  propertyType: 20,
  price: 20,
  bedrooms: 10,
  bathrooms: 5,
  area: 10,
  amenities: 5,
  furnishing: 5,
};

// Configurable Phase 7.6 trending scoring (total = 100)
const TRENDING_WEIGHTS = {
  views: 30,
  favorites: 30,
  inquiries: 30,
  recency: 10,
};

const TRENDING_WINDOWS_MS = {
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
  all: null,
};

// Public safe projection (never exposes rejectionReason, owner email/phone/password)
const PUBLIC_PROPERTY_SELECT =
  "title description propertyType listingType price area areaUnit bedrooms bathrooms balconies furnishing amenities address city state pincode country location images owner status createdAt";

const norm = (value) => String(value || "").trim().toLowerCase();

const clamp = (val, min, max) => Math.max(min, Math.min(max, val));

const round1 = (val) => Math.round(val * 10) / 10;

// Convert property area safely to sqft for fair cross-unit comparison
const toSqft = (area, areaUnit) => {
  const num = Number(area);
  if (!Number.isFinite(num) || num <= 0) return null;
  if (areaUnit === "sqm") return num * 10.7639;
  if (areaUnit === "sqyd") return num * 9;
  return num;
};

const extractPropertyFeatures = (property) => ({
  id: String(property._id),
  city: norm(property.city),
  state: norm(property.state),
  address: norm(property.address),
  propertyType: norm(property.propertyType),
  listingType: norm(property.listingType),
  price: Number.isFinite(Number(property.price)) ? Number(property.price) : null,
  bedrooms: Number.isFinite(Number(property.bedrooms)) ? Number(property.bedrooms) : null,
  bathrooms: Number.isFinite(Number(property.bathrooms)) ? Number(property.bathrooms) : null,
  furnishing: norm(property.furnishing),
  areaSqft: toSqft(property.area, property.areaUnit),
  amenities: Array.isArray(property.amenities)
    ? [...new Set(property.amenities.map(norm).filter(Boolean))]
    : [],
});

const hasAnySavedPreference = (prefs) => {
  if (!prefs || typeof prefs !== "object") return false;
  return Boolean(
    (Array.isArray(prefs.preferredCities) && prefs.preferredCities.length > 0) ||
      (Array.isArray(prefs.preferredStates) && prefs.preferredStates.length > 0) ||
      (Array.isArray(prefs.preferredLocalities) &&
        prefs.preferredLocalities.length > 0) ||
      prefs.listingType ||
      prefs.minBudget !== null && prefs.minBudget !== undefined ||
      prefs.maxBudget !== null && prefs.maxBudget !== undefined ||
      (Array.isArray(prefs.propertyTypes) && prefs.propertyTypes.length > 0) ||
      (prefs.bedrooms !== null && prefs.bedrooms !== undefined) ||
      (prefs.bathrooms !== null && prefs.bathrooms !== undefined) ||
      prefs.furnishing ||
      (prefs.minArea !== null && prefs.minArea !== undefined) ||
      (Array.isArray(prefs.amenities) && prefs.amenities.length > 0)
  );
};

const hasActivitySignals = (signals) => {
  if (!signals || !signals.activityCounts) return false;
  const c = signals.activityCounts;
  return (c.recentlyViewed || 0) + (c.searches || 0) + (c.favorites || 0) + (c.inquiries || 0) > 0;
};

/**
 * Build bounded, non-overfitting feedback adjustment context from buyer's feedback docs.
 */
const buildFeedbackContext = (feedbackDocs = [], propertyMap = new Map()) => {
  const byProperty = new Map();
  const likedTypes = new Map();
  const dislikedTypes = new Map();

  for (const doc of feedbackDocs) {
    const pid = String(doc.property);
    byProperty.set(pid, doc.feedbackType);
    const prop = propertyMap.get(pid);
    if (!prop) continue;
    const pType = norm(prop.propertyType);
    if (!pType) continue;
    if (doc.feedbackType === "like") {
      likedTypes.set(pType, (likedTypes.get(pType) || 0) + 1);
    } else if (doc.feedbackType === "not_relevant") {
      dislikedTypes.set(pType, (dislikedTypes.get(pType) || 0) + 1);
    }
  }

  return { byProperty, likedTypes, dislikedTypes };
};

/**
 * Phase 7.3 weighted content-based scoring for a single candidate property.
 * Guarantees sale & rent budgets are NEVER mixed and produces factual match reasons.
 */
const scorePropertyForUser = (
  property,
  preferences = {},
  signals = {},
  feedbackContext = { byProperty: new Map(), likedTypes: new Map(), dislikedTypes: new Map() }
) => {
  const feat = extractPropertyFeatures(property);
  const reasons = [];
  const breakdown = {
    location: 0,
    budget: 0,
    propertyType: 0,
    listingType: 0,
    bedroomsBathrooms: 0,
    amenities: 0,
    furnishingArea: 0,
  };

  const hasPrefs = hasAnySavedPreference(preferences);
  const prefCities = (preferences.preferredCities || []).map(norm).filter(Boolean);
  const prefStates = (preferences.preferredStates || []).map(norm).filter(Boolean);
  const prefLocalities = (preferences.preferredLocalities || []).map(norm).filter(Boolean);
  const sigCities = (signals.topCities || []).map((c) => norm(c.value));
  const sigLocalities = (signals.topLocalities || []).map((l) => norm(l.value));

  // 1. Location match (25 pts)
  const cityExact = prefCities.some((c) => feat.city === c || feat.city.includes(c));
  const localityMatch = prefLocalities.some((l) => feat.address.includes(l));
  const stateMatch = prefStates.some((s) => feat.state === s || feat.state.includes(s));
  const activityCityMatch = sigCities.some((c) => feat.city && (feat.city === c || feat.city.includes(c)));
  const activityLocalityMatch = sigLocalities.some((l) => feat.address && feat.address.includes(l));

  if (cityExact) {
    breakdown.location = localityMatch ? 25 : 22;
    reasons.push(
      localityMatch
        ? `Matches your preferred locality and city (${property.city})`
        : `Matches your preferred city (${property.city})`
    );
  } else if (localityMatch) {
    breakdown.location = 20;
    reasons.push(`Matches your preferred locality in ${property.city}`);
  } else if (stateMatch) {
    breakdown.location = 14;
    reasons.push(`In your preferred state (${property.state})`);
  } else if (activityCityMatch || activityLocalityMatch) {
    breakdown.location = 18;
    reasons.push(`Similar location to your recent searches/views (${property.city})`);
  } else if (
    !prefCities.length &&
    !prefStates.length &&
    !prefLocalities.length &&
    !sigCities.length &&
    !sigLocalities.length
  ) {
    breakdown.location = 10; // Neutral baseline only for cold-start buyers
  } else {
    breakdown.location = 3;
  }

  // 2. Listing type match (10 pts)
  const prefListing = norm(preferences.listingType);
  const saleAffinity = signals.listingTypeAffinity?.sale || 0;
  const rentAffinity = signals.listingTypeAffinity?.rent || 0;

  if (prefListing) {
    if (feat.listingType === prefListing) {
      breakdown.listingType = 10;
      reasons.push(`Available for ${feat.listingType === "rent" ? "rent" : "sale"} as preferred`);
    } else {
      breakdown.listingType = 0;
    }
  } else if (saleAffinity > 0 || rentAffinity > 0) {
    const dominant = saleAffinity >= rentAffinity ? "sale" : "rent";
    breakdown.listingType = feat.listingType === dominant ? 8 : 3;
  } else {
    breakdown.listingType = 5;
  }

  // 3. Budget match (25 pts) — strictly keep sale & rent units separate!
  const budgetAppliesToThisListing =
    !prefListing || prefListing === feat.listingType;
  const hasPrefBudget =
    budgetAppliesToThisListing &&
    ((preferences.minBudget !== null && preferences.minBudget !== undefined) ||
      (preferences.maxBudget !== null && preferences.maxBudget !== undefined));

  if (feat.price !== null && hasPrefBudget) {
    const minB = preferences.minBudget ?? 0;
    const maxB = preferences.maxBudget ?? Infinity;
    if (feat.price >= minB && feat.price <= maxB) {
      breakdown.budget = 25;
      reasons.push("Fits within your target budget");
    } else if (maxB < Infinity && feat.price > maxB && feat.price <= maxB * 1.15) {
      breakdown.budget = 14;
      reasons.push("Slightly above your target budget (within 15%)");
    } else if (minB > 0 && feat.price < minB && feat.price >= minB * 0.85) {
      breakdown.budget = 16;
      reasons.push("Slightly below your minimum budget range");
    } else {
      breakdown.budget = 2;
    }
  } else if (feat.price !== null && prefListing && prefListing !== feat.listingType) {
    // Never award neutral or cross-type budget points when listingType conflicts
    breakdown.budget = 0;
  } else if (feat.price !== null && !hasPrefBudget) {
    // Soft fallback to separated activity budget signal
    const bucket = signals.budgetSignals?.[feat.listingType];
    if (bucket && bucket.sampleCount > 0 && bucket.avg) {
      const ratio = Math.abs(feat.price - bucket.avg) / bucket.avg;
      if (ratio <= 0.25) {
        breakdown.budget = 18;
        reasons.push("Matches the price range you usually browse");
      } else if (ratio <= 0.5) {
        breakdown.budget = 12;
      } else {
        breakdown.budget = 6;
      }
    } else {
      breakdown.budget = 10;
    }
  }

  // 4. Property type match (15 pts)
  const prefTypes = (preferences.propertyTypes || []).map(norm).filter(Boolean);
  const topSigTypes = (signals.topPropertyTypes || []).slice(0, 2).map((t) => norm(t.value));

  if (prefTypes.length > 0) {
    if (prefTypes.includes(feat.propertyType)) {
      breakdown.propertyType = 15;
      reasons.push(`Matches your preferred property type (${property.propertyType})`);
    } else if (topSigTypes.includes(feat.propertyType)) {
      breakdown.propertyType = 6;
      reasons.push(`Similar to ${property.propertyType} listings you viewed`);
    }
  } else if (topSigTypes.includes(feat.propertyType)) {
    breakdown.propertyType = 13;
    reasons.push(`Matches property types you frequently browse (${property.propertyType})`);
  } else if (topSigTypes.length === 0) {
    breakdown.propertyType = 6;
  } else {
    breakdown.propertyType = 2;
  }

  // 5. Bedrooms & bathrooms (10 pts)
  let specPts = 0;
  const hasBedPref = preferences.bedrooms !== null && preferences.bedrooms !== undefined;
  const hasBathPref = preferences.bathrooms !== null && preferences.bathrooms !== undefined;

  if (hasBedPref && feat.bedrooms !== null) {
    if (feat.bedrooms >= preferences.bedrooms) {
      specPts += 6;
      reasons.push(`Meets your ${preferences.bedrooms}+ BHK preference`);
    } else if (feat.bedrooms === preferences.bedrooms - 1) {
      specPts += 3;
    }
  } else {
    specPts += 3;
  }

  if (hasBathPref && feat.bathrooms !== null) {
    specPts += feat.bathrooms >= preferences.bathrooms ? 4 : 1;
  } else {
    specPts += 2;
  }
  breakdown.bedroomsBathrooms = clamp(specPts, 0, PERSONALIZED_WEIGHTS.bedroomsBathrooms);

  // 6. Amenities match (10 pts)
  const prefAmenities = (preferences.amenities || []).map(norm).filter(Boolean);
  const sigAmenities = (signals.topAmenities || []).slice(0, 3).map((a) => norm(a.value));
  const targetAmenities = prefAmenities.length > 0 ? prefAmenities : sigAmenities;

  if (targetAmenities.length > 0 && feat.amenities.length > 0) {
    const matched = targetAmenities.filter((a) => feat.amenities.includes(a));
    if (matched.length > 0) {
      breakdown.amenities = Math.round(
        (matched.length / targetAmenities.length) * PERSONALIZED_WEIGHTS.amenities
      );
      reasons.push(
        `Includes ${matched.slice(0, 3).join(", ")} ${
          prefAmenities.length > 0 ? "from your preferences" : "that you prefer"
        }`
      );
    }
  } else if (targetAmenities.length === 0) {
    breakdown.amenities = 4;
  }

  // 7. Furnishing & area match (5 pts)
  let otherPts = 0;
  if (preferences.furnishing) {
    if (feat.furnishing === norm(preferences.furnishing)) {
      otherPts += 3;
      reasons.push(`Matches your ${preferences.furnishing} furnishing preference`);
    }
  } else {
    otherPts += 1;
  }

  if (preferences.minArea !== null && preferences.minArea !== undefined && feat.areaSqft !== null) {
    otherPts += feat.areaSqft >= preferences.minArea ? 2 : 0;
  } else {
    otherPts += 1;
  }
  breakdown.furnishingArea = clamp(otherPts, 0, PERSONALIZED_WEIGHTS.furnishingArea);

  // Sum base score (0..100)
  let totalScore =
    breakdown.location +
    breakdown.budget +
    breakdown.propertyType +
    breakdown.listingType +
    breakdown.bedroomsBathrooms +
    breakdown.amenities +
    breakdown.furnishingArea;

  // Phase 7.7 controlled feedback adjustment (bounded, never overrides budget/listing hard rules)
  const directFeedback = feedbackContext.byProperty.get(feat.id) || null;
  let feedbackAdjustment = 0;
  if (directFeedback === "like") {
    feedbackAdjustment += 6;
    reasons.push("Boosted based on your Interested feedback");
  } else if (directFeedback === "not_interested") {
    feedbackAdjustment -= 45;
  } else if (directFeedback === "not_relevant") {
    feedbackAdjustment -= 30;
  } else if (directFeedback === "already_seen") {
    feedbackAdjustment -= 20;
  }

  // Small category nudge capped at ±6 pts so one negative click never blocks a whole category
  if (feedbackContext.likedTypes.has(feat.propertyType)) {
    feedbackAdjustment += Math.min(4, feedbackContext.likedTypes.get(feat.propertyType) * 2);
  }
  if (feedbackContext.dislikedTypes.has(feat.propertyType)) {
    feedbackAdjustment -= Math.min(6, feedbackContext.dislikedTypes.get(feat.propertyType) * 2);
  }

  totalScore = clamp(Math.round(totalScore + feedbackAdjustment), 0, 100);

  return {
    totalScore,
    scoreBreakdown: breakdown,
    feedbackAdjustment,
    userFeedback: directFeedback,
    matchReasons: reasons.slice(0, 4),
    isPersonalized: hasPrefs || hasActivitySignals(signals),
  };
};

/**
 * Phase 7.3 & 7.4: Get paginated personalized recommendations for authenticated buyer.
 */
const getPersonalizedRecommendations = async (
  userId,
  { page = 1, limit = 6, listingType = "", city = "", propertyType = "" } = {}
) => {
  const filter = { status: "approved", isRemoved: { $ne: true } };
  if (listingType && ALLOWED_LISTING_TYPES.includes(norm(listingType))) {
    filter.listingType = norm(listingType);
  }
  if (propertyType && ALLOWED_PROPERTY_TYPES.includes(norm(propertyType))) {
    filter.propertyType = norm(propertyType);
  }
  if (city && city.trim()) {
    const escaped = city.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.city = new RegExp(escaped, "i");
  }

  const [userDoc, signals, candidates, feedbackDocs] = await Promise.all([
    User.findById(userId).select("preferences").lean(),
    getRecommendationSignals(userId),
    Property.find(filter)
      .select(PUBLIC_PROPERTY_SELECT)
      .populate("owner", "name profileImage")
      .sort({ createdAt: -1 })
      .limit(200)
      .lean(),
    RecommendationFeedback.find({
      user: userId,
      recommendationType: "personalized",
    })
      .select("property feedbackType")
      .lean(),
  ]);

  const preferences = userDoc?.preferences || {};
  const hasPrefs = hasAnySavedPreference(preferences);
  const hasActivity = hasActivitySignals(signals);

  let mode = "fallback_recent";
  if (hasPrefs && hasActivity) mode = "personalized";
  else if (hasPrefs) mode = "preference_only";
  else if (hasActivity) mode = "activity_only";

  const propertyMap = new Map(candidates.map((p) => [String(p._id), p]));
  const feedbackContext = buildFeedbackContext(feedbackDocs, propertyMap);

  // Deduplicate defensively by _id
  const uniqueCandidates = [...propertyMap.values()];

  const scored = uniqueCandidates.map((property) => {
    const evaluation = scorePropertyForUser(
      property,
      preferences,
      signals,
      feedbackContext
    );
    return {
      property,
      score: evaluation.totalScore,
      scoreBreakdown: evaluation.scoreBreakdown,
      matchReasons:
        evaluation.matchReasons.length > 0
          ? evaluation.matchReasons
          : mode === "fallback_recent"
          ? ["Recently approved listing on PropNexa"]
          : ["Matches general availability criteria"],
      userFeedback: evaluation.userFeedback,
      isPersonalized: mode !== "fallback_recent",
    };
  });

  // Sort deterministically: score desc, then newest first, then _id asc
  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const dateDiff =
      new Date(b.property.createdAt).getTime() -
      new Date(a.property.createdAt).getTime();
    if (dateDiff !== 0) return dateDiff;
    return String(a.property._id).localeCompare(String(b.property._id));
  });

  const safeLimit = clamp(Number(limit) || 6, 1, 24);
  const safePage = Math.max(1, Number(page) || 1);
  const totalItems = scored.length;
  const start = (safePage - 1) * safeLimit;
  const paged = scored.slice(start, start + safeLimit);

  return {
    recommendations: paged,
    mode,
    hasPreferences: hasPrefs,
    hasActivity,
    weights: PERSONALIZED_WEIGHTS,
    pagination: {
      currentPage: safePage,
      totalPages: Math.ceil(totalItems / safeLimit),
      totalItems,
      limit: safeLimit,
    },
  };
};

/**
 * Phase 7.5: Compute similarity score (0..100) between a source property and candidate.
 */
const computeSimilarityScore = (sourceProp, candidateProp) => {
  const s = extractPropertyFeatures(sourceProp);
  const c = extractPropertyFeatures(candidateProp);
  const reasons = [];
  const breakdown = {
    location: 0,
    propertyType: 0,
    price: 0,
    bedrooms: 0,
    bathrooms: 0,
    area: 0,
    amenities: 0,
    furnishing: 0,
  };

  // Location (25)
  if (s.city && c.city && s.city === c.city) {
    breakdown.location = s.address && c.address && s.address === c.address ? 25 : 22;
    reasons.push(`Same city (${candidateProp.city})`);
  } else if (s.state && c.state && s.state === c.state) {
    breakdown.location = 12;
    reasons.push(`Same state (${candidateProp.state})`);
  }

  // Property type (20)
  if (s.propertyType && s.propertyType === c.propertyType) {
    breakdown.propertyType = 20;
    reasons.push(`Same property type (${candidateProp.propertyType})`);
  }

  // Price similarity (20) — boosted only if same listingType so sale/rent never mix
  if (s.listingType === c.listingType && s.price > 0 && c.price > 0) {
    const diffRatio = Math.abs(s.price - c.price) / Math.max(s.price, c.price);
    breakdown.price = Math.round(clamp(1 - diffRatio, 0, 1) * SIMILARITY_WEIGHTS.price);
    if (diffRatio <= 0.25) {
      reasons.push("Similar price range");
    }
  }

  // Bedrooms (10)
  if (s.bedrooms !== null && c.bedrooms !== null) {
    const diff = Math.abs(s.bedrooms - c.bedrooms);
    if (diff === 0) {
      breakdown.bedrooms = 10;
      if (c.bedrooms > 0) reasons.push(`Same ${c.bedrooms} BHK layout`);
    } else if (diff === 1) {
      breakdown.bedrooms = 5;
    }
  }

  // Bathrooms (5)
  if (s.bathrooms !== null && c.bathrooms !== null) {
    const diff = Math.abs(s.bathrooms - c.bathrooms);
    breakdown.bathrooms = diff === 0 ? 5 : diff === 1 ? 2 : 0;
  }

  // Area similarity (10)
  if (s.areaSqft && c.areaSqft) {
    const areaRatio = Math.abs(s.areaSqft - c.areaSqft) / Math.max(s.areaSqft, c.areaSqft);
    breakdown.area = Math.round(clamp(1 - areaRatio, 0, 1) * SIMILARITY_WEIGHTS.area);
    if (areaRatio <= 0.2) {
      reasons.push("Comparable floor area");
    }
  }

  // Amenities overlap (5)
  if (s.amenities.length > 0 && c.amenities.length > 0) {
    const shared = s.amenities.filter((a) => c.amenities.includes(a));
    if (shared.length > 0) {
      breakdown.amenities = Math.round(
        (shared.length / s.amenities.length) * SIMILARITY_WEIGHTS.amenities
      );
      reasons.push(`Shares ${shared.slice(0, 2).join(", ")}`);
    }
  }

  // Furnishing (5)
  if (s.furnishing && s.furnishing === c.furnishing) {
    breakdown.furnishing = 5;
    reasons.push(`Same furnishing (${candidateProp.furnishing})`);
  }

  const total =
    breakdown.location +
    breakdown.propertyType +
    breakdown.price +
    breakdown.bedrooms +
    breakdown.bathrooms +
    breakdown.area +
    breakdown.amenities +
    breakdown.furnishing;

  return {
    similarityScore: clamp(Math.round(total), 0, 100),
    scoreBreakdown: breakdown,
    matchReasons: reasons.slice(0, 3),
  };
};

/**
 * Phase 7.5: Fetch ranked similar approved properties excluding source property.
 */
const getSimilarProperties = async (
  sourcePropertyId,
  { limit = 6, page = 1 } = {}
) => {
  const source = await Property.findOne({
    _id: sourcePropertyId,
    status: "approved",
    isRemoved: { $ne: true },
  })
    .select(PUBLIC_PROPERTY_SELECT)
    .lean();

  if (!source) {
    return null;
  }

  // Pull approved candidates excluding source property (favor same listingType first)
  const candidates = await Property.find({
    _id: { $ne: source._id },
    status: "approved",
    isRemoved: { $ne: true },
  })
    .select(PUBLIC_PROPERTY_SELECT)
    .populate("owner", "name profileImage")
    .sort({ createdAt: -1 })
    .limit(150)
    .lean();

  const seen = new Set();
  const scored = [];

  for (const candidate of candidates) {
    const idStr = String(candidate._id);
    if (seen.has(idStr) || idStr === String(source._id)) continue;
    seen.add(idStr);

    const sim = computeSimilarityScore(source, candidate);
    scored.push({
      property: candidate,
      similarityScore: sim.similarityScore,
      scoreBreakdown: sim.scoreBreakdown,
      matchReasons: sim.matchReasons,
    });
  }

  scored.sort((a, b) => {
    if (b.similarityScore !== a.similarityScore) {
      return b.similarityScore - a.similarityScore;
    }
    return (
      new Date(b.property.createdAt).getTime() -
      new Date(a.property.createdAt).getTime()
    );
  });

  const safeLimit = clamp(Number(limit) || 6, 1, 20);
  const safePage = Math.max(1, Number(page) || 1);
  const totalItems = scored.length;
  const start = (safePage - 1) * safeLimit;

  return {
    sourcePropertyId: String(source._id),
    similarProperties: scored.slice(start, start + safeLimit),
    weights: SIMILARITY_WEIGHTS,
    pagination: {
      currentPage: safePage,
      totalPages: Math.ceil(totalItems / safeLimit),
      totalItems,
      limit: safeLimit,
    },
  };
};

/**
 * Phase 7.6: Calculate trending & popular approved properties from real activity.
 * Deduplicates per-user views, uses active Favorite docs (removed excluded),
 * real Inquiry docs, and avoids exposing individual buyer identities.
 */
const getTrendingProperties = async ({
  window = "30d",
  city = "",
  propertyType = "",
  listingType = "",
  page = 1,
  limit = 6,
} = {}) => {
  const safeWindow = Object.prototype.hasOwnProperty.call(
    TRENDING_WINDOWS_MS,
    window
  )
    ? window
    : "30d";
  const windowMs = TRENDING_WINDOWS_MS[safeWindow];
  const cutoff = windowMs ? new Date(Date.now() - windowMs) : null;
  const recent7dCutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const propFilter = { status: "approved", isRemoved: { $ne: true } };
  if (city && city.trim()) {
    const escaped = city.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    propFilter.city = new RegExp(escaped, "i");
  }
  if (propertyType && ALLOWED_PROPERTY_TYPES.includes(norm(propertyType))) {
    propFilter.propertyType = norm(propertyType);
  }
  if (listingType && ALLOWED_LISTING_TYPES.includes(norm(listingType))) {
    propFilter.listingType = norm(listingType);
  }

  const eligibleProperties = await Property.find(propFilter)
    .select(PUBLIC_PROPERTY_SELECT)
    .populate("owner", "name profileImage")
    .lean();

  if (eligibleProperties.length === 0) {
    return {
      properties: [],
      window: safeWindow,
      hasActivity: false,
      weights: TRENDING_WEIGHTS,
      pagination: { currentPage: 1, totalPages: 0, totalItems: 0, limit: Number(limit) || 6 },
    };
  }

  const eligibleIds = eligibleProperties.map((p) => p._id);
  const favMatch = { property: { $in: eligibleIds } };
  const inqMatch = { property: { $in: eligibleIds } };
  if (cutoff) {
    favMatch.createdAt = { $gte: cutoff };
    inqMatch.createdAt = { $gte: cutoff };
  }

  const [activityDocs, favAgg, inqAgg] = await Promise.all([
    UserActivity.find({
      "events.property": { $in: eligibleIds },
      "events.activityType": "property_view",
    })
      .select("user events")
      .lean(),
    Favorite.aggregate([
      { $match: favMatch },
      {
        $group: {
          _id: "$property",
          uniqueUsers: { $addToSet: "$user" },
          recentCount: {
            $sum: { $cond: [{ $gte: ["$createdAt", recent7dCutoff] }, 1, 0] },
          },
        },
      },
      {
        $project: {
          count: { $size: "$uniqueUsers" },
          recentCount: 1,
        },
      },
    ]),
    Inquiry.aggregate([
      { $match: inqMatch },
      {
        $group: {
          _id: "$property",
          uniqueBuyers: { $addToSet: "$buyer" },
          recentCount: {
            $sum: { $cond: [{ $gte: ["$createdAt", recent7dCutoff] }, 1, 0] },
          },
        },
      },
      {
        $project: {
          count: { $size: "$uniqueBuyers" },
          recentCount: 1,
        },
      },
    ]),
  ]);

  // Unique viewer count per property (prevents single-user manipulation!)
  const viewUsersMap = new Map();
  const recentViewUsersMap = new Map();
  for (const doc of activityDocs) {
    const uid = String(doc.user);
    for (const ev of doc.events || []) {
      if (ev.activityType !== "property_view" || !ev.property) continue;
      const evDate = new Date(ev.createdAt);
      if (cutoff && evDate < cutoff) continue;
      const pid = String(ev.property);
      if (!viewUsersMap.has(pid)) viewUsersMap.set(pid, new Set());
      viewUsersMap.get(pid).add(uid);
      if (evDate >= recent7dCutoff) {
        if (!recentViewUsersMap.has(pid)) recentViewUsersMap.set(pid, new Set());
        recentViewUsersMap.get(pid).add(uid);
      }
    }
  }

  const favMap = new Map(favAgg.map((f) => [String(f._id), f]));
  const inqMap = new Map(inqAgg.map((i) => [String(i._id), i]));

  const rawRows = eligibleProperties.map((property) => {
    const pid = String(property._id);
    const uniqueViews = viewUsersMap.get(pid)?.size || 0;
    const recentViews = recentViewUsersMap.get(pid)?.size || 0;
    const activeFavorites = favMap.get(pid)?.count || 0;
    const recentFavorites = favMap.get(pid)?.recentCount || 0;
    const inquiriesCount = inqMap.get(pid)?.count || 0;
    const recentInquiries = inqMap.get(pid)?.recentCount || 0;
    const recentEngagement = recentViews + recentFavorites + recentInquiries;
    const totalSignals = uniqueViews + activeFavorites + inquiriesCount;

    return {
      property,
      engagement: {
        uniqueViews,
        activeFavorites,
        inquiries: inquiriesCount,
        recentEngagement,
        totalSignals,
      },
    };
  });

  const maxViews = Math.max(1, ...rawRows.map((r) => r.engagement.uniqueViews));
  const maxFavs = Math.max(1, ...rawRows.map((r) => r.engagement.activeFavorites));
  const maxInqs = Math.max(1, ...rawRows.map((r) => r.engagement.inquiries));
  const maxRecent = Math.max(1, ...rawRows.map((r) => r.engagement.recentEngagement));

  const ranked = rawRows
    .filter((r) => r.engagement.totalSignals > 0)
    .map((r) => {
      const score =
        (r.engagement.uniqueViews / maxViews) * TRENDING_WEIGHTS.views +
        (r.engagement.activeFavorites / maxFavs) * TRENDING_WEIGHTS.favorites +
        (r.engagement.inquiries / maxInqs) * TRENDING_WEIGHTS.inquiries +
        (r.engagement.recentEngagement / maxRecent) * TRENDING_WEIGHTS.recency;

      return {
        property: r.property,
        trendingScore: round1(score),
        engagement: {
          uniqueViews: r.engagement.uniqueViews,
          activeFavorites: r.engagement.activeFavorites,
          inquiries: r.engagement.inquiries,
          recentEngagement: r.engagement.recentEngagement,
        },
      };
    })
    .sort((a, b) => {
      if (b.trendingScore !== a.trendingScore) {
        return b.trendingScore - a.trendingScore;
      }
      return (
        new Date(b.property.createdAt).getTime() -
        new Date(a.property.createdAt).getTime()
      );
    })
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  const safeLimit = clamp(Number(limit) || 6, 1, 24);
  const safePage = Math.max(1, Number(page) || 1);
  const totalItems = ranked.length;
  const start = (safePage - 1) * safeLimit;

  return {
    properties: ranked.slice(start, start + safeLimit),
    window: safeWindow,
    hasActivity: totalItems > 0,
    weights: TRENDING_WEIGHTS,
    pagination: {
      currentPage: safePage,
      totalPages: Math.ceil(totalItems / safeLimit),
      totalItems,
      limit: safeLimit,
    },
  };
};

module.exports = {
  PERSONALIZED_WEIGHTS,
  SIMILARITY_WEIGHTS,
  TRENDING_WEIGHTS,
  TRENDING_WINDOWS_MS,
  extractPropertyFeatures,
  buildFeedbackContext,
  scorePropertyForUser,
  getPersonalizedRecommendations,
  computeSimilarityScore,
  getSimilarProperties,
  getTrendingProperties,
};
