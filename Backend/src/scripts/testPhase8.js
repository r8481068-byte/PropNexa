const assert = require("node:assert/strict");
const { toSqft, computeSmartComparison } = require("../services/comparisonService");
const {
  filterOutliersIQR,
  calculateEstimateFromComparables,
} = require("../services/estimationService");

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

test("Area unit normalization (sqft, sqm, sqyd, invalid)", () => {
  assert.equal(toSqft(1000, "sqft"), 1000);
  assert.ok(toSqft(100, "sqm") > 1076 && toSqft(100, "sqm") < 1077);
  assert.equal(toSqft(100, "sqyd"), 900);
  assert.equal(toSqft(0, "sqft"), null);
  assert.equal(toSqft(-10, "sqft"), null);
  assert.equal(toSqft(100, "acres"), null);
});

test("Smart comparison highlights lowest sale price, largest area, and rate/sqft", () => {
  const res = computeSmartComparison([
    { _id: "a", listingType: "sale", price: 7000000, area: 1000, areaUnit: "sqft", bedrooms: 2, bathrooms: 2, amenities: ["Parking", "Lift"] },
    { _id: "b", listingType: "sale", price: 6500000, area: 900, areaUnit: "sqft", bedrooms: 2, bathrooms: 1, amenities: ["Parking"] },
    { _id: "c", listingType: "sale", price: 7500000, area: 1200, areaUnit: "sqft", bedrooms: 3, bathrooms: 2, amenities: ["Parking", "Gym"] },
  ]);
  assert.equal(res.highlights.lowestSalePriceId, "b");
  assert.equal(res.highlights.largestAreaId, "c");
  assert.equal(res.highlights.lowestSalePricePerSqftId, "c"); // 75L/1200 = 6250 vs 7000 / 7222
  assert.equal(res.highlights.mostBedroomsId, "c");
  assert.equal(res.mixedListingTypes, false);
  assert.deepEqual(res.allAmenities, ["Gym", "Lift", "Parking"]);
});

test("Smart comparison strictly separates sale and rent", () => {
  const res = computeSmartComparison([
    { _id: "s1", listingType: "sale", price: 7000000, area: 1000, areaUnit: "sqft" },
    { _id: "r1", listingType: "rent", price: 25000, area: 1000, areaUnit: "sqft" },
  ]);
  assert.equal(res.mixedListingTypes, true);
  assert.equal(res.highlights.lowestSalePriceId, null);
  assert.equal(res.highlights.lowestMonthlyRentId, null);
  assert.ok(res.summaryNotes.some((n) => n.includes("separated")));
});

test("Smart comparison normalizes mixed area units accurately", () => {
  const res = computeSmartComparison([
    { _id: "x", listingType: "sale", price: 6000000, area: 1000, areaUnit: "sqft" },
    { _id: "y", listingType: "sale", price: 6000000, area: 120, areaUnit: "sqm" }, // ~1291.67 sqft
  ]);
  assert.equal(res.highlights.largestAreaId, "y");
  assert.equal(res.highlights.lowestSalePricePerSqftId, "y");
});

test("IQR outlier filter removes extreme listing rate", () => {
  const items = [
    { id: "1", ratePerSqft: 6000 },
    { id: "2", ratePerSqft: 6200 },
    { id: "3", ratePerSqft: 6100 },
    { id: "4", ratePerSqft: 6300 },
    { id: "5", ratePerSqft: 25000 }, // extreme outlier
  ];
  const { cleaned, outliersRemoved } = filterOutliersIQR(items);
  assert.equal(outliersRemoved, 1);
  assert.equal(cleaned.length, 4);
});

