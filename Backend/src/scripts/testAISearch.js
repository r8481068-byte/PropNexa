const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const Module = require("node:module");

// Mock @google/genai strictly for deterministic offline tests
let mockGeminiText = "";
let mockGeminiError = null;
const origLoad = Module._load;

Module._load = function (request) {
  if (request === "@google/genai") {
    return {
      GoogleGenAI: class MockGoogleGenAI {
        constructor() {
          this.interactions = {
            create: async () => {
              if (mockGeminiError) throw mockGeminiError;
              return { id: "mock_int_1", output_text: mockGeminiText };
            },
          };
        }
      },
    };
  }
  return origLoad.apply(this, arguments);
};

process.env.GEMINI_API_KEY = "MOCK_TEST_KEY_NOT_REAL_123456";
process.env.GEMINI_MODEL = "gemini-3.5-flash-lite";

const {
  parseAndValidateAIResponse,
  validateAndNormalizeFilters,
  validateRefinementState,
  buildPropertyExplanation,
  buildSearchSummary,
  attachFactualExplanations,
  parseNaturalLanguageQuery,
  parseRefinementQuery,
} = require("../services/aiSearchService");
const { aiSearch, aiRefine } = require("../controllers/aiSearchController");

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL: ${name} -> ${err.message}`);
  }
}

const makeMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

(async () => {
  // === 1. Request validation (6.4.3) ===
  await test("6.4: Missing query -> 400", async () => {
    const res = makeMockRes();
    await aiSearch({ body: {} }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.body.success, false);
  });

  await test("6.4: Non-string query -> 400", async () => {
    const res = makeMockRes();
    await aiSearch({ body: { query: 12345 } }, res);
    assert.equal(res.statusCode, 400);
  });

  await test("6.4: Empty/whitespace query -> 400", async () => {
    const res = makeMockRes();
    await aiSearch({ body: { query: "   " } }, res);
    assert.equal(res.statusCode, 400);
  });

  await test("6.4: Too-short query (<3 chars) -> 400", async () => {
    const res = makeMockRes();
    await aiSearch({ body: { query: "hi" } }, res);
    assert.equal(res.statusCode, 400);
  });

  await test("6.4: Too-long query (>300 chars) -> 400", async () => {
    const res = makeMockRes();
    await aiSearch({ body: { query: "a".repeat(301) } }, res);
    assert.equal(res.statusCode, 400);
  });

  // === 2. AI output parsing & validation (6.4.4) ===
  await test("6.4: Valid JSON & fenced JSON parsed cleanly", async () => {
    const raw =
      '```json\n{"intent":"property_search","filters":{"city":"Noida","propertyType":"apartment","bedrooms":2,"maxPrice":8000000},"sort":null,"missingInformation":[],"needsClarification":false,"clarificationQuestion":null}\n```';
    const parsed = parseAndValidateAIResponse(raw);
    assert.equal(parsed.intent, "property_search");
    assert.equal(parsed.filters.city, "Noida");
    assert.equal(parsed.filters.maxPrice, 8000000);
  });

  await test("6.4: Malformed JSON rejected safely (AI_INVALID_OUTPUT)", async () => {
    assert.throws(
      () => parseAndValidateAIResponse("{bad json"),
      (err) => err.code === "AI_INVALID_OUTPUT"
    );
  });

  await test("6.4: Missing required top-level field rejected", async () => {
    assert.throws(
      () => parseAndValidateAIResponse(JSON.stringify({ intent: "property_search", filters: {} })),
      (err) => err.code === "AI_INVALID_OUTPUT"
    );
  });

  await test("6.4: Unsupported filter keys stripped & status bypass dropped", async () => {
    const parsed = parseAndValidateAIResponse(
      JSON.stringify({
        intent: "property_search",
        filters: { city: "Noida", status: "pending", ownerEmail: "x@y.com", facing: "east" },
        sort: null,
        missingInformation: [],
        needsClarification: false,
        clarificationQuestion: null,
      })
    );
    assert.deepEqual(parsed.filters, { city: "Noida" });
  });

  await test("6.4: Operator injection keys ($ne / brackets) rejected", async () => {
    assert.throws(
      () => validateAndNormalizeFilters({ "city[$ne]": "Delhi" }),
      (err) => err.code === "AI_INVALID_OUTPUT"
    );
    assert.throws(
      () => validateAndNormalizeFilters({ $where: "1" }),
      (err) => err.code === "AI_INVALID_OUTPUT"
    );
  });

  await test("6.4: Invalid enum / bounds / min>max rejected", async () => {
    assert.throws(() => validateAndNormalizeFilters({ propertyType: "castle" }));
    assert.throws(() => validateAndNormalizeFilters({ listingType: "lease" }));
    assert.throws(() => validateAndNormalizeFilters({ furnishing: "royal" }));
    assert.throws(() => validateAndNormalizeFilters({ bedrooms: -1 }));
    assert.throws(() => validateAndNormalizeFilters({ minPrice: 9000, maxPrice: 1000 }));
    assert.throws(() => validateAndNormalizeFilters({ minArea: 2000, maxArea: 500 }));
  });

  // === 3. Gemini error mapping in controller (6.4.5) ===
  await test("6.4: Gemini timeout -> HTTP 504 sanitized", async () => {
    mockGeminiError = Object.assign(new Error("Request timed out"), { name: "TimeoutError" });
    const res = makeMockRes();
    await aiSearch({ body: { query: "2 BHK in Noida" } }, res);
    assert.equal(res.statusCode, 504);
    assert.equal(res.body.code, "GEMINI_TIMEOUT");
    assert.ok(!JSON.stringify(res.body).includes("MOCK_TEST_KEY"));
  });

  await test("6.4: Gemini rate limit -> HTTP 429 sanitized", async () => {
    mockGeminiError = Object.assign(new Error("Rate limit exceeded"), { status: 429 });
    const res = makeMockRes();
    await aiSearch({ body: { query: "2 BHK in Noida" } }, res);
    assert.equal(res.statusCode, 429);
    assert.equal(res.body.code, "GEMINI_RATE_LIMIT");
  });

  await test("6.4: Gemini auth error -> HTTP 502 sanitized", async () => {
    mockGeminiError = Object.assign(new Error("API key not valid MOCK_TEST_KEY_NOT_REAL_123456"), { status: 401 });
    const res = makeMockRes();
    await aiSearch({ body: { query: "2 BHK in Noida" } }, res);
    assert.equal(res.statusCode, 502);
    assert.ok(!JSON.stringify(res.body).includes("MOCK_TEST_KEY"));
  });

  await test("6.4: Gemini empty output -> HTTP 502", async () => {
    mockGeminiError = null;
    mockGeminiText = "   ";
    const res = makeMockRes();
    await aiSearch({ body: { query: "2 BHK in Noida" } }, res);
    assert.equal(res.statusCode, 502);
    assert.equal(res.body.code, "GEMINI_EMPTY_RESPONSE");
  });

  await test("6.4: Clarification query returns 200 with empty properties (no DB bypass)", async () => {
    mockGeminiError = null;
    mockGeminiText = JSON.stringify({
      intent: "clarification_needed",
      filters: { propertyType: "apartment" },
      sort: null,
      missingInformation: ["budgetUnit", "location"],
      needsClarification: true,
      clarificationQuestion: "By 'under 50', do you mean ₹50,000/month rent or ₹50 lakhs?",
    });
    const res = makeMockRes();
    await aiSearch({ body: { query: "Find a flat under 50" } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.needsClarification, true);
    assert.equal(res.body.searchResults.properties.length, 0);
  });

  // === 4. Validate all 24 Phase 6.3 documented test cases (mocked contract) ===
  await test("6.3/6.8: All 24 documented prompt test cases pass strict contract validation", async () => {
    const doc = fs.readFileSync(
      path.resolve(__dirname, "../../docs/phase-6.3-test-cases.md"),
      "utf8"
    );
    const blocks = [...doc.matchAll(/```json\s*([\s\S]*?)```/g)];
    assert.equal(blocks.length, 24);
    for (let i = 0; i < blocks.length; i++) {
      mockGeminiError = null;
      mockGeminiText = blocks[i][1];
      const { data } = await parseNaturalLanguageQuery(`test case ${i + 1}`);
      assert.ok(["property_search", "clarification_needed", "invalid_query"].includes(data.intent));
    }
  });

  // === 5. Phase 6.6 Factual Explanations & Hallucination Prevention ===
  await test("6.6: Factual explanation includes only real DB values (no invented amenities)", async () => {
    const sample = {
      _id: "prop_1",
      propertyType: "apartment",
      listingType: "sale",
      city: "Noida",
      bedrooms: 2,
      furnishing: "furnished",
      price: 7200000,
      area: 1200,
      areaUnit: "sqft",
      amenities: ["Parking"],
    };
    const exp = buildPropertyExplanation(sample, {
      city: "Noida",
      bedrooms: 2,
      furnishing: "furnished",
      propertyType: "apartment",
      maxPrice: 8000000,
      amenities: ["Parking", "Swimming Pool"],
    });
    assert.ok(exp.includes("furnished"));
    assert.ok(exp.includes("2 BHK"));
    assert.ok(exp.includes("Noida"));
    assert.ok(exp.includes("Parking"));
    assert.ok(!exp.includes("Swimming Pool"), "Must NOT claim missing amenity exists!");
    assert.ok(!exp.includes("verified"));

    const summaryZero = buildSearchSummary(0, { city: "Noida" });
    assert.ok(summaryZero.includes("No approved properties"));

    const bundle = attachFactualExplanations([sample], { city: "Noida" }, 1);
    assert.equal(typeof bundle.explanations.prop_1, "string");
  });

  // === 6. Phase 6.7 Refinement State Validation & Preservation ===
  await test("6.7: Malicious/invalid refinement state rejected with 400", async () => {
    assert.throws(() => validateRefinementState({ status: "pending" }, null));
    assert.throws(() => validateRefinementState({ "city[$ne]": "Delhi" }, null));
    assert.throws(() => validateRefinementState({}, "dropTable"));
  });

  await test("6.7: Refinement preserves existing filters when adding furnishing", async () => {
    mockGeminiError = null;
    mockGeminiText = JSON.stringify({
      intent: "property_search",
      filters: { city: "Noida", bedrooms: 2, maxPrice: 8000000, furnishing: "furnished" },
      sort: null,
      missingInformation: [],
      needsClarification: false,
      clarificationQuestion: null,
    });
    const { data } = await parseRefinementQuery("Only furnished ones", {
      filters: { city: "Noida", bedrooms: 2, maxPrice: 8000000 },
      sort: null,
    });
    assert.deepEqual(data.filters, {
      city: "Noida",
      bedrooms: 2,
      maxPrice: 8000000,
      furnishing: "furnished",
    });
  });

  await test("6.7: Empty refinement message rejected 400", async () => {
    const res = makeMockRes();
    await aiRefine({ body: { message: "   ", currentFilters: {} } }, res);
    assert.equal(res.statusCode, 400);
  });

  await test("6.7: Ambiguous refinement preserves existing validated filters", async () => {
    mockGeminiError = null;
    mockGeminiText = JSON.stringify({
      intent: "clarification_needed",
      filters: {},
      sort: null,
      missingInformation: ["budgetUnit"],
      needsClarification: true,
      clarificationQuestion: "Do you mean ₹50 lakhs or ₹50,000/month?",
    });
    const res = makeMockRes();
    await aiRefine(
      {
        body: {
          message: "Change budget to 50",
          currentFilters: { city: "Noida", bedrooms: 2 },
          currentSort: "price-low",
        },
      },
      res
    );
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.needsClarification, true);
    assert.deepEqual(res.body.data.filters, { city: "Noida", bedrooms: 2 });
    assert.equal(res.body.data.sort, "price-low");
  });

  console.log(`\nMOCKED_AI_TESTS_SUMMARY: ${passed}/${passed + failed} passed (${failed} failed)`);
  if (failed > 0) process.exitCode = 1;
})();
