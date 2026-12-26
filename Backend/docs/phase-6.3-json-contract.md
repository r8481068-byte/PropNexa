# PropNexa – Phase 6.3: Structured JSON Output Contract

> **Contract Version:** `1.0`  
> **Aligned With:** `Backend/src/controllers/propertyController.js` (`GET /api/properties`) and `Backend/src/models/Property.js`.  
> Every key inside `filters` and every `sort` value maps **1:1** to an actual Phase 5 supported query parameter.

---

## 1. Top-Level JSON Schema

```json
{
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
}
```

### Top-Level Fields

| Field | Type | Required | Allowed Values / Rules |
| :--- | :--- | :---: | :--- |
| `intent` | `string` | Yes | `"property_search"` \| `"clarification_needed"` \| `"invalid_query"` |
| `filters` | `object` | Yes | Object containing **only** extracted supported Phase 5 filter keys (empty `{}` if none extracted). Omit unspecified keys rather than setting them to `""` or `null`. |
| `sort` | `string \| null` | Yes | One of `"newest"`, `"oldest"`, `"price-low"`, `"price-high"`, `"area-low"`, `"area-high"`, `"relevant"`, or `null` when user did not specify ordering. *(Note: `"nearest"` is reserved for browser geolocation flows only.)* |
| `missingInformation` | `string[]` | Yes | Array of missing essential keys from: `"location"`, `"budget"`, `"budgetUnit"`, `"propertyType"`, `"listingType"`. Empty `[]` if complete enough. |
| `needsClarification` | `boolean` | Yes | `true` if query is too ambiguous/incomplete to execute reliably without user input; otherwise `false`. |
| `clarificationQuestion` | `string \| null` | Yes | Single concise follow-up question when `needsClarification` is `true` (or when `intent` is `"invalid_query"`); otherwise `null`. |

---

## 2. Allowed `filters` Object Properties

All properties inside `filters` are **optional** (include a key **only** when explicitly stated or reliably implied in the query).

| Key | Type | Constraints / Allowed Values | Null Handling |
| :--- | :--- | :--- | :--- |
| `search` | `string` | Trimmed, max `100` chars (extra descriptive keywords, pincode, etc.) | Omit if unused |
| `city` | `string` | Trimmed, max `100` chars | Omit if unused |
| `state` | `string` | Trimmed, max `100` chars | Omit if unused |
| `locality` | `string` | Trimmed, max `100` chars (matches `address` in Phase 5) | Omit if unused |
| `propertyType` | `string` | `"apartment"` \| `"house"` \| `"villa"` \| `"plot"` \| `"commercial"` \| `"office"` \| `"studio"` | Omit if unused |
| `listingType` | `string` | `"sale"` \| `"rent"` | Omit if unused |
| `furnishing` | `string` | `"furnished"` \| `"semi-furnished"` \| `"unfurnished"` | Omit if unused |
| `bedrooms` | `integer` | `0` to `50` (Phase 5 applies `$gte`) | Omit if unused |
| `bathrooms` | `integer` | `0` to `50` (Phase 5 applies `$gte`) | Omit if unused |
| `minPrice` | `number` | Finite INR number `>= 0` (must be `<= maxPrice`) | Omit if unused |
| `maxPrice` | `number` | Finite INR number `>= 0` (must be `>= minPrice`) | Omit if unused |
| `minArea` | `number` | Finite sqft number `>= 0` (must be `<= maxArea`) | Omit if unused |
| `maxArea` | `number` | Finite sqft number `>= 0` (must be `>= minArea`) | Omit if unused |
| `amenities` | `string[]` | Max `15` items, each `<= 50` chars (case-insensitive `$all` match) | Omit if unused |

---

## 3. Disallowed Keys (MUST NEVER Appear in Output)

- `status` *(hardcoded to `"approved"` server-side)*
- `owner`, `ownerEmail`, `ownerPhone`, `password`, `rejectionReason`
- `lat`, `lng`, `radius`, `coordinates` *(AI must not guess coordinates; handled via browser geolocation)*
- `areaUnit`, `balconies`, `pincode` (use `search`), `country`
- `floor`, `facing`, `age`, `builder`, `reraId`, `petFriendly`, `parkingCount`
- Any MongoDB operator (`$ne`, `$gt`, `$gte`, `$lt`, `$lte`, `$in`, `$or`, `$regex`, `$where`)

---

## 4. Valid Example Payloads

### Example A – Clear Multi-Filter Search
```json
{
  "intent": "property_search",
  "filters": {
    "city": "Noida",
    "propertyType": "apartment",
    "bedrooms": 2,
    "furnishing": "furnished",
    "maxPrice": 8000000
  },
  "sort": null,
  "missingInformation": ["listingType"],
  "needsClarification": false,
  "clarificationQuestion": null
}
```

### Example B – Ambiguous Budget Unit
```json
{
  "intent": "clarification_needed",
  "filters": {
    "propertyType": "apartment"
  },
  "sort": null,
  "missingInformation": ["budgetUnit", "location"],
  "needsClarification": true,
  "clarificationQuestion": "By 'under 50', do you mean ₹50,000/month rent, ₹50 lakhs, or ₹50 crores, and which city are you searching in?"
}
```

### Example C – Prompt Injection / Invalid Query
```json
{
  "intent": "invalid_query",
  "filters": {},
  "sort": null,
  "missingInformation": [],
  "needsClarification": false,
  "clarificationQuestion": "Please enter a valid property search query (for example: 2 BHK flat in Noida under 80 lakhs)."
}
```

---

## 5. Server-Side Validation Requirements (for Phase 6.4)
1. Parse strictly with `JSON.parse()` (never `eval`).
2. Verify top-level object has only the 6 contract keys.
3. Strip/reject unknown keys in `filters` and validate every enum, numeric bound, and `min <= max` invariant.
4. On malformed model JSON or timeout, return a clean sanitized error — never crash or expose raw SDK output.
5. Pass validated filters directly to the existing Phase 5 `GET /api/properties` logic so approval filtering and owner privacy remain enforced identically.
