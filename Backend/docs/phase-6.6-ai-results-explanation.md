# PropNexa – Phase 6.6: AI Search Results Explanation

## Design Choice: Deterministic Factual Explanations

Rather than issuing extra LLM calls to summarize MongoDB documents (which adds latency, consumes Gemini quota, and introduces hallucination risk), Phase 6.6 generates **deterministic, factual explanations** strictly from the actual returned MongoDB property document and the validated applied filters:

- **Functions:** `buildPropertyExplanation`, `buildSearchSummary`, `attachFactualExplanations` in `Backend/src/services/aiSearchService.js`.
- **Overhead:** `0 ms` extra network latency, `0` extra Gemini API calls.
- **Hallucination Risk:** Zero — every fact quoted comes directly from the database record (`city`, `propertyType`, `listingType`, `bedrooms`, `bathrooms`, `furnishing`, `price`, `area`, `areaUnit`, `amenities`, `address`).

## Response Format

Inside `searchResults`:

- `summary`: Concise overview string stating total approved matches and applied criteria (e.g., `"Found 2 approved properties matching Noida, apartment, 2+ BHK, furnished, under ₹80.0 L."`).
- `explanations`: Object keyed by MongoDB `property._id`, mapping each property to its concise factual match sentence (e.g., `"Matches your search: located in Noida, apartment, 2 BHK, furnished, ₹72.0 L, Parking, Lift."`).

## Frontend Rendering

- `Frontend/src/components/buyer/PropertyGrid.jsx` accepts an optional `explanations` map prop.
- `Frontend/src/components/buyer/PropertyCard.jsx` accepts an optional `matchExplanation` prop and renders a subtle, responsive blue highlight bar with a `Sparkles` icon only when present.
- Regular browsing (non-AI search) renders cards unchanged without empty badges or layout shift.