test("Sale estimation excludes self, pending, wrong listingType, and duplicates", () => {
  const target = { _id: "t1", listingType: "sale", propertyType: "apartment", area: 1000, areaUnit: "sqft", city: "Noida", furnishing: "furnished" };
  const comps = [
    { _id: "t1", status: "approved", listingType: "sale", propertyType: "apartment", price: 99000000, area: 1000, areaUnit: "sqft", furnishing: "furnished" }, // self
    { _id: "p1", status: "pending", listingType: "sale", propertyType: "apartment", price: 99000000, area: 1000, areaUnit: "sqft", furnishing: "furnished" }, // pending
    { _id: "r1", status: "approved", listingType: "rent", propertyType: "apartment", price: 25000, area: 1000, areaUnit: "sqft", furnishing: "furnished" }, // wrong listingType
    { _id: "c1", status: "approved", listingType: "sale", propertyType: "apartment", price: 6500000, area: 1000, areaUnit: "sqft", furnishing: "furnished" },
    { _id: "c1", status: "approved", listingType: "sale", propertyType: "apartment", price: 6500000, area: 1000, areaUnit: "sqft", furnishing: "furnished" }, // duplicate
    { _id: "c2", status: "approved", listingType: "sale", propertyType: "apartment", price: 7000000, area: 1000, areaUnit: "sqft", furnishing: "furnished" },
    { _id: "c3", status: "approved", listingType: "sale", propertyType: "apartment", price: 6800000, area: 1000, areaUnit: "sqft", furnishing: "furnished" },
  ];
  const est = calculateEstimateFromComparables(target, comps, { locationScope: "city" });
  assert.equal(est.status, "estimated");
  assert.equal(est.comparableCount, 3);
  assert.equal(est.confidence, "medium");
  assert.ok(est.estimatedMin <= est.estimatedMid && est.estimatedMid <= est.estimatedMax);
  assert.ok(est.estimatedMid >= 6500000 && est.estimatedMid <= 7000000);
});

test("Rental estimation strictly uses rent comparables and marks monthly frequency", () => {
  const target = { _id: "rt", listingType: "rent", propertyType: "apartment", area: 1000, areaUnit: "sqft", city: "Noida", furnishing: "furnished" };
  const comps = [
    { _id: "s1", status: "approved", listingType: "sale", propertyType: "apartment", price: 7000000, area: 1000, areaUnit: "sqft", furnishing: "furnished" },
    { _id: "r1", status: "approved", listingType: "rent", propertyType: "apartment", price: 22000, area: 1000, areaUnit: "sqft", furnishing: "furnished" },
    { _id: "r2", status: "approved", listingType: "rent", propertyType: "apartment", price: 25000, area: 1000, areaUnit: "sqft", furnishing: "furnished" },
  ];
  const est = calculateEstimateFromComparables(target, comps, { locationScope: "city" });
  assert.equal(est.status, "estimated");
  assert.equal(est.frequency, "monthly");
  assert.equal(est.comparableCount, 2);
  assert.equal(est.confidence, "low");
  assert.ok(est.estimatedMid >= 20000 && est.estimatedMid <= 26000);
});

test("Honest insufficient_data returned when fewer than 2 comparables exist", () => {
  const target = { _id: "t", listingType: "sale", propertyType: "villa", area: 2500, areaUnit: "sqft", city: "Jaipur" };
  const comps = [{ _id: "only1", status: "approved", listingType: "sale", propertyType: "villa", price: 15000000, area: 2500, areaUnit: "sqft" }];
  const est = calculateEstimateFromComparables(target, comps, { locationScope: "city" });
  assert.equal(est.status, "insufficient_data");
  assert.equal(est.confidence, "none");
  assert.equal(est.comparableCount, 1);
  assert.equal(est.estimatedMid, undefined);
});

test("Estimation is deterministic for identical inputs", () => {
  const target = { _id: "t", listingType: "sale", propertyType: "apartment", area: 1200, areaUnit: "sqft", city: "Noida", furnishing: "semi-furnished" };
  const comps = [
    { _id: "c1", status: "approved", listingType: "sale", propertyType: "apartment", price: 6000000, area: 1000, areaUnit: "sqft", furnishing: "furnished" },
    { _id: "c2", status: "approved", listingType: "sale", propertyType: "apartment", price: 6600000, area: 1100, areaUnit: "sqft", furnishing: "semi-furnished" },
    { _id: "c3", status: "approved", listingType: "sale", propertyType: "apartment", price: 7200000, area: 1200, areaUnit: "sqft", furnishing: "unfurnished" },
  ];
  const e1 = calculateEstimateFromComparables(target, comps, { locationScope: "city" });
  const e2 = calculateEstimateFromComparables(target, comps, { locationScope: "city" });
  assert.equal(e1.estimatedMin, e2.estimatedMin);
  assert.equal(e1.estimatedMid, e2.estimatedMid);
  assert.equal(e1.estimatedMax, e2.estimatedMax);
});

console.log(`\nPHASE_8_UNIT_SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`);
if (failed > 0) process.exitCode = 1;
