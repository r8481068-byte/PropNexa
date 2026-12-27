const assert = require("node:assert/strict");
const {
  PERSONALIZED_WEIGHTS,
  SIMILARITY_WEIGHTS,
  TRENDING_WEIGHTS,
  extractPropertyFeatures,
  buildFeedbackContext,
  scorePropertyForUser,
  computeSimilarityScore,
} = require("../services/recommendationService");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL: ${name} -> ${err.message}`);
  }
}

const sampleAptNoida = {
  _id: "prop_1",
  title: "Modern 2 BHK Noida",
  propertyType: "apartment",
  listingType: "sale",
  price: 7200000,
  area: 1200,
  areaUnit: "sqft",
  bedrooms: 2,
  bathrooms: 2,
  furnishing: "furnished",
  amenities: ["Parking", "Lift", "Gym"],
  address: "Sector 62, Noida",
  city: "Noida",
  state: "Uttar Pradesh",
  status: "approved",
};

const sampleVillaExpensive = {
  _id: "prop_2",
  title: "Luxury Villa Gurugram",
  propertyType: "villa",
  listingType: "sale",
  price: 28000000,
  area: 3500,
  areaUnit: "sqft",
  bedrooms: 4,
  bathrooms: 4,
  furnishing: "semi-furnished",
  amenities: ["Parking", "Garden", "Swimming Pool"],
  address: "Golf Course Road",
  city: "Gurugram",
  state: "Haryana",
  status: "approved",
};

const sampleRentalNoida = {
  _id: "prop_3",
  title: "Rental Flat Noida",
  propertyType: "apartment",
  listingType: "rent",
  price: 22000,
  area: 110,
  areaUnit: "sqm", // ~1184 sqft
  bedrooms: 2,
  bathrooms: 2,
  furnishing: "furnished",
  amenities: ["Parking", "Lift"],
  address: "Sector 62, Noida",
  city: "Noida",
  state: "Uttar Pradesh",
  status: "approved",
};

test("Weights sum cleanly to 100 for all three algorithms", () => {
  const sum = (obj) => Object.values(obj).reduce((a, b) => a + b, 0);
  assert.equal(sum(PERSONALIZED_WEIGHTS), 100);
  assert.equal(sum(SIMILARITY_WEIGHTS), 100);
  assert.equal(sum(TRENDING_WEIGHTS), 100);
});

test("Area unit conversion (sqm -> sqft)", () => {
  const f = extractPropertyFeatures(sampleRentalNoida);
  assert.ok(f.areaSqft > 1180 && f.areaSqft < 1190);
});

test("Exact preference match scores high with factual reasons", () => {
  const prefs = {
    preferredCities: ["Noida"],
    preferredLocalities: ["Sector 62"],
    listingType: "sale",
    minBudget: 5000000,
    maxBudget: 8000000,
    propertyTypes: ["apartment"],
    bedrooms: 2,
    bathrooms: 2,
    furnishing: "furnished",
    minArea: 1000,
    amenities: ["Parking", "Lift", "Gym"],
  };
  const res = scorePropertyForUser(sampleAptNoida, prefs, {});
  assert.equal(res.totalScore, 100);
  assert.equal(res.isPersonalized, true);
  assert.ok(res.matchReasons.some((r) => r.includes("Noida")));
  assert.ok(res.matchReasons.some((r) => r.includes("budget")));
});

test("Mismatched location, budget, and property type scores much lower", () => {
  const prefs = {
    preferredCities: ["Noida"],
    listingType: "sale",
    minBudget: 5000000,
    maxBudget: 8000000,
    propertyTypes: ["apartment"],
    bedrooms: 2,
  };
  const match = scorePropertyForUser(sampleAptNoida, prefs, {});
  const miss = scorePropertyForUser(sampleVillaExpensive, prefs, {});
  assert.ok(match.totalScore > miss.totalScore + 40);
});

test("Sale & rent budgets are strictly separated", () => {
  const rentPrefs = {
    preferredCities: ["Noida"],
    listingType: "rent",
    minBudget: 15000,
    maxBudget: 30000,
    propertyTypes: ["apartment"],
  };
  const rentRes = scorePropertyForUser(sampleRentalNoida, rentPrefs, {});
  const saleRes = scorePropertyForUser(sampleAptNoida, rentPrefs, {});
  assert.ok(rentRes.scoreBreakdown.listingType === 10);
  assert.ok(rentRes.scoreBreakdown.budget === 25);
  assert.equal(saleRes.scoreBreakdown.listingType, 0);
  assert.equal(saleRes.scoreBreakdown.budget, 0);
});

test("Activity signals boost relevance even without saved preferences", () => {
  const signals = {
    topCities: [{ value: "Noida", count: 3 }],
    topPropertyTypes: [{ value: "apartment", count: 3 }],
    topAmenities: [{ value: "Parking", count: 2 }],
    listingTypeAffinity: { sale: 3, rent: 0 },
    budgetSignals: { sale: { min: 6500000, max: 8000000, avg: 7250000, sampleCount: 2 }, rent: { sampleCount: 0 } },
    activityCounts: { recentlyViewed: 2, searches: 3, favorites: 1, inquiries: 0 },
  };
  const hit = scorePropertyForUser(sampleAptNoida, {}, signals);
  const miss = scorePropertyForUser(sampleVillaExpensive, {}, signals);
  assert.equal(hit.isPersonalized, true);
  assert.ok(hit.totalScore > miss.totalScore + 25);
});

test("Empty preferences & empty activity cleanly returns fallback neutral score", () => {
  const res = scorePropertyForUser(sampleAptNoida, {}, { activityCounts: {} });
  assert.equal(res.isPersonalized, false);
  assert.ok(res.totalScore > 0 && res.totalScore <= 100);
});

test("Feedback adjusts score in bounded manner without blocking whole category", () => {
  const propMap = new Map([["prop_1", sampleAptNoida], ["prop_2", sampleVillaExpensive]]);
  const fbLike = buildFeedbackContext([{ property: "prop_1", feedbackType: "like" }], propMap);
  const fbDislike = buildFeedbackContext([{ property: "prop_1", feedbackType: "not_interested" }], propMap);
  const fbNotRel = buildFeedbackContext([{ property: "prop_1", feedbackType: "not_relevant" }], propMap);
  const fbSeen = buildFeedbackContext([{ property: "prop_1", feedbackType: "already_seen" }], propMap);

  const prefs = { preferredCities: ["Noida"], listingType: "sale", maxBudget: 8000000, propertyTypes: ["apartment"] };
  const base = scorePropertyForUser(sampleAptNoida, prefs, {});
  const liked = scorePropertyForUser(sampleAptNoida, prefs, {}, fbLike);
  const disliked = scorePropertyForUser(sampleAptNoida, prefs, {}, fbDislike);
  const notRel = scorePropertyForUser(sampleAptNoida, prefs, {}, fbNotRel);
  const seen = scorePropertyForUser(sampleAptNoida, prefs, {}, fbSeen);

  assert.ok(liked.totalScore >= base.totalScore);
  assert.ok(disliked.totalScore < base.totalScore - 30);
  assert.ok(notRel.totalScore < base.totalScore - 20);
  assert.ok(seen.totalScore < base.totalScore - 10);

  // Another apartment still stays reasonably ranked (only -2 category nudge!)
  const otherApt = { ...sampleAptNoida, _id: "prop_99" };
  const otherAfterDislike = scorePropertyForUser(otherApt, prefs, {}, fbNotRel);
  assert.ok(otherAfterDislike.feedbackAdjustment >= -6);
});

test("Similarity scoring ranks same city/type/price/layout higher than dissimilar villa", () => {
  const closeMatch = {
    ...sampleAptNoida,
    _id: "prop_close",
    price: 7600000,
    area: 1250,
  };
  const close = computeSimilarityScore(sampleAptNoida, closeMatch);
  const far = computeSimilarityScore(sampleAptNoida, sampleVillaExpensive);
  assert.ok(close.similarityScore >= 85);
  assert.ok(close.similarityScore > far.similarityScore + 50);
  assert.ok(close.matchReasons.length > 0);
});

test("Similarity scoring does not mix sale & rent price similarity", () => {
  const res = computeSimilarityScore(sampleAptNoida, sampleRentalNoida);
  assert.equal(res.scoreBreakdown.price, 0);
});

console.log(`\nRECOMMENDATION_UNIT_SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`);
if (failed > 0) process.exitCode = 1;
