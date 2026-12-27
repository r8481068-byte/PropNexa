# PropNexa – API Documentation

## Base URL

`http://localhost:5000/api`

## 1. User Registration

**Endpoint:** `/auth/register`

**Method:** `POST`

**Description:** Creates a new buyer or property owner account.

### Request Body

```json
{
  "name": "Test User",
  "email": "test@example.com",
  "password": "Test12345",
  "phone": "9876543210",
  "role": "buyer"
}
```

### Required Fields

| Field | Description |
|---|---|
| name | User's full name |
| email | Valid and unique email |
| password | Minimum 8 characters |
| phone | Optional phone number |
| role | buyer or owner |

### Success Response

**Status:** `201 Created`

```json
{
  "success": true,
  "message": "User registered successfully",
  "user": {
    "id": "USER_ID",
    "name": "Test User",
    "email": "test@example.com",
    "phone": "9876543210",
    "role": "buyer",
    "isVerified": false,
    "createdAt": "DATE"
  }
}
```

### Error Responses

| Status | Meaning |
|---|---|
| 400 | Validation failed |
| 409 | Email already registered |
| 500 | Internal server error |

## Security Notes

- Passwords are hashed using bcrypt.
- Password is excluded from the default User query selection.
- Registration does not allow users to create admin accounts.
- Input validation is performed using express-validator.

---

## 2. Advanced Property Search & Filters (Phase 5)

**Endpoint:** `/properties`

**Method:** `GET`

**Access:** Public (returns only `status: "approved"` properties; `rejectionReason` and private owner fields like email/phone/password are never exposed).

### Query Parameters

| Parameter | Type | Description / Validation |
|---|---|---|
| `search` | string | Multi-word case-insensitive partial keyword search (max 100 chars, max 6 meaningful tokens after stop-word removal; regex-escaped). Matches `title`, `description`, `address`, `city`, `state`, `pincode`, `propertyType`. |
| `city` | string | Case-insensitive partial city match (max 100 chars). |
| `state` | string | Case-insensitive partial state match (max 100 chars). |
| `locality` | string | Case-insensitive partial match against `address` (max 100 chars). |
| `propertyType` | string | One of: `apartment`, `house`, `villa`, `plot`, `commercial`, `office`, `studio`. |
| `listingType` | string | One of: `sale`, `rent`. |
| `furnishing` | string | One of: `furnished`, `semi-furnished`, `unfurnished`. |
| `bedrooms` | integer | Minimum bedrooms (`0`–`50`, uses `$gte`). |
| `bathrooms` | integer | Minimum bathrooms (`0`–`50`, uses `$gte`). |
| `minPrice` / `maxPrice` | number | Non-negative price range; `minPrice` cannot exceed `maxPrice`. |
| `minArea` / `maxArea` | number | Non-negative area range; `minArea` cannot exceed `maxArea`. |
| `amenities` | string / array | Comma-separated (`?amenities=Parking,Gym`) or repeated (`?amenities=Parking&amenities=Gym`); case-insensitive `$all` match (max 15 items, max 50 chars each). |
| `lat` / `lng` | number | GeoJSON geospatial search origin (`lat` in `[-90, 90]`, `lng` in `[-180, 180]`). Both are required together. **Stored internally in GeoJSON order `[longitude, latitude]`.** |
| `radius` | number | Search radius in km (`> 0` and `<= 500`, default `10`). Requires `lat` and `lng`. |
| `sort` | string | Allowlisted sort option: `newest`, `oldest`, `price-low`, `price-high`, `area-low`, `area-high`, `nearest` (when `lat`/`lng` supplied), `relevant` (when `search` supplied). Defaults to `nearest` for geo queries, otherwise `newest`. |
| `page` | integer | Positive integer (`>= 1`, default `1`, max `10000`). |
| `limit` | integer | Positive integer (`1`–`50`, default `10`; values above `50` are capped at `50`). |

### Example Requests

```text
GET /api/properties?search=Apartment%20in%20Greater%20Noida&sort=relevant
GET /api/properties?city=Gurugram&propertyType=villa&listingType=sale&bedrooms=3&bathrooms=3&furnishing=furnished&amenities=Parking,Gym&minPrice=5000000&maxPrice=20000000&sort=price-low&page=1&limit=9
GET /api/properties?lat=28.4595&lng=77.099&radius=25&sort=nearest
```

### Success Response (`200 OK`)

