# PropNexa – Phase 6.4: AI Search Query Parsing API

## Overview

Phase 6.4 implements the backend natural-language property search API (`POST /api/ai/search`) using the existing Phase 6.1 Gemini service (`Backend/src/services/geminiService.js`) and the Phase 6.3 prompt contract (`Backend/docs/phase-6.3-*.md`).

No duplicate Gemini SDK initialization or separate property search engine is introduced.

## Endpoint

- **Method & Path:** `POST /api/ai/search`
- **Access:** Public (protected by dedicated `aiSearchLimiter` of **40 requests / 15 minutes** per IP plus global write limiter)
- **Controller:** `Backend/src/controllers/aiSearchController.js` (`aiSearch`)
- **Service:** `Backend/src/services/aiSearchService.js` (`parseNaturalLanguageQuery`, `parseAndValidateAIResponse`, `validateAndNormalizeFilters`)
- **Route:** `Backend/src/routes/aiRoutes.js`

### Request Body

```json
{
  "query": "Find a furnished 2 BHK flat in Noida under 80 lakhs",
  "page": 1,
  "limit": 9
}
```

### Request Validation

| Rule | Status | Behavior |
|---|---|---|
| `query` missing or non-string | `400` | Rejected before Gemini call |
| `query` empty / whitespace-only | `400` | Rejected before Gemini call |
| `query.trim().length < 3` | `400` | Rejected before Gemini call |
| `query.trim().length > 300` | `400` | Rejected before Gemini call (`MAX_AI_QUERY_LENGTH = 300`) |
| Malformed JSON body | `400` | Express JSON parser error |

### Response Structure

Matches the Phase 6.3 JSON contract under `data`, paired with Phase 5 search results under `searchResults`:

```json
{
  "success": true,
  "data": {
    "intent": "property_search",
    "filters": {
      "city": "Noida",
      "propertyType": "apartment",
      "bedrooms": 2,
      "furnishing": "furnished",
      "maxPrice": 8000000
    },
    "sort": null,
    "missingInformation": [],
    "needsClarification": false,
    "clarificationQuestion": null
  },
  "searchResults": {
    "properties": [],
    "pagination": {},
    "summary": "Found ... matching approved property.",
    "explanations": {}
  }
}
```

## AI Output Validation (Never Trust Raw Model Output)

Every response from Gemini passes through `parseAndValidateAIResponse`:

1. Extracts strict JSON (handles optional ```json fences safely).
2. Verifies required top-level keys (`intent`, `filters`, `sort`, `missingInformation`, `needsClarification`, `clarificationQuestion`).
3. Enforces allowlisted `intent` (`property_search`, `clarification_needed`, `invalid_query`).
4. Strips unsupported filter keys (including `status`, `owner`, `rejectionReason`, internal fields).
5. Rejects any key containing `$`, `[`, or `]` (NoSQL operator injection defense) with `400`/`502`.
6. Enforces enum values (`propertyType`, `listingType`, `furnishing`, `sort`, `amenities` allowlist).
7. Enforces finite numeric bounds and `minPrice <= maxPrice`, `minArea <= maxArea`.
8. Never executes AI-generated MongoDB queries or raw JavaScript.

## Safe Error Mapping

| Internal Code | HTTP Status | Client Message |
|---|---|---|
| `GEMINI_CONFIG_ERROR` | `503` | AI search service is currently unavailable. |
| `GEMINI_AUTH_ERROR` | `502` | AI search service configuration error. |
| `GEMINI_MODEL_ERROR` | `502` | AI search model is currently unavailable. |
| `GEMINI_INVALID_REQUEST` | `400` | Please enter a valid search query. |
| `GEMINI_RATE_LIMIT` | `429` | AI search is busy right now. Please try again shortly. |
| `GEMINI_TIMEOUT` | `504` | AI search timed out. Please try again. |
| `GEMINI_NETWORK_ERROR` | `502` | Unable to reach the AI search service. Please try again. |
| `GEMINI_EMPTY_RESPONSE` | `502` | AI could not interpret your search. Please try rephrasing it. |
| `AI_INVALID_OUTPUT` | `502` | Sanitized validation failure message (no raw model text/stack traces) |

## Model Configuration

Configured strictly via `Backend/.env` (`GEMINI_API_KEY`, `GEMINI_MODEL`). Verified working model: `gemini-3.5-flash-lite` via `@google/genai` `3.12.0` Interactions API. Secrets are never exposed to the frontend or API responses.
