# PropNexa – Phase 6.3: Property Fields & Filter Mapping

> Verified directly against:
> - `Backend/src/models/Property.js` (Mongoose schema)
> - `Backend/src/controllers/propertyController.js` (`GET /api/properties` Phase 5 allowlists)

---

## 1. Supported Active Filter & Sort Mapping

| # | Field | Example Natural-Language Expressions | Backend Query Param | Data Type | Allowed Values / Bounds | Conversion & Matching Rules |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **City** | `"in Noida"`, `"at Gurugram"`, `"Mumbai flats"` | `city` | `string` | Non-empty, max `100` chars | Case-insensitive partial regex match (`escapeRegex`). Never invent if absent. |
| 2 | **State** | `"in Uttar Pradesh"`, `"Karnataka homes"`, `"Maharashtra"` | `state` | `string` | Non-empty, max `100` chars | Case-insensitive partial regex match. Do not guess state unless explicitly stated. |
| 3 | **Locality** | `"Sector 62"`, `"Green Park"`, `"Golf Course Road"`, `"Indiranagar"` | `locality` | `string` | Non-empty, max `100` chars | Case-insensitive partial match against MongoDB `address` field. |
| 4 | **Property Type** | `"flat"` / `"apt"` → `apartment`; `"villa"` / `"bungalow"` → `villa`; `"house"` / `"independent house"` → `house`; `"plot"` / `"land"` → `plot`; `"office"` → `office`; `"commercial"` / `"shop"` → `commercial`; `"studio"` → `studio` | `propertyType` | `string` | `apartment`, `house`, `villa`, `plot`, `commercial`, `office`, `studio` | Exact lowercase enum allowlist. Reject anything else (`400`). |
| 5 | **Listing Type** | `"buy"`, `"for sale"`, `"purchase"`, `"resale"` → `sale`; `"rent"`, `"rental"`, `"on lease"`, `"to let"`, `"per month"` → `rent` | `listingType` | `string` | `sale`, `rent` | Exact lowercase enum allowlist. Never confuse sale vs monthly rent. |
| 6 | **Bedrooms** | `"2 BHK"`, `"3 bedroom"`, `"4BR"`, `"1 room studio"` | `bedrooms` | `integer` | `0`–`50` | Backend filters `$gte: bedrooms` (`2 BHK` matches `2+` bedrooms). |
| 7 | **Bathrooms** | `"2 bath"`, `"3 bathrooms"`, `"at least 2 washrooms"` | `bathrooms` | `integer` | `0`–`50` | Backend filters `$gte: bathrooms`. |
| 8 | **Minimum Price** | `"above 50 lakhs"`, `"at least 1 crore"`, `"starting from 20k/mo"` | `minPrice` | `number` | Finite `>= 0`, `<= maxPrice` | INR conversion: thousand × `1,000`, lakh × `100,000`, crore × `10,000,000`. |
| 9 | **Maximum Price** | `"under 80 lakhs"`, `"below 25000 per month"`, `"up to 1.5 cr"`, `"budget 60L"` | `maxPrice` | `number` | Finite `>= 0`, `>= minPrice` | INR conversion as above. Omit if unit is ambiguous (e.g., `"under 50"`). |
| 10 | **Minimum Area** | `"over 1200 sqft"`, `"at least 150 sqm"`, `"bigger than 200 sqyd"` | `minArea` | `number` | Finite `>= 0`, `<= maxArea` | Convert to `sqft`: `1 sqm = 10.7639 sqft`, `1 sqyd = 9 sqft` (round to integer). |
| 11 | **Maximum Area** | `"under 2000 sqft"`, `"up to 1800 sq ft"`, `"max 120 gaz"` | `maxArea` | `number` | Finite `>= 0`, `>= minArea` | Convert to `sqft` as above. |
| 12 | **Furnishing** | `"furnished"` / `"fully furnished"` → `furnished`; `"semi-furnished"` / `"semi furnished"` → `semi-furnished`; `"unfurnished"` / `"bare"` → `unfurnished` | `furnishing` | `string` | `furnished`, `semi-furnished`, `unfurnished` | Exact lowercase enum allowlist. |
| 13 | **Amenities** | `"with parking"`, `"gym and swimming pool"`, `"lift"`, `"24x7 security"`, `"garden"`, `"power backup"`, `"wifi"`, `"clubhouse"` | `amenities` | `string[]` | Max `15` items, each `<= 50` chars | Serialized as comma-separated (`Parking,Gym`) or repeated query params. Backend performs case-insensitive `$all` match. Common UI list: `Parking`, `Lift`, `Security`, `Gym`, `Swimming Pool`, `Garden`, `Power Backup`, `Wi-Fi`, `Clubhouse`. |
| 14 | **Sorting** | `"cheapest"` / `"lowest price"` → `price-low`; `"highest price"` / `"most expensive"` → `price-high`; `"newest"` / `"latest"` → `newest`; `"oldest"` → `oldest`; `"biggest"` / `"largest area"` → `area-high`; `"smallest area"` → `area-low`; `"most relevant"` → `relevant` | `sort` | `string` | `newest`, `oldest`, `price-low`, `price-high`, `area-low`, `area-high`, `nearest` *(geo only)*, `relevant` *(keyword only)* | Allowlisted mapping only; never pass arbitrary sort objects. |

---

## 2. Auxiliary Phase 5 Parameters (Not Emitted by AI Parser)

| Parameter | Backend Status | Why Excluded From AI Filter Output |
| :--- | :--- | :--- |
| `search` | Supported (`string`, max `100` chars, multi-token) | Only emit when extra descriptive keywords remain (e.g., `"metro"`, `"park view"`, `"201310"`). |
| `lat`, `lng`, `radius` | Supported (`$geoNear`, `[lng, lat]`, `0.1–500` km) | AI must **never** fabricate coordinates; populated strictly by browser Geolocation or manual user input. |
| `page`, `limit` | Supported (`page >= 1`, `limit 1–50`) | Controlled by frontend pagination UI, not natural-language intent. |

---

## 3. Unsupported Fields (Do NOT Emit as Active Filters)

These fields either exist on the MongoDB `Property` schema without a Phase 5 query filter, or do not exist in PropNexa at all:

| Field | Status in PropNexa | Correct Handling |
| :--- | :--- | :--- |
| `balconies` | In schema (`Number`), **no** query filter | Do not emit as filter. |
| `areaUnit` | In schema (`sqft`/`sqm`/`sqyd`), **no** query filter | Convert area value to `sqft` instead of emitting `areaUnit`. |
| `pincode` | In schema (`String`), **no** dedicated filter | Place pincode string inside `search` if explicitly mentioned. |
| `country` | In schema (`String`, default `"India"`), **no** filter | Do not emit. |
| `status` | Locked to `"approved"` server-side | **Never** emit (security boundary). |
| `facing`, `floor`, `age`, `builder`, `reraId`, `petFriendly`, `readyToMove`, `pricePerSqft` | **Not** in schema | Do not invent or emit as filters. |