```json
{
  "success": true,
  "message": "Properties fetched successfully",
  "properties": [
    {
      "_id": "PROPERTY_ID",
      "title": "Skyline Villa",
      "propertyType": "villa",
      "listingType": "sale",
      "price": 12500000,
      "area": 3200,
      "areaUnit": "sqft",
      "bedrooms": 4,
      "bathrooms": 4,
      "furnishing": "furnished",
      "amenities": ["Parking", "Gym"],
      "city": "Gurugram",
      "state": "Haryana",
      "location": { "type": "Point", "coordinates": [77.099, 28.4595] },
      "owner": { "_id": "USER_ID", "name": "Owner Name", "profileImage": { "url": "", "publicId": "" } },
      "status": "approved",
      "distanceKm": 0.0
    }
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 1,
    "totalProperties": 1,
    "limit": 10,
    "hasNextPage": false,
    "hasPrevPage": false
  }
}
```

*Note: `distanceKm` and `locationSearch` are included when geospatial parameters (`lat` and `lng`) are provided.*

### Error Responses

| Status | Meaning |
|---|---|
| 400 | Invalid query parameter, operator injection attempt, out-of-range coordinates/radius, invalid enum/sort, invalid pagination, or min > max range |
| 429 | Rate limit exceeded (`500` read requests / 15 min) |
| 500 | Server error |

### Database Indexes

Reused: `location` (`2dsphere`), `owner`, `city`, `price`, `{ listingType, status }`, `{ propertyType, city }`.  
Added (Phase 5): `{ status, createdAt: -1 }`, `area`, `state`, `{ status, bedrooms, bathrooms }`, `{ status, furnishing }`.

### Environment Variables

No additional environment variables or third-party map API keys are required for Phase 5. Frontend location search uses the browser Geolocation API with manual latitude/longitude fallback.

---

## 3. Gemini AI Integration (Phase 6.1)

PropNexa integrates the official unified Google Gen AI SDK (`@google/genai` `3.12.0`) on the **backend only** using the **Interactions API** (`client.interactions.create`).

> Phase 6.1 is infrastructure integration only. No public AI endpoints or frontend AI features are exposed yet.

### Required Environment Variables (`Backend/.env`)

| Variable | Required | Example | Description |
|---|---|---|---|
| `GEMINI_API_KEY` | Yes | *(set locally, never commit)* | Server-side API key from Google AI Studio |
| `GEMINI_MODEL` | Yes | `gemini-3.8-flash` | Configurable Gemini text-generation model |

See `Backend/.env.example` for the full list of placeholder variable names.

### Local Setup

1. Install backend dependencies:
   ```bash
   cd Backend
   npm install
   ```
2. Obtain an API key from Google AI Studio and paste it locally into `Backend/.env`:
   ```env
   GEMINI_API_KEY=your_local_key_here
   GEMINI_MODEL=gemini-3.8-flash
   ```
3. Run the repeatable connection test:
   ```bash
   npm run test:gemini
   ```

### Common Error Codes (`GeminiServiceError`)

| Code | Meaning | Retried? |
|---|---|---|
| `GEMINI_CONFIG_ERROR` | Missing `GEMINI_API_KEY` or missing/invalid `GEMINI_MODEL` | No |
| `GEMINI_AUTH_ERROR` | Invalid or unauthorized API key (`401`/`403`) | No |
| `GEMINI_MODEL_ERROR` | Configured model not found or unsupported (`404`) | No |
| `GEMINI_INVALID_REQUEST` | Invalid prompt or malformed request (`400`) | No |
| `GEMINI_RATE_LIMIT` | Quota or rate limit exceeded (`429`) | Yes (bounded) |
| `GEMINI_TIMEOUT` | Request exceeded timeout window | Yes (bounded) |
| `GEMINI_NETWORK_ERROR` | Network/DNS connection error | Yes (bounded) |
| `GEMINI_EMPTY_RESPONSE` | Response contained no text output | No |
| `GEMINI_API_ERROR` | Unexpected SDK or temporary server error (`5xx`) | Only `5xx` |

### Security Rules

- Keep `GEMINI_API_KEY` strictly in `Backend/.env` (ignored by Git).
- Never add Gemini keys to `Frontend/.env`, `VITE_*` variables, source code, docs, or Git commits.
- Never log raw API keys or return provider secrets in error messages; `geminiService.js` redacts key values automatically.

---

## 4. Buyer Property Preferences (Phase 7.1)

