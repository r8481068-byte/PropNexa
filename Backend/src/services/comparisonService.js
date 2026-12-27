const toSqft = (area, areaUnit = "sqft") => {
  const num = Number(area);
  if (!Number.isFinite(num) || num <= 0) return null;
  const unit = String(areaUnit || "sqft").trim().toLowerCase();
  if (unit === "sqm") return Math.round(num * 10.7639 * 100) / 100;
  if (unit === "sqyd") return Math.round(num * 9 * 100) / 100;
  if (unit === "sqft") return num;
  return null;
};

const roundMoney = (val) => Math.round(val);

/**
 * Compute comparable metrics and smart highlights for 1..4 approved properties.
 * Strictly separates sale prices from monthly rents — NEVER mixes incompatible units.
 * Does NOT crown a single "best overall" winner based on one metric.
 */
const computeSmartComparison = (properties = []) => {
  const enriched = properties.map((prop) => {
    const id = String(prop._id);
    const areaSqft = toSqft(prop.area, prop.areaUnit);
    const numericPrice = Number(prop.price);
    const validPrice =
      Number.isFinite(numericPrice) && numericPrice > 0 ? numericPrice : null;
    const pricePerSqft =
      validPrice !== null && areaSqft !== null && areaSqft > 0
        ? roundMoney(validPrice / areaSqft)
        : null;

    return {
      id,
      listingType: prop.listingType || "",
      price: validPrice,
      areaSqft,
      pricePerSqft,
      bedrooms:
        Number.isFinite(Number(prop.bedrooms)) && prop.bedrooms !== null
          ? Number(prop.bedrooms)
          : null,
      bathrooms:
        Number.isFinite(Number(prop.bathrooms)) && prop.bathrooms !== null
          ? Number(prop.bathrooms)
          : null,
      furnishing: prop.furnishing || "",
      amenities: Array.isArray(prop.amenities)
        ? [...new Set(prop.amenities.map((a) => String(a).trim()).filter(Boolean))]
        : [],
    };
  });

  const saleItems = enriched.filter((p) => p.listingType === "sale" && p.price !== null);
  const rentItems = enriched.filter((p) => p.listingType === "rent" && p.price !== null);
  const mixedListingTypes = saleItems.length > 0 && rentItems.length > 0;

  const pickExtreme = (items, getter, mode = "min") => {
    const valid = items.filter((item) => {
      const v = getter(item);
      return v !== null && Number.isFinite(v);
    });
    if (valid.length < 2) return { id: null, value: null };
    const values = valid.map(getter);
    const target = mode === "min" ? Math.min(...values) : Math.max(...values);
    // Avoid highlighting everyone if all values are identical
    if (values.every((v) => v === target)) return { id: null, value: null };
    const winner = valid.find((item) => getter(item) === target);
    return { id: winner ? winner.id : null, value: target };
  };

  const lowestSalePrice = pickExtreme(saleItems, (p) => p.price, "min");
  const lowestMonthlyRent = pickExtreme(rentItems, (p) => p.price, "min");
  const lowestSalePricePerSqft = pickExtreme(saleItems, (p) => p.pricePerSqft, "min");
  const lowestRentPerSqft = pickExtreme(rentItems, (p) => p.pricePerSqft, "min");
  const largestArea = pickExtreme(enriched, (p) => p.areaSqft, "max");
  const mostBedrooms = pickExtreme(enriched, (p) => p.bedrooms, "max");
  const mostBathrooms = pickExtreme(enriched, (p) => p.bathrooms, "max");

  // Union of all amenities across selected listings (case-insensitive dedup)
  const amenityMap = new Map();
  for (const item of enriched) {
    for (const a of item.amenities) {
      const key = a.toLowerCase();
      if (!amenityMap.has(key)) amenityMap.set(key, a);
    }
  }
  const allAmenities = [...amenityMap.values()].sort((a, b) => a.localeCompare(b));

  const perPropertyMetrics = {};
  for (const item of enriched) {
    perPropertyMetrics[item.id] = {
      areaSqft: item.areaSqft,
      pricePerSqft: item.pricePerSqft,
      pricePerSqftLabel:
        item.pricePerSqft === null
          ? null
          : item.listingType === "rent"
          ? `₹${item.pricePerSqft.toLocaleString("en-IN")} / sqft / mo`
          : `₹${item.pricePerSqft.toLocaleString("en-IN")} / sqft`,
      amenitiesNormalized: item.amenities.map((a) => a.toLowerCase()),
    };
  }

  const summaryNotes = [];
  if (mixedListingTypes) {
    summaryNotes.push(
      "Sale and Rental properties are both selected. Sale prices and monthly rents are separated and not directly compared."
    );
  }
  if (lowestSalePrice.id) {
    summaryNotes.push(
      `Lowest sale price: ₹${lowestSalePrice.value.toLocaleString("en-IN")} (metric: total listed sale price).`
    );
  }
  if (lowestMonthlyRent.id) {
    summaryNotes.push(
      `Lowest monthly rent: ₹${lowestMonthlyRent.value.toLocaleString("en-IN")} / mo (metric: listed monthly rent).`
    );
  }
  if (lowestSalePricePerSqft.id) {
    summaryNotes.push(
      `Lowest sale rate: ₹${lowestSalePricePerSqft.value.toLocaleString("en-IN")} / sqft (metric: normalized sqft rate).`
    );
  }
  if (lowestRentPerSqft.id) {
    summaryNotes.push(
      `Lowest rent rate: ₹${lowestRentPerSqft.value.toLocaleString("en-IN")} / sqft / mo (metric: normalized sqft rate).`
    );
  }
  if (largestArea.id) {
    summaryNotes.push(
      `Largest area: ${Math.round(largestArea.value).toLocaleString("en-IN")} sqft (normalized across units).`
    );
  }
  if (mostBedrooms.id) {
    summaryNotes.push(`Most bedrooms: ${mostBedrooms.value} BHK.`);
  }
  if (mostBathrooms.id) {
    summaryNotes.push(`Most bathrooms: ${mostBathrooms.value}.`);
  }

  return {
    mixedListingTypes,
    highlights: {
      lowestSalePriceId: lowestSalePrice.id,
      lowestMonthlyRentId: lowestMonthlyRent.id,
      lowestSalePricePerSqftId: lowestSalePricePerSqft.id,
      lowestRentPerSqftId: lowestRentPerSqft.id,
      largestAreaId: largestArea.id,
      mostBedroomsId: mostBedrooms.id,
      mostBathroomsId: mostBathrooms.id,
    },
    allAmenities,
    perPropertyMetrics,
    summaryNotes,
  };
};

module.exports = {
  toSqft,
  computeSmartComparison,
};
