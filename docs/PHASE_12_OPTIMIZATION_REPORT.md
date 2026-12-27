# PropNexa — Phase 12 Optimization Report

**Date:** 2026-12-27  
**Environment:** Local development (Node `v24.14.1`, Vite `v8.4.6`, MongoDB Atlas)

---

## 1. Frontend Bundle & Code Splitting (Module 12.2)

- Converted 15 heavy feature routes in `Frontend/src/App.jsx` to `React.lazy()` wrapped in a single `<Suspense>` skeleton fallback (`PageLoader`).
- Added explicit vendor chunk splitting in `Frontend/vite.config.js` (`rolldownOptions.output.manualChunks`):
  - `vendor-charts` (`recharts` + `d3-*`) — deferred until chart routes open
  - `vendor-react` (`react`, `react-dom`, `react-router-dom`) — independently cacheable
  - `vendor-socket` (`socket.io-client`, `engine.io-client`) — independently cacheable
  - `vendor-icons` (`lucide-react`) — independently cacheable
- Configured `build.target: "es2020"`, `sourcemap: false`, `chunkSizeWarningLimit: 600`.

### Measured Build Comparison

| Metric | Baseline | Optimized | Change |
|---|---:|---:|---:|
| Main entry JS (`index-*.js`) | **1,097.80 kB** (304.33 kB gz) | **48.15 kB** (12.97 kB gz) | **-95.6%** raw / **-95.7%** gz |
| Build time | 2.65 s | **1.29 s** | **-51.3%** |
| Vite chunk-size warnings | 1 (`> 500 kB`) | **0** | Eliminated |
| Recharts payload (`vendor-charts`) | Inside main entry | **470.72 kB** (131.39 kB gz) | Deferred |

---

## 2. Image & Media Optimization (Module 12.3)

- Added `Frontend/src/utils/imageOptimizer.js`: safely injects Cloudinary `f_auto,q_auto,w_<width>,c_<crop>` transforms for `res.cloudinary.com/.../image/upload/` URLs while leaving non-Cloudinary or pre-transformed URLs untouched.
  - Cards: `w_640,c_fill` (`getCardImageUrl`)
  - Gallery hero: `w_1280,c_limit` (`getGalleryImageUrl`)
  - Thumbnails: `w_240,c_fill` (`getThumbnailUrl`)
  - Avatars: `w_128,c_fill` (`getAvatarUrl`)
- Added `<link rel="preconnect" href="https://res.cloudinary.com" crossorigin />` and `dns-prefetch` in `Frontend/index.html`.
- `PropertyCard.jsx`: explicit `width="640" height="400"`, `loading="lazy"`, `decoding="async"`.
- `PropertyDetails.jsx`: main LCP hero image uses `fetchPriority="high"` and `decoding="async"` (intentionally NOT lazy-loaded); gallery thumbnails use `getThumbnailUrl` (`w_240,c_fill`) + `loading="lazy"` + `decoding="async"`; owner avatar uses `getAvatarUrl` + `loading="lazy"`.

### Real Measured Image Payload Savings (Chrome QA)
| Surface | Original | Optimized (`f_auto,q_auto`) | Reduction |
|---|---:|---:|---:|
| Property Card (`w_640,c_fill`) | 1.47 MB (`3000×4500`) | **79 KB** (`640×960`, `image/jxl`) | **-94.6%** |
| Details Hero (`w_1280,c_limit`) | 1.47 MB (`3000×4500`) | **263 KB** | **-82.1%** |

---

## 3. React Rendering Optimization (Module 12.7)

- Wrapped `PropertyCard` in `React.memo()` to avoid unnecessary re-renders across property grids during favorite/compare toggles.
- Existing debounced search inputs (`280–350 ms`) and paginated lists preserved cleanly; no unnecessary virtualization added for small paginated pages (`9–12` items/page).

---

## 4. Backend API & Database Optimization (Modules 12.4 & 12.5)

- Installed standard Express `compression` middleware (`threshold: 1024`) — verified `Content-Encoding: gzip` on property listing, filtered search, property details, and availability JSON responses.
- Added lightweight `X-Response-Time` header middleware in `Backend/server.js` using `process.hrtime.bigint()`.
- Added explicit `-rejectionReason` projection and `isRemoved: { $ne: true }` boundary check on `getSingleProperty`.
- **Indexes:** Verified `Property` listing sort already uses `IXSCAN` on `status_1_createdAt_-1` (`3 ms`, `1/1` doc/key examined). Preserved Phase 11 partial unique index `unique_confirmed_owner_slot` untouched. Documented redundant single-field `user_1` index on `Notification` without performing a destructive drop.

---

## 5. Smart Caching Strategy & Redis Evaluation (Module 12.6)

- **Cached (public, non-personalized only):**
  - `GET /api/properties` (`30s` TTL, canonical sorted query key)
  - `GET /api/properties/:id` (`30s` TTL, approved non-removed listings only)
  - `GET /api/recommendations/trending` (`60s` TTL, canonical filter key)
- **Never cached:** Auth responses, `/api/users/*`, `/api/recommendations/for-you`, `/api/favorites`, `/api/inquiries`, `/api/conversations`, `/api/notifications`, `/api/appointments`, `/api/availability` (live slot accuracy), and `/api/admin/*`.
- **Invalidation:** `invalidatePublicPropertyCaches(propertyId)` runs on create, update, delete, legacy approve/reject, and admin approve/reject/remove. A `generation` counter prevents stale in-flight queries from repopulating the cache after a write.
- **Singleflight coalescing:** Concurrent cold misses collapse into 1 Atlas query via `inflight` promise map (`X-Cache: COALESCED`), eliminating thundering-herd spikes.
- **Redis Decision:** **Not installed / not required** for the current single-instance local deployment. A bounded in-process `MemoryTTLCache` (`maxEntries: 300`, LRU eviction) delivers `73.7x` faster repeat reads (`125.4 ms -> 1.7 ms` server time) with zero external infrastructure overhead. If PropNexa later scales horizontally across multiple Node instances, replace `publicCache` with Redis behind the same `getOrLoad` / `invalidatePrefix` interface.

---

## 6. Socket.IO, Gemini AI & Reminder Scheduler Review (Module 12.8)

- **Socket.IO (`socketService.js`):** Single-instance guard (`if (ioInstance) return ioInstance;`), JWT handshake auth, blocked-user rejection, private `user:<userId>` rooms, participant-checked `chat:join`, `maxHttpBufferSize: 1e6`, multi-device `onlineUsers` tracking, and clean disconnect typing-stop cleanup.
- **Gemini AI (`geminiService.js`):** Timeout + bounded transient retry (`maxAttempts: 2`), sanitized error codes, reusable prompt components, no shared caching across user queries.
- **Reminder Scheduler (`reminderService.js`):** Single-instance guard (`if (intervalHandle) return intervalHandle;`), `.unref()` for clean shutdown, atomic `reminderSentAt: null` claim preventing duplicates, respects `notificationPreferences.appointments`. Documented limitation: single-instance in-process timer requires a dedicated cron worker in multi-instance production.