Stores structured buyer preferences inside the existing `User` document (`preferences` subdocument, `_id: false`) to power future Phase 7 recommendation matching without creating duplicate collections or breaking existing users.

### Schema (`User.preferences`)

| Field | Type | Default | Validation |
|---|---|---|---|
| `preferredCities` | `[String]` | `[]` | Max 15 items, max 80 chars each, trimmed & deduplicated |
| `preferredStates` | `[String]` | `[]` | Max 15 items, max 80 chars each, trimmed & deduplicated |
| `preferredLocalities` | `[String]` | `[]` | Max 15 items, max 80 chars each, trimmed & deduplicated |
| `listingType` | `String` | `""` | Enum: `""`, `"sale"`, `"rent"` |
| `minBudget` | `Number \| null` | `null` | Finite, `>= 0`, `<= 10000000000`, `minBudget <= maxBudget` |
| `maxBudget` | `Number \| null` | `null` | Finite, `>= 0`, `<= 10000000000`, `minBudget <= maxBudget` |
| `propertyTypes` | `[String]` | `[]` | Enum: `apartment`, `house`, `villa`, `plot`, `commercial`, `office`, `studio` |
| `bedrooms` | `Number \| null` | `null` | Whole integer `0`–`50` |
| `bathrooms` | `Number \| null` | `null` | Whole integer `0`–`50` |
| `furnishing` | `String` | `""` | Enum: `""`, `"furnished"`, `"semi-furnished"`, `"unfurnished"` |
| `minArea` | `Number \| null` | `null` | Finite, `>= 0`, `<= 1000000` (sqft) |
| `amenities` | `[String]` | `[]` | Max 15 items, max 50 chars each, trimmed & deduplicated |
| `updatedAt` | `Date \| null` | `null` | Set automatically on save |

### Endpoints

#### Get Current Buyer Preferences
- **Method & Path:** `GET /api/users/preferences`
- **Access:** Private — Buyer only (`authenticateUser`, `authorizeRoles("buyer")`)
- **Success (`200 OK`):**
```json
{
  "success": true,
  "message": "Preferences fetched successfully",
  "preferences": {
    "preferredCities": ["Noida", "Greater Noida"],
    "preferredStates": ["Uttar Pradesh"],
    "preferredLocalities": ["Sector 62"],
    "listingType": "sale",
    "minBudget": 4000000,
    "maxBudget": 8500000,
    "propertyTypes": ["apartment", "villa"],
    "bedrooms": 2,
    "bathrooms": 2,
    "furnishing": "furnished",
    "minArea": 1100,
    "amenities": ["Parking", "Lift", "Gym"],
    "updatedAt": "2026-12-26T15:00:00.000Z"
  },
  "hasPreferences": true
}
```
When no preferences have been saved yet, returns default empty arrays / `null` / `""` with `"hasPreferences": false`.

#### Create or Update Buyer Preferences
- **Method & Path:** `PUT /api/users/preferences`
- **Access:** Private — Buyer only (`authenticateUser`, `authorizeRoles("buyer")`)
- **Request Body:** Any subset of the schema fields above (omitted fields default cleanly; `userId` or other ownership fields in `req.body` are strictly ignored — identity is always derived from `req.user._id`).
- **Success (`200 OK`):** Same structure as `GET`, with `"message": "Preferences saved successfully"`.

### Validation & Authorization Rules

| Status | Condition |
|---|---|
| `400` | Malformed JSON/body, `minBudget > maxBudget`, negative budgets/area, invalid `propertyTypes`/`listingType`/`furnishing`, non-integer or out-of-range `bedrooms`/`bathrooms`, non-array strings, operator injection characters (`$`, `[`, `]`) |
| `401` | Unauthenticated request |
| `403` | Authenticated non-buyer (`owner` or `admin`) |
| `404` | Authenticated user document not found |
| `500` | Unexpected server error |

---

## 5. User Activity Tracking & Recommendation Signals (Phase 7.2)

Extends the existing `UserActivity` collection (one document per user, zero duplicate models) to track buyer property views, manual & AI searches, favorite toggles, and inquiry lifecycle events without storing inquiry messages, emails, phone numbers, tokens, or raw AI prompts.

### Schema (`UserActivity`)

