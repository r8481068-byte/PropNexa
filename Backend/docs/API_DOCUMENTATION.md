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
