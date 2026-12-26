# PropNexa – Phase 6.7: Conversational Search & Query Refinement

## Overview

Phase 6.7 enables iterative multi-turn natural-language refinement on top of the active search filters without modifying MongoDB schemas or storing unbounded server-side chat logs.

## Endpoint

- **Method & Path:** `POST /api/ai/refine`
- **Access:** Public (shares `aiSearchLimiter`: **40 requests / 15 minutes** per IP)
- **Controller:** `Backend/src/controllers/aiSearchController.js` (`aiRefine`)
- **Service:** `Backend/src/services/aiSearchService.js` (`validateRefinementState`, `buildRefinementPrompt`, `parseRefinementQuery`)

### Request Body

```json
{
  "message": "Only show furnished ones",
  "currentFilters": {
    "city": "Noida",
    "propertyType": "apartment",
    "bedrooms": 2,
    "maxPrice": 8000000
  },
  "currentSort": null,
  "page": 1,
  "limit": 9
}
```

## Security & State Preservation

- Client-supplied `currentFilters` and `currentSort` are strictly re-validated by `validateRefinementState` **before** calling Gemini.
  - Operator injection keys (`$`, `[`, `]`) → HTTP `400`.
  - Unauthorized/disallowed keys (e.g., `status: "pending"`, `owner`, `rejectionReason`) → HTTP `400`.
  - Empty/non-string/`>300` char `message` → HTTP `400`.
- When Gemini requests clarification on an ambiguous refinement, the controller preserves the existing validated `currentFilters` and `currentSort` instead of wiping them.
- On valid refinement, Gemini outputs the updated full filter object adhering to the Phase 6.3 JSON contract; existing unchanged criteria are retained, modified fields are updated, and explicitly removed fields are dropped.

## Frontend UX (`AISearchBar.jsx` & `Properties.jsx`)

- After an initial AI search, `AISearchBar.jsx` transitions cleanly into follow-up refinement mode showing:
  - Compact conversation trail (capped at last 10 messages in React state).
  - Quick refinement chips (`Only furnished ones`, `Sort by lowest price`, `Remove bedroom filter`, `Clear all filters`).
  - **New Search** reset control to start fresh.
- `Properties.jsx` reads live applied filters from the URL query parameters before calling `aiRefineSearch`, so manual chip removals or sidebar edits are respected on the next AI turn.
- No MongoDB schema changes or extra backend session collections were required.