- `user` (`ObjectId`, ref `User`, required, unique index)
- `recentlyViewed` (array, capped at latest **20** unique approved properties, newest first): `{ property, viewedAt }`
- `searchHistory` (array, capped at latest **20** deduplicated searches, newest first): `{ search, city, locality, propertyType, listingType, furnishing, minPrice, maxPrice, bedrooms, minArea, maxArea, source: "manual"|"ai", searchedAt }`
- `events` (array, capped at latest **100** events, newest first): `{ activityType, property, source: "manual"|"ai"|"web", metadata: { city, propertyType, listingType, status }, createdAt }`
- **Event types (`ACTIVITY_TYPES`):** `property_view`, `search`, `favorite_add`, `favorite_remove`, `inquiry_create`, `inquiry_status_update`
- **Indexes:** unique `{ user: 1 }`; compound `{ user: 1, "events.activityType": 1, "events.createdAt": -1 }`

### Endpoints (All Private – Buyer Only: `authenticateUser`, `authorizeRoles("buyer")`)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/activity/recently-viewed` | Paginated (`?page=&limit=`) approved recently viewed properties |
| `POST` | `/api/activity/recently-viewed` | Record approved property view (updates `viewedAt`, suppresses duplicate `property_view` event for 30 min) |
| `DELETE` | `/api/activity/recently-viewed` | Clear buyer's recently viewed history only |
| `GET` | `/api/activity/search-history` | Paginated (`?page=&limit=`) recent manual & AI searches |
| `POST` | `/api/activity/search-history` | Record meaningful normalized search (rejects empty `400`, suppresses consecutive duplicates, caps at 20) |
| `DELETE` | `/api/activity/search-history` | Clear buyer's search history only |
| `GET` | `/api/activity/events` | Paginated (`?type=&page=&limit=`) buyer activity event log (rejects invalid `type` with `400`) |
| `DELETE` | `/api/activity/events` | Clear buyer's event log only |
| `GET` | `/api/activity/signals` | Aggregated recommendation signals for Phase 7.3 (no ranking/Gemini call) |
| `DELETE` | `/api/activity` | Clear `recentlyViewed`, `searchHistory`, and `events` ONLY (**never deletes favorites or inquiries**) |

### Recommendation Signals Response (`GET /api/activity/signals`)

```json
{
  "success": true,
  "message": "Recommendation signals fetched successfully",
  "signals": {
    "topPropertyTypes": [{ "value": "apartment", "count": 3 }],
    "topCities": [{ "value": "Noida", "count": 4 }],
    "topLocalities": [],
    "topAmenities": [{ "value": "Parking", "count": 2 }],
    "listingTypeAffinity": { "sale": 3, "rent": 1 },
    "budgetSignals": {
      "sale": { "min": 750000, "max": 8000000, "avg": 4375000, "sampleCount": 2 },
      "rent": { "min": 25000, "max": 25000, "avg": 25000, "sampleCount": 1 }
    },
    "recentSearchFilters": [],
    "activityCounts": { "recentlyViewed": 1, "searches": 2, "favorites": 1, "inquiries": 1, "events": 5 },
    "generatedAt": "2026-12-26T16:00:00.000Z"
  }
}
```

### Retention, Privacy & Security Rules

- Identity is strictly derived from `req.user._id`; client-supplied `userId` is never trusted.
- Unauthenticated requests return `401`; non-buyers (`owner`/`admin`) return `403`.
- Invalid property IDs return `400`; non-approved/missing properties return `404`.
- Automatic tracking hooks in `favoriteController.js` and `inquiryController.js` are non-blocking and never store inquiry message text, emails, phones, tokens, or passwords.
- Clearing activity **never** deletes `Favorite` or `Inquiry` documents.

---

## 6. AI-Powered Recommendation System (Phases 7.3–7.7)

Explainable weighted scoring engine combining Phase 7.1 `User.preferences`, Phase 7.2 `getRecommendationSignals()`, and Phase 7.7 `RecommendationFeedback` (zero Gemini calls required for ranking; strictly enforces `status: "approved"` and safe owner projections).

### Weights Configuration

| Algorithm | Weights (Sum = 100) |
|---|---|
| **Personalized (`for-you`)** | Location `25`, Budget `25` (sale/rent separated), Property Type `15`, Listing Type `10`, Beds/Baths `10`, Amenities `10`, Furnishing/Area `5` |
| **Similarity (`similar`)** | Location `25`, Property Type `20`, Price `20` (same listingType only), Bedrooms `10`, Area `10`, Bathrooms `5`, Amenities `5`, Furnishing `5` |
| **Trending (`trending`)** | Unique Views `30`, Active Favorites `30`, Unique Buyer Inquiries `30`, Recent 7d Engagement `10` |

