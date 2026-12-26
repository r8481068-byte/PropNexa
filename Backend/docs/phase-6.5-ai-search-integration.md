# PropNexa – Phase 6.5: AI Filters to Existing Search API Integration

## Architecture Overview

Phase 6.5 connects validated Gemini filter objects directly into the existing **Phase 5** property search engine — zero duplicate search systems and zero backend self-HTTP calls:

```text
User Query (AISearchBar.jsx)
  → POST /api/ai/search (Frontend/src/services/aiSearchService.js)
  → aiSearchController.js
  → geminiService.js (configured model via Backend/.env)
  → aiSearchService.js (strict JSON & allowlist validation)
  → propertySearchService.js (shared in-process Phase 5 engine)
  → MongoDB (status: "approved" enforced)
  → Properties + factual explanations + pagination
  → URL Query Params synced in Properties.jsx
```

## Shared Search Service Refactor

- Extracted reusable search logic from `Backend/src/controllers/propertyController.js` into `Backend/src/services/propertySearchService.js` (`searchApprovedProperties(rawQuery)`).
- `GET /api/properties` (`getAllProperties`) now delegates cleanly to `searchApprovedProperties(req.query)`, preserving identical API responses, validation, error status codes, sorting, pagination, and `$geoNear` behavior.
- `POST /api/ai/search` and `POST /api/ai/refine` invoke `searchApprovedProperties` in-process with the validated AI filter object.

## Filter Mapping Compliance

All AI filters map directly to Phase 5 query parameters:

- `search`, `city`, `state`, `locality` (maps to `address`), `propertyType`, `listingType`, `furnishing`
- `bedrooms`, `bathrooms` (minimum threshold behavior preserved)
- `minPrice`, `maxPrice`, `minArea`, `maxArea` (area units preserved)
- `amenities` (joined comma-separated string, `$all` behavior preserved)
- `sort`: `newest`, `oldest`, `price-low`, `price-high`, `area-low`, `area-high`, `relevant` (`nearest` reserved for browser geolocation)

## Visibility & Security Guarantees

- `status: "approved"` is unconditionally enforced inside `searchApprovedProperties`. Pending and rejected properties are never returned by AI search or manual search.
- Owner projections expose only safe public fields (`name`, `profileImage`); `rejectionReason` is excluded.
- When Gemini returns `needsClarification: true` or `intent: "invalid_query"`, the controller does **not** run a fallback broad DB query — it returns `properties: []` with the clarification prompt.

## Frontend Integration (`Frontend/src/pages/Properties.jsx`)

- `applyAIFiltersToUrl` syncs extracted AI `filters` and `sort` directly into React Router URL query parameters.
- Existing Phase 5 sidebar filters, active filter chips, sort dropdown, pagination, and browser refresh/back-forward all stay synchronized automatically.
- Clearing all filters or clicking **New Search** resets the AI session cleanly.
- Manual filter edits and chip removals remain accurate during follow-up conversational refinement because `handleAIRefine` reads live filter state from the URL params.
