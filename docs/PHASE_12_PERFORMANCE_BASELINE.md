# PropNexa — Phase 12.1 Performance Baseline Report

**Captured:** 2026-12-27 (Local Dev Environment — Node `v24.14.1`, Vite `v8.4.6`, MongoDB Atlas)  
**Environment Note:** Measurements reflect local development servers (Backend port `5000`, Vite port `5173`) communicating with MongoDB Atlas remotely. They are local benchmarks, not production datacenter metrics.

---

## 1. Frontend Bundle Baseline (`npm --prefix Frontend run build`)

| Asset | Raw Size | Gzipped | Notes |
|---|---:|---:|---|
| `dist/assets/index-*.js` | **1,097.80 kB** | **304.33 kB** | Eagerly bundles all routes, Recharts, Socket.IO, Lucide, React Router |
| `dist/assets/index-*.css` | 59.67 kB | 10.67 kB | Tailwind v4 stylesheet |
| `AdminAnalyticsTab-*.js` | 48.82 kB | 13.40 kB | Already lazy-loaded |
| Other Admin tabs (7 files) | 4.81–11.33 kB | 1.62–3.09 kB | Already lazy-loaded |
| `dist/index.html` | 0.49 kB | 0.32 kB | Entry HTML |
| **Build time** | **2.65 s** | — | 3,013 modules transformed |

### Largest Frontend Source Files
1. `Frontend/src/pages/Properties.jsx` — 56,197 bytes
2. `Frontend/src/pages/PropertyDetails.jsx` — 47,832 bytes
3. `Frontend/src/pages/buyer/BuyerDashboard.jsx` — 45,450 bytes
4. `Frontend/src/pages/buyer/BuyerPreferences.jsx` — 40,242 bytes
5. `Frontend/src/pages/CompareProperties.jsx` — 33,780 bytes
6. `Frontend/src/components/appointments/AppointmentDetailsModal.jsx` — 23,185 bytes
7. `Frontend/src/components/buyer/AISearchBar.jsx` — 16,940 bytes
8. `Frontend/src/components/appointments/BookingModal.jsx` — 16,702 bytes

---

## 2. Backend API Baseline (5 sequential requests per endpoint)

| Endpoint | Status | Payload (bytes) | Avg (ms) | Max / p95 (ms) | Root Cause |
|---|---:|---:|---:|---:|---|
| `GET /api/health` | 200 | 89 | 11.2 | 42.3 | No DB query |
| `GET /api/properties` | 200 | 1,341 | **141.3** | 175.2 | Uncached MongoDB Atlas round-trip on every read |
| `GET /api/properties?city=Noida&listingType=sale` | 200 | 1,341 | **133.8** | 157.2 | Uncached MongoDB Atlas round-trip |
| `GET /api/properties/6b2eae8f424eba3f1297232e` | 200 | 1,247 | **140.6** | 156.7 | Uncached single-listing lookup |
| `GET /api/availability/property/:id/dates?days=14` | 200 | 1,155 | **168.5** | 288.4 | 2 sequential Atlas queries (Property + OwnerAvailability) |
| `GET /api/recommendations/trending` | 200 | 257 | **226.7** | 268.9 | Uncached aggregation pipeline over Atlas |

*Note:* `GET /api/estimations/:id` returned `404` because estimation routes live under `/api/properties/:id/estimate` / `/api/estimations/property/:id` — noted for accurate post-test benchmarking.

---

## 3. MongoDB Explain & Index Inventory

### Key Explain Result
`Property.find({ status: "approved", isRemoved: { $ne: true } }).sort({ createdAt: -1 }).limit(10).explain("executionStats")`
- **Winning stage:** `LIMIT -> FETCH -> IXSCAN`
- **Index used:** `status_1_createdAt_-1`
- **Execution time (DB):** `3 ms`
- **Docs / keys examined:** `1 / 1` (optimal selectivity)

### Existing Index Observations
- **Property:** 12 indexes including `location_2dsphere`, `status_1_createdAt_-1`, `listingType_1_status_1`, `propertyType_1_city_1`, `status_1_bedrooms_1_bathrooms_1`, `status_1_furnishing_1`. No missing index required for public listing sort.
- **Appointment:** Partial unique index `unique_confirmed_owner_slot` (`slotKey: 1`, `partialFilterExpression: { status: "confirmed" }`) + 6 compound query indexes — **MUST preserve untouched**.
- **Notification:** Contains single-field `user_1` alongside 3 compound indexes prefixed with `user` (`user_1_isRead_1_createdAt_-1`, `user_1_category_1_createdAt_-1`, `user_1_createdAt_-1`). Flagged as low-impact write overhead; retained safely without destructive index drop.
- **Conversation / Message / Inquiry:** All hot queries backed by compound indexes (`participants_1_lastMessageAt_-1`, `conversation_1_createdAt_-1`, `buyer_1_createdAt_-1`, `owner_1_createdAt_-1`).

---

## 4. Prioritized Bottlenecks Identified

| Priority | Area | Bottleneck | Planned Optimization |
|---|---|---|---|
| **P1 (High)** | Frontend Bundle | Single `1,097.80 kB` (`304.33 kB` gz) initial JS bundle; non-admin routes eagerly loaded | Route-level `React.lazy()` + `Suspense` + `vite.config.js` vendor `manualChunks` (`react`, `charts`, `icons`, `socket`) |
| **P1 (High)** | Backend Latency | Every public property & trending read incurs 134–227 ms Atlas RTT | Bounded in-memory TTL cache (`memoryCache.js`) with explicit invalidation on property write/approve/reject/remove |
| **P2 (Medium)** | Image Delivery | Raw full-size Cloudinary URLs served for cards/thumbnails/avatars | Safe `optimizeCloudinaryUrl()` helper (`f_auto,q_auto,c_fill,w_...`), `decoding="async"`, `fetchPriority="high"` for LCP hero image |
| **P2 (Medium)** | Payload Compression | Express responses sent uncompressed | Standard `compression` middleware (gzip/brotli, skips tiny/SSE streams) |
| **P2 (Medium)** | React Rendering | `PropertyCard` not memoized; re-renders across entire grid on favorite/compare toggles | `React.memo()` on `PropertyCard` + clean `useCallback` where helpful |
| **P3 (Low)** | Backend Observability | No response-time header for API latency tracking | Safe `Server-Timing` / `X-Response-Time` middleware (non-intrusive, no secrets logged) |
| **P3 (Low)** | Browser Caching | `index.html` / static assets lack explicit hints; no `preconnect` to Cloudinary | Add `preconnect` / `dns-prefetch` for Cloudinary in `Frontend/index.html` |