### Feedback Model (`RecommendationFeedback`)

- Fields: `user` (`ObjectId` ref `User`), `property` (`ObjectId` ref `Property`), `recommendationType` (`"personalized" | "similar" | "trending"`), `feedbackType` (`"like" | "not_interested" | "not_relevant" | "already_seen"`), `timestamps`.
- Indexes: unique `{ user: 1, property: 1, recommendationType: 1 }`; `{ user: 1, updatedAt: -1 }`.
- Separate from `Favorite`. Bounded ranking nudges (`like: +6`, `already_seen: -20`, `not_relevant: -30`, `not_interested: -45`; category nudge capped at `±6`).

### Endpoints

| Method | Path | Access | Notes |
|---|---|---|---|
| `GET` | `/api/recommendations/for-you` | Buyer (`401`/`403`) | `?page=&limit=&listingType=&city=&propertyType=`; returns `recommendations`, `mode` (`personalized` / `preference_only` / `activity_only` / `fallback_recent`), `weights`, `pagination` |
| `GET` | `/api/recommendations/similar/:propertyId` | Public | Excludes source & non-approved properties (`400` bad ID, `404` missing/unapproved); returns `similarityScore`, `scoreBreakdown`, `matchReasons` |
| `GET` | `/api/recommendations/trending` | Public | `?window=7d|30d|all&city=&propertyType=&listingType=&page=&limit=`; deduplicates unique viewers/favorites/inquiries; honest `hasActivity: false` when empty |
| `GET` | `/api/recommendations/feedback` | Buyer (`401`/`403`) | Authenticated buyer's feedback records |
| `POST` | `/api/recommendations/feedback` | Buyer (`401`/`403`) | Upserts `{ propertyId, feedbackType, recommendationType }` (prevents duplicates) |
| `PATCH` | `/api/recommendations/feedback/:propertyId` | Buyer (`401`/`403`) | Updates existing feedback (`404` if missing) |
| `DELETE` | `/api/recommendations/feedback/:propertyId` | Buyer (`401`/`403`) | Removes feedback (`?recommendationType=personalized`) |

### Security Rules

- Identity always derived from `req.user._id` (forged `userId` ignored).
- Draft, pending, rejected, sold, and rented properties are never exposed.
- Owner projections contain only `name` and `profileImage`; private emails/phones/passwords/tokens are never exposed.

---

## 7. Property Comparison & Price/Rent Estimation (Phase 8)

### A. Saved Comparison Model (`Comparison`)

- `user` (`ObjectId` ref `User`, required)
- `title` (`String`, trimmed, `2–80` chars, required)
- `properties` (`[ObjectId]` ref `Property`, validated `1–4` unique IDs)
- `timestamps` + index `{ user: 1, updatedAt: -1 }`

### B. Comparison APIs (`/api/comparisons`)

| Method | Path | Access | Notes |
|---|---|---|---|
| `POST` | `/api/comparisons/preview` | Public | `{ propertyIds: [1..4] }` → approved properties + `highlights`, `perPropertyMetrics`, `allAmenities`, `summaryNotes`, `unavailableIds` |
| `GET` | `/api/comparisons` | Private | Authenticated user's saved comparisons (paginated) |
| `POST` | `/api/comparisons` | Private | `{ title, propertyIds }` — derives owner from `req.user._id`, rejects duplicate/non-approved/`>4` IDs (`400`) |
| `GET` | `/api/comparisons/:id` | Private (owner) | Returns hydrated saved comparison (`403` for other users, `404` missing) |
| `PATCH` | `/api/comparisons/:id` | Private (owner) | Rename `title` and/or update `propertyIds` |
| `DELETE` | `/api/comparisons/:id` | Private (owner) | Delete saved comparison |

**Comparison Rules:** Sale and rental prices are strictly separated; areas are normalized to `sqft` (`sqm × 10.7639`, `sqyd × 9`); no single "best overall" winner is declared from one metric.

### C. Sale & Rent Estimation APIs (`/api/estimations`)

| Method | Path | Access | Notes |
|---|---|---|---|
| `GET` | `/api/estimations/property/:propertyId` | Public | Runs sale **or** rent engine based on target property's `listingType` (excludes self & non-approved) |
| `POST` | `/api/estimations/estimate` | Public | `{ city, state, propertyType, listingType, area, areaUnit, bedrooms, bathrooms, furnishing }` |

**Estimation Methodology:**
- Strictly separates `sale` from `rent`; considers only `status: "approved"` listings with positive `price` and `area`.
- City match first, state-level fallback only when `< 2` city comparables exist (honestly flagged with `locationScope: "state"` and `confidence: "low"`).
- Normalizes area units to `sqft`, filters extreme rate-per-sqft outliers via IQR (`sample >= 4`), applies conservative furnishing normalization (`furnished: 1.08`, `semi-furnished: 1.03`, `unfurnished: 1.0`).
- Returns `status: "insufficient_data"` when `< 2` eligible comparables exist — never fabricates market prices or fake accuracy percentages.
- Confidence levels (`high` ≥ 6 city comps, `medium` 3–5, `low` 2 or state fallback, `none` < 2).
- Every response includes the indicative estimate disclaimer.

### D. Verification Commands

```bash
npm --prefix Backend run test:phase8
npm --prefix Backend run test:recommendations
npm --prefix Backend run test:ai
npm --prefix Frontend run lint
npm --prefix Frontend run build
```

---

## 8. Advanced Admin Dashboard & Platform Management (Phase 9)

All `/api/admin/*` endpoints require `authenticateUser` + `authorizeRoles("admin")` (`401` unauthenticated, `403` buyer/owner). Audit logs are immutable and read-only through the API (no update/delete endpoints).

### New & Extended Models
- **`User.js`:** added backward-compatible `blockReason`, `blockedAt`, `blockedBy` (reuses existing `isBlocked`).
- **`Property.js`:** added backward-compatible soft removal (`isRemoved`, `removalReason`, `removedAt`, `removedBy`) and `verificationHistory` array. Public/AI search excludes `isRemoved: true`.
- **`Inquiry.js`:** added separate `adminStatus` (`new | contacted | in_progress | closed`) and `adminNotes` — never overwrites buyer-owner `status`.
- **`Report.js`:** `reporter`, `targetType` (`property | user`), `targetId`, `category`, `description`, `status` (`pending | under_review | resolved | rejected`), `resolutionReason`, `reviewedBy`, `reviewedAt`.
- **`AuditLog.js`:** immutable records (`admin`, `action`, `targetType`, `targetId`, `reason`, safe `metadata`, `createdAt`). Never logs passwords, tokens, or secrets.

### Endpoints

| Module | Method | Endpoint | Access |
|---|---|---|---|
| **9.1** | `GET` | `/api/admin/dashboard/overview?range=7d\|30d\|90d\|all\|custom&startDate=&endDate=` | Admin |
| **9.1** | `GET` | `/api/admin/dashboard/recent-activities` | Admin |
| **9.2** | `GET` | `/api/admin/users?page=&limit=&search=&role=&status=&sort=` | Admin |
| **9.2** | `GET` | `/api/admin/users/:id` | Admin |
| **9.2** | `PATCH` | `/api/admin/users/:id/block` *(prevents self-block & blocking admins)* | Admin |
| **9.2** | `PATCH` | `/api/admin/users/:id/unblock` | Admin |
| **9.3** | `GET` | `/api/admin/properties?page=&limit=&search=&status=&includeRemoved=&sort=` | Admin |
| **9.3** | `GET` | `/api/admin/properties/:id` *(includes `verificationHistory`)* | Admin |
| **9.3** | `PATCH` | `/api/admin/properties/:id/approve` | Admin |
| **9.3** | `PATCH` | `/api/admin/properties/:id/reject` *(requires `rejectionReason`)* | Admin |
| **9.3** | `PATCH` | `/api/admin/properties/:id/remove` *(soft removal, requires `reason`)* | Admin |
| **9.4** | `GET` | `/api/admin/inquiries?page=&limit=&search=&status=&adminStatus=` | Admin |
| **9.4** | `GET` | `/api/admin/inquiries/:id` | Admin |
| **9.4** | `PATCH` | `/api/admin/inquiries/:id/status` *(updates `adminStatus` only)* | Admin |
| **9.5** | `POST` | `/api/reports` *(rate-limited `15/15m`, duplicate guard)* | Authenticated |
| **9.5** | `GET` | `/api/admin/reports?page=&limit=&status=&category=&targetType=` | Admin |
| **9.5** | `GET` | `/api/admin/reports/:id` | Admin |
| **9.5** | `PATCH` | `/api/admin/reports/:id/status` *(`under_review`/`resolved`/`rejected`)* | Admin |
| **9.6** | `GET` | `/api/admin/analytics/users\|properties\|inquiries\|popular` | Admin |
| **9.7** | `GET` | `/api/admin/audit-logs?page=&limit=&action=&targetType=&search=` | Admin |

---

## 9. Phase 10 – Real-Time Communication & Notification System

### Models & Indexes
- **`User.js` (embedded):** `notificationPreferences` (`inquiry`, `chat`, `propertyApproval`, `propertyRejection`, `adminUpdates`, `updatedAt`) — all booleans default to `true`.
- **`Notification.js`:** `user`, `title`, `message`, `type` (`inquiry_new | inquiry_status | chat_message | property_approved | property_rejected | property_removed | admin_update | system`), `category` (`inquiry | chat | propertyApproval | propertyRejection | adminUpdates`), `relatedProperty`, `relatedInquiry`, `relatedConversation`, `isRead`, `readAt`, `metadata`.
  - Indexes: `{ user: 1, isRead: 1, createdAt: -1 }`, `{ user: 1, category: 1, createdAt: -1 }`, `{ user: 1, createdAt: -1 }`.
- **`Conversation.js`:** `participants` (2 distinct Users), `buyer`, `owner`, `property`, `inquiry`, unique `conversationKey` (`buyer:owner:propertyId|general`), `lastMessage`, `lastMessageAt`, `lastMessageSender`, `unreadCounts` (Map), `archivedBy`.
  - Indexes: unique `{ conversationKey: 1 }`, `{ participants: 1, lastMessageAt: -1 }`, `{ buyer: 1, owner: 1, property: 1 }`, `{ inquiry: 1 }`.
- **`Message.js`:** `conversation`, `sender`, `receiver`, `message` (1–2000 chars), `messageType` (`text | system`), `status` (`sent | delivered | read`), `deliveredAt`, `readAt`.
  - Indexes: `{ conversation: 1, createdAt: -1 }`, `{ receiver: 1, status: 1 }`.

### Notification REST APIs (`/api/notifications`)

| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `GET` | `/api/notifications?page=&limit=&isRead=&category=` | Authenticated | Own notifications, paginated |
| `GET` | `/api/notifications/unread-count` | Authenticated | Own unread total |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Marks own notification read & emits real-time count |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Marks all own notifications read |
| `DELETE` | `/api/notifications/:id` | Authenticated | Deletes own notification |
| `DELETE` | `/api/notifications` | Authenticated | Clears all own notifications |
| `GET` | `/api/notifications/preferences` | Authenticated | Reads `User.notificationPreferences` |
| `PUT` | `/api/notifications/preferences` | Authenticated | Updates boolean toggles; muting never disables core workflows |

### Conversation & Chat REST APIs (`/api/conversations`)

| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `POST` | `/api/conversations` | Authenticated | Create/get by `propertyId` or `inquiryId`; blocks self-chat & duplicates |
| `GET` | `/api/conversations?filter=active\|unread\|archived&search=&page=&limit=` | Authenticated | Lists own conversations with unread counts & online status |
| `GET` | `/api/conversations/unread-count` | Authenticated | Total unread messages across active threads |
| `GET` | `/api/conversations/:id` | Participant only | Returns `403` for non-participants |
| `PATCH` | `/api/conversations/:id/archive` | Participant only | Toggle archive state for caller |
| `GET` | `/api/conversations/:id/messages?limit=&before=` | Participant only | Cursor-paginated oldest-to-newest message history |
| `POST` | `/api/conversations/:id/messages` | Participant only | Persists in MongoDB **before** emitting Socket.IO & notification |
| `PATCH` | `/api/conversations/:id/read` | Participant only | Marks incoming messages read & emits `message:read` |

### Socket.IO Events (JWT Handshake Auth Required)
- **Authentication:** `socket.handshake.auth.token` or `Authorization: Bearer <token>`; blocked/invalid/missing tokens rejected prior to connection.
- **Rooms:** private `user:<userId>` (joined automatically on connect) and participant-verified `conversation:<conversationId>`.
- **Server → Client:** `presence:snapshot`, `user:online`, `user:offline`, `notification:new`, `notification:count`, `notification:read`, `notification:read-all`, `message:new`, `message:delivered`, `message:read`, `conversation:updated`, `typing:start`, `typing:stop`.
- **Client → Server:** `chat:join` (ack), `chat:leave`, `typing:start`, `typing:stop`, `message:send` (ack, shared persistence-first service), `message:read` (ack).

---

## 10. Phase 11 – Property Visit Scheduling & Appointment Management

### Models & Indexes
- **`Appointment.js`:** `buyer`, `owner`, `property`, optional `inquiry`, optional `conversation`, `appointmentDate` (`YYYY-MM-DD`), `startTime`/`endTime` (`HH:mm`), `timezone` (IANA, default `Asia/Kolkata`), `startAtUtc`/`endAtUtc` (authoritative UTC instants), `slotKey` (`owner:date:startTime`), `status` (`pending | confirmed | rejected | cancelled | reschedule_requested | completed | no_show`), `visitType` (`in_person`), `buyerMessage`, `ownerNotes`, `cancellationReason`, `cancelledBy`, `cancelledAt`, `rejectionReason`, `pendingReschedule`, `rescheduleHistory`, `reminderSentAt`, `completedAt`.
  - **Concurrency-Safe Partial Unique Index:** `{ slotKey: 1 }` unique where `status: "confirmed"` (`unique_confirmed_owner_slot`).
  - Query indexes: `{ buyer: 1, startAtUtc: -1 }`, `{ buyer: 1, status: 1, startAtUtc: 1 }`, `{ owner: 1, appointmentDate: 1, status: 1 }`, `{ owner: 1, startAtUtc: -1 }`, `{ property: 1, appointmentDate: 1, status: 1 }`, `{ status: 1, startAtUtc: 1 }`.
- **`OwnerAvailability.js`:** unique `{ owner: 1, property: 1 }` (`property: null` default schedule shared across listings), `timezone`, `slotDurationMinutes` (`30 | 45 | 60`), `minAdvanceHours`, `maxAdvanceDays`, `dailyLimit`, `weeklySchedule` (7 days with non-overlapping `windows` & `breaks`), `blockedDates`.
- **`Notification.js` & `User.js`:** extended with `appointments` category, `relatedAppointment`, and `notificationPreferences.appointments` (default `true`).

### Availability REST APIs (`/api/availability`)

| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `GET` | `/api/availability/property/:propertyId/dates?days=14` | Public (approved only) | Bookable weekday summary without buyer PII |
| `GET` | `/api/availability/property/:propertyId/slots?date=YYYY-MM-DD` | Public (approved only) | Real-time available/booked slots respecting breaks, blocks, advance notice & daily limit |
| `GET` | `/api/availability/me` | Owner | Gets or initializes default weekly schedule |
| `PUT` | `/api/availability/me` | Owner | Validates timezone, overlaps, advance rules & daily limit |
| `POST` | `/api/availability/me/blocked-dates` | Owner | Adds full-day or partial blocked period |
| `DELETE` | `/api/availability/me/blocked-dates/:blockId` | Owner | Removes blocked date entry |

### Appointment REST APIs (`/api/appointments`)

| Method | Endpoint | Access | Notes |
|---|---|---|---|
| `POST` | `/api/appointments` | Buyer (rate-limited) | Server derives owner, validates slot & overlap, persists `pending`, notifies owner |
| `GET` | `/api/appointments/my` | Buyer | Own list, stats, filters, search, sort & pagination |
| `GET` | `/api/appointments/owner` | Owner | Own property visits, stats, filters, search & pagination |
| `GET` | `/api/appointments/admin` | Admin (read-only) | Platform-wide inspection with stats & filters |
| `GET` | `/api/appointments/:id` | Participant / Admin | Strict isolation (`403` otherwise) |
| `PATCH` | `/api/appointments/:id/confirm` | Owner | Atomic confirmation guarded by partial unique index (`409` on race) |
| `PATCH` | `/api/appointments/:id/reject` | Owner | Requires `rejectionReason` |
| `PATCH` | `/api/appointments/:id/cancel` | Buyer / Owner | Requires `cancellationReason`; immediately releases confirmed slot |
| `PATCH` | `/api/appointments/:id/reschedule` | Buyer / Owner | Appends `rescheduleHistory` & notifies counterpart |
| `PATCH` | `/api/appointments/:id/reschedule/respond` | Counterpart only | `accept` confirms new slot atomically; `reject` restores prior status |
| `PATCH` | `/api/appointments/:id/outcome` | Owner | Marks confirmed visit as `completed` or `no_show` |
