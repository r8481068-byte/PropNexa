# PropNexa – Master Bug Fix Batch 2 Report (`BUG-04` to `BUG-20`)

**Date:** 2026-12-30  
**Project:** PropNexa – AI-Powered Real Estate Platform  
**Baseline Audit:** `propnexa_final_audit_report.md`  
**Previously Fixed & Preserved (Batch 1):** `BUG-01` (Multer disk streaming), `BUG-02` (`getAdminProperties` projection), `BUG-03` (Axios single-flight `401` refresh interceptor)  
**Live Browser Recording (Batch 2 QA):** [recording.mp4](file:///C:/Users/singh/.gemini/antigravity/brain/497d530b-f2bc-4d74-973a-cfcad3adea2e/recording.mp4)

---

## A. Executive Summary

| Metric | Count |
|---|---|
| Total Batch 2 bugs reviewed (`BUG-04` – `BUG-20`) | **17** |
| **FIXED** (complete code fix + verified) | **14** (`BUG-04`, `BUG-05`, `BUG-06`, `BUG-07`, `BUG-08`, `BUG-09`, `BUG-10`, `BUG-11`, `BUG-12`, `BUG-13`, `BUG-14`, `BUG-15`, `BUG-17`, `BUG-20`) |
| **PARTIALLY FIXED** (safe non-breaking portion completed; remaining item needs user assets / new API / refactor approval) | **2** (`BUG-18`, `BUG-19`) |
| **NOT FIXED** (deferred to avoid deleting tracked file / large unapproved refactor) | **1** (`BUG-16`) |
| **BLOCKED** (code fix implemented; live mutation test blocked under zero-DB-mutation rule) | Live mutation tests for `BUG-06`, `BUG-07`, `BUG-13` |
| **Database records modified** | **0** (ZERO) |
| **Batch 1 regressions** | **0** (`verify_batch1.mjs` passed 4/4 groups) |

*(Exact tally check: `14 FIXED + 2 PARTIALLY FIXED + 1 NOT FIXED = 17` bugs reviewed: `BUG-04` through `BUG-20`.)*

**Overall Result:** **READY FOR FINAL E2E TESTING** (safe controlled test-account E2E lifecycle pass required before deployment).

---

## B. Bug-by-Bug Resolution Table (`BUG-04` – `BUG-20`)

| Bug ID | Original Issue | Root Cause | Fix Implemented | Status | Verification |
|---|---|---|---|---|---|
| **BUG-04** | Homepage `occupancy` filter silently ignored | `Home.jsx` sent `?occupancy=boys\|girls\|family`, unsupported by `Property.js` schema, `Properties.jsx`, and `propertySearchService.js` | Removed unsupported `Occupancy` dropdown and `?occupancy=` param from `Home.jsx` and adjusted search bar grid to 4 columns (`All States`, `City/Locality`, `All Types`, `Search`). Zero schema changes. | **FIXED** | `verify_batch2.mjs` PASS + Live Chrome `/` screenshot confirmed 4-col bar |
| **BUG-05** | `ExplorePropertyCard` read wrong field paths (`facing`/`parking`) | Checked top-level `property.facing`/`property.parking` instead of `property.details.plotFacing`/`property.details.parking` | Updated `ExplorePropertyCard.jsx` to read `property.details?.plotFacing \|\| property.facing` and `property.details?.parking` (ignoring empty/`"none"`/`"no"`/`"false"`/`"0"`). | **FIXED** | `verify_batch2.mjs` PASS + Live Chrome `/properties` (note: Darbhanga `"1 Covered Parking"` sits in slot 5 beyond 4-tile display cap; shown as amenity chip) |
| **BUG-06** | Duplicate approval/rejection routes missing `AuditLog` | `propertyRoutes.js` `/admin/:id/approve\|reject` used legacy `propertyController.js` handlers skipping `AuditLog` and `verificationHistory` | Delegated both `/api/properties/admin/:id/approve` and `/reject` in `propertyRoutes.js` directly to `adminApproveProperty` and `adminRejectProperty` from `adminController.js`. | **FIXED** | `verify_batch2.mjs` PASS + unauth `HTTP 401` probe; live approve/reject mutation **BLOCKED** (no DB writes) |
| **BUG-07** | `changePassword` did not revoke existing refresh tokens | `userController.js` saved new password without deleting `RefreshToken` docs or clearing refresh cookie | After `comparePassword` + `user.save()`, added `await RefreshToken.deleteMany({ user: user._id })` and `res.clearCookie("refreshToken", getRefreshCookieOptions())`. | **FIXED** | `verify_batch2.mjs` verified strict ordering after `comparePassword` & `user.save()`; live mutation **BLOCKED** (no DB writes) |
| **BUG-08** | 5 temporary auth test routes mounted in production | `/protected-test`, `/buyer-test`, `/owner-test`, `/admin-test`, `/owner-dashboard-test` mounted unconditionally in `authRoutes.js` | Gated all 5 temporary test routes behind `if (process.env.NODE_ENV === "development")`. Real auth routes unchanged. | **FIXED** | Runtime router-stack test across `production`, unset, and `development` in `verify_batch2.mjs` PASS |
| **BUG-09** | Guest `POST /api/auth/refresh [401]` console error | `AuthContext.jsx` called `/auth/refresh` unconditionally on every mount even when logged out | Added non-sensitive `localStorage` session hint (`propnexa_has_session`), set on `login()`, cleared on `logout()`/`401`/`onAuthFailure()`, skipping `/refresh` for guests. | **FIXED** | Live Chrome fresh reload on `/`: **96 requests, 0 `/refresh` calls, 0 console errors/warnings** |
| **BUG-10** | Homepage Video Showcase showed black box before Play | `HomeVideoCarousel.jsx` had empty `poster` and no `#t=0.1` frame seek | Appended `#t=0.1` media fragment fallback to `<video src>` when `current.poster` is empty (preserving real video frame without inventing posters). | **FIXED** | Live Chrome `/` Slide 1 & Slide 2 show crisp real preview frames before Play; playback works |
| **BUG-11** | `/properties` sticky desktop Filter sidebar clipped mid-text | Sticky container had `overflow-y-auto` without visible scrollbar styling | Applied `lux-scroll` + `pb-6` to sticky sidebar and added vertical scrollbar styling (`scrollbar-width: thin`, `width: 6px`) to `.lux-scroll` in `index.css`. | **FIXED** | Live Chrome `/properties` at `1440px` shows crisp champagne vertical scrollbar |
| **BUG-12** | Hardcoded DNS servers & duplicate `dotenv.config()` | `server.js` unconditionally called `dns.setServers(["8.8.8.8", "1.1.1.1"])` and called `dotenv.config()` twice | Removed duplicate `dotenv` import/call; added `CUSTOM_DNS_SERVERS` env override for all environments and restricted the Google/Cloudflare fallback strictly to `NODE_ENV !== "production"` (because local Windows ISP blocks OS DNS SRV queries with `ECONNREFUSED`). | **FIXED** | `verify_batch2.mjs` PASS + verified OS SRV block + verified live Backend restarted cleanly (`GET /api/ready` → `database: "connected"`) |
| **BUG-13** | Missing `PUT /properties/:id` validation & `/change-password` rate limit | `PUT /:id` bypassed `express-validator`; `/change-password` used general 120/15m write limiter | Added `validatePropertyUpdate` + `checkValidation` on `PUT /api/properties/:id` and dedicated `changePasswordLimiter` (`10 req / 15 min`) on `PUT /api/users/change-password`. | **FIXED** | `verify_batch2.mjs` PASS + backend syntax check PASS |
| **BUG-14** | 24 Property queries omitted `isRemoved: { $ne: true }` | Queries filtered only `status: "approved"` / `status: "pending"` | Added `isRemoved: { $ne: true }` to all Property `status: "approved"` queries across 10 controllers/services plus `getPendingProperties`. | **FIXED** | `verify_batch2.mjs` verified zero Property approved/pending queries omit `isRemoved: { $ne: true }` |
| **BUG-15** | Literal backticks in `AdminSettingsTab.jsx` | Markdown backticks left inside JSX text for banner upload instructions | Removed backticks around `(JPG, PNG, WEBP, AVIF · max 5 MB)`. | **FIXED** | `verify_batch2.mjs` PASS + `vite build` PASS |
| **BUG-16** | Unused `OwnerDashboard.jsx` & 2,019-line `Properties.jsx` | Superseded route file retained; large page component | Intentionally **not deleted / not split** in this batch to preserve the pre-existing tracked file and avoid unapproved structural churn. | **NOT FIXED** | Deferred cleanly — zero functional impact; recommended for dedicated cleanup commit |
| **BUG-17** | Mini-carousel arrow overlap, uneven Home cards, mobile `View All`/`View all` wrap | Floating overlay arrows covered cards; missing `items-stretch`/`mt-auto`/`whitespace-nowrap`; `View All` hidden on mobile | Moved `<`/`>` arrows into `DiscoveryCarousels` header row; added `items-stretch` + `mt-auto` on `LatestPropertiesCarousel` & `FeaturedProjectsSection`; unhid mobile `View All`; added `shrink-0 whitespace-nowrap` to `PropertyDetails` `"View all"`. | **FIXED** | Live Chrome QA at `1440px` & `375px` — all 4 fixes visually confirmed PASS |
| **BUG-18** | Content/asset polish (`M3M`, `Boulder Hills`, dev copy, social URLs, watermarked videos) | Typo `"7 - 2800 Sq.ft."`, Hyderabad inside International, `"(no backend agent API)"`, generic social links, 21.46 MB watermarked showcase videos | Fixed `M3M Antalya Hills` → `"Up to 2,800 Sq.ft."`, removed `Boulder Hills India` from International list, softened `AgentServices.jsx` → `"Agent directory coming soon"`. Did **not** invent social handles or replace user's `.mp4` files. | **PARTIALLY FIXED** | Live Chrome confirmed text/list fixes PASS; official social URLs & watermark-free compressed videos await user assets |
| **BUG-19** | Owner 404 on direct `/properties/:id` pending preview & Admin 500-record cap | `PropertyDetails.jsx` only had Admin fallback on `404`; `AdminPropertiesTab.jsx` computes stats client-side up to 500 records | Added `getOwnerSingleProperty(id)` fallback for owning `owner` role when `GET /api/properties/:id` returns `404`. Kept Admin `500`-record cap documented (requires new server-side filter/aggregate endpoint). | **PARTIALLY FIXED** | `verify_batch2.mjs` PASS + `vite build` PASS; live Owner preview not run (no DB login); Admin server-side stats deferred |
| **BUG-20** | `SocketContext.jsx` silent `localhost:5000` fallback in prod | Hardcoded fallback if `VITE_API_URL` is omitted | In `import.meta.env.PROD`, logs a clear `console.warn` and falls back to `window.location.origin` instead of `localhost:5000`. Dev keeps `http://localhost:5000`. | **FIXED** | `verify_batch2.mjs` PASS + `vite build` PASS |

---

## C. Detailed Implementation Notes

### Key Backend Changes
- **[Backend/server.js](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Backend/server.js):** Removed duplicate `dotenv` import/call. Made DNS override configurable via `CUSTOM_DNS_SERVERS`. Kept `["8.8.8.8", "1.1.1.1"]` fallback strictly for `NODE_ENV !== "production"` after live testing proved this Windows ISP returns `ECONNREFUSED` on OS SRV lookups for MongoDB Atlas (`_mongodb._tcp.cluster0.hyijk87.mongodb.net`). Production strictly uses OS/container DNS unless explicitly overridden.
- **[Backend/src/routes/authRoutes.js](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Backend/src/routes/authRoutes.js):** Wrapped all 5 temporary debug routes inside `if (process.env.NODE_ENV === "development")`.
- **[Backend/src/routes/propertyRoutes.js](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Backend/src/routes/propertyRoutes.js):** Delegated `PATCH /admin/:id/approve` and `/reject` to `adminApproveProperty` / `adminRejectProperty` (unified `AuditLog` + `verificationHistory` + `isRemoved` guards, zero duplicate audit logs). Added `validatePropertyUpdate` + `checkValidation` to `PUT /:id`.
- **[Backend/src/controllers/userController.js](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Backend/src/controllers/userController.js) & [userRoutes.js](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Backend/src/routes/userRoutes.js):** Added `RefreshToken.deleteMany({ user: user._id })` + `res.clearCookie("refreshToken", ...)` strictly after `comparePassword` + `user.save()` succeeds. Added `changePasswordLimiter` (`10 req / 15 min`).
- **`BUG-14` (`isRemoved: { $ne: true }`):** Updated `activityController.js`, `comparisonController.js`, `estimationController.js`, `favoriteController.js`, `inquiryController.js`, `propertyController.js` (`getPendingProperties`), `recommendationController.js`, `activityService.js`, `estimationService.js`, `propertySearchService.js`, and `recommendationService.js`. (`appointmentService.js` and `availabilityService.js` already had the guard.)

### Key Frontend Changes
- **[Home.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/pages/Home.jsx):** Removed unsupported `occupancy` dropdown and query param; clean 4-column search bar.
- **[ExplorePropertyCard.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/components/properties/ExplorePropertyCard.jsx):** Reads `property.details?.plotFacing` and `property.details?.parking` with strict empty/negative guards.
- **[AuthContext.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/context/AuthContext.jsx):** Added `propnexa_has_session` localStorage hint to avoid firing expected guest `401` `/auth/refresh` requests while preserving authenticated refresh and transient-error behavior.
- **[HomeVideoCarousel.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/components/home/HomeVideoCarousel.jsx):** Uses `${current.src}#t=0.1` fallback when `current.poster` is empty.
- **[Properties.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/pages/Properties.jsx) & [index.css](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/index.css):** Added `lux-scroll` + vertical scrollbar styling (`width: 6px`, `scrollbar-width: thin`) and `pb-6` on sticky sidebar.
- **[DiscoveryCarousels.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/components/properties/DiscoveryCarousels.jsx), [LatestPropertiesCarousel.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/components/home/LatestPropertiesCarousel.jsx), [FeaturedProjectsSection.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/components/home/FeaturedProjectsSection.jsx), [PropertyDetails.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/pages/PropertyDetails.jsx):** Header-row carousel arrows (zero overlap), equalized card heights, mobile `View All`, `whitespace-nowrap` `"View all"`, and Owner `getOwnerSingleProperty` fallback on `404`.
- **[AdminSettingsTab.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/components/admin/AdminSettingsTab.jsx), [featuredProjects.js](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/data/featuredProjects.js), [InternationalPropertiesSection.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/components/home/InternationalPropertiesSection.jsx), [AgentServices.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/pages/AgentServices.jsx), [SocketContext.jsx](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/src/context/SocketContext.jsx):** Copy, data, and production fallback fixes.

---

## D. Regression Testing Results

| Check | Result | Evidence |
|---|---|---|
| `npm --prefix Frontend run lint` | **PASS** | `Found 14 warnings and 0 errors.` (**0 new warnings**) |
| `npm --prefix Frontend run build` | **PASS** | `✓ built in 2.29s` |
| Backend full syntax check (`node --check`) | **PASS** | `BACKEND_SYNTAX_FAILS=0` |
| `npm --prefix Backend run test:phase8` | **PASS** | `9/9 passed (0 failed)` |
| `npm --prefix Backend run test:recommendations` | **PASS** | `10/10 passed (0 failed)` |
| `npm --prefix Backend run test:ai` | **PASS** | `22/22 passed (0 failed)` |
| Batch 2 verification (`verify_batch2.mjs`) | **PASS** | `BATCH2_EXIT=0` (all BUG-04 through BUG-20 assertions passed) |
| Batch 1 regression (`verify_batch1.mjs`) | **PASS** | `BATCH1_REG_EXIT=0` (all 4 BUG-01/02/03 groups passed) |

---

## E. Security Verification
- Temporary auth test routes (`/protected-test`, `/buyer-test`, `/owner-test`, `/admin-test`, `/owner-dashboard-test`) verified **unmounted** when `NODE_ENV=production` or unset (`verify_batch2.mjs`).
- Property approval/rejection via `/api/properties/admin/:id/approve|reject` now goes through `adminController.js` (`AuditLog` + `verificationHistory` + `isRemoved` guards).
- `PUT /api/users/change-password` now enforces `10 req / 15 min` rate limiting and revokes all `RefreshToken` records only after verifying `currentPassword` and saving the new password.
- `PUT /api/properties/:id` now runs `validatePropertyUpdate` + `checkValidation`.
- All Property approved/pending queries consistently include `isRemoved: { $ne: true }`.
- Production DNS override is strictly opt-in via `CUSTOM_DNS_SERVERS`.
- Zero secrets printed or committed.

---

## F. Runtime Verification (Live Read-Only)
- **Backend live health & DB:** `GET /api/health` → `HTTP 200` (`Healthy`, `uptimeSeconds: 15`); `GET /api/ready` → `HTTP 200` (`Ready`, `database: "connected"`); `GET /api/properties` → `HTTP 200`; `GET /api/properties/admin/pending` (unauth) → `HTTP 401`.
- **Live Browser QA (`http://localhost:5173`, Guest, `1440px` & `375px`):**
  - Console errors: **`0`**, Console warnings: **`0`**, HTTP ≥ 400: **`0`** across `/`, `/agent-services`, `/properties`, and `/properties/6b33f8addffbdb8ce554ea4a`.
  - **BONUS verified live:** Property `6b33f8addffbdb8ce554ea4a` (`Luxury 3 BHK Apartment`, Darbhanga, Bihar) rendered **all 6 photos (`1 / 6`) AND the real Owner-uploaded Cloudinary MP4 video plays cleanly!**
- **Remains untested (requires mutating E2E session):** Authenticated Buyer/Owner/Admin UI workflows, live `changePassword` token revocation, live `approve`/`reject` AuditLog persistence, live `PUT /api/properties/:id` media update, and actual 15-minute access-token expiry in browser.

---

## G. Database Safety
- **Zero database records were created, updated, approved, rejected, or deleted.** All live verification was strictly read-only.

---

## H. Git Changes
- Baseline before Batch 2: `58` entries (`56` original pre-existing + `adminController.js` & `api.js` from Batch 1).
- Current `git status --short`: `70` entries (**12 additional files** touched by Batch 2, zero deleted files, zero unrelated edits).
- **Files modified in Batch 2:**
  - Backend (16 files): `Backend/server.js`, `Backend/src/routes/authRoutes.js`, `Backend/src/routes/propertyRoutes.js`, `Backend/src/routes/userRoutes.js`, `Backend/src/controllers/activityController.js`, `Backend/src/controllers/comparisonController.js`, `Backend/src/controllers/estimationController.js`, `Backend/src/controllers/favoriteController.js`, `Backend/src/controllers/inquiryController.js`, `Backend/src/controllers/propertyController.js`, `Backend/src/controllers/recommendationController.js`, `Backend/src/controllers/userController.js`, `Backend/src/services/activityService.js`, `Backend/src/services/estimationService.js`, `Backend/src/services/propertySearchService.js`, `Backend/src/services/recommendationService.js`
  - Frontend (15 files): `Frontend/src/index.css`, `Frontend/src/pages/Home.jsx`, `Frontend/src/pages/Properties.jsx`, `Frontend/src/pages/PropertyDetails.jsx`, `Frontend/src/pages/AgentServices.jsx`, `Frontend/src/context/AuthContext.jsx`, `Frontend/src/context/SocketContext.jsx`, `Frontend/src/components/properties/ExplorePropertyCard.jsx`, `Frontend/src/components/properties/DiscoveryCarousels.jsx`, `Frontend/src/components/home/HomeVideoCarousel.jsx`, `Frontend/src/components/home/LatestPropertiesCarousel.jsx`, `Frontend/src/components/home/FeaturedProjectsSection.jsx`, `Frontend/src/components/home/InternationalPropertiesSection.jsx`, `Frontend/src/components/admin/AdminSettingsTab.jsx`, `Frontend/src/data/featuredProjects.js`
- **New report file created:** `docs/propnexa_batch2_bugfix_report.md`
- **Deleted files:** `0`

---

## I. Remaining Issues (Minor / Follow-Up Only)
1. **Low — `PropertyVideosSection.jsx` preview frame:** Owner-uploaded Cloudinary video on `/properties/6b33f8addffbdb8ce554ea4a` plays cleanly, but shows a black rectangle before Play because it does not append `#t=0.1` like `HomeVideoCarousel.jsx`.
2. **Low — `ExplorePropertyCard.jsx` 4-tile cap:** When a property has Bedrooms + Bathrooms + Area + Furnishing **plus** `details.parking` (`"1 Covered Parking"`), the 4-tile display cap keeps Parking as an amenity chip instead of a 5th spec tile.
3. **Low — `BUG-16` code cleanup:** Unused `Frontend/src/pages/OwnerDashboard.jsx` remains in repo; `Properties.jsx` is 2,019 lines.
4. **Low — `BUG-18` user-supplied assets:** Replace generic social URLs in `Footer.jsx` with official PropNexa handles; optionally compress/replace watermarked showcase `.mp4` files (21.46 MB total).
5. **Low — `BUG-19` Admin scale:** `AdminPropertiesTab.jsx` caps client-side stats at `500` records until a server-side filter/aggregate endpoint is added.
6. **Low — DevTools informational notices:** 2 form fields on `/agent-services` missing `id`/`name`; 1 input on `/properties` missing `autocomplete`.
7. **Info — Future feature:** Add real `occupancy` field across `Property.js`, Owner form, and `propertySearchService.js` only if you want Boys/Girls/Family filtering.

---

## J. Deployment Recommendation

### **READY FOR FINAL E2E TESTING**

All 3 High-priority bugs (`BUG-01`–`BUG-03`), all 9 Medium-priority bugs (`BUG-04`–`BUG-12`), and the safe Low-priority hardening/UI/data fixes are implemented and verified with **0 console errors, 0 lint errors, clean build, 41/41 unit tests passing, and live DB + video playback confirmed**.

Before production deployment, execute a **controlled mutating E2E test pass** with dedicated test accounts (Owner 6-photo + 1-MP4 upload → Admin approve/reject + `AuditLog` check → Buyer video playback/inquiry/chat/Socket.IO/visit → `changePassword` refresh-token revocation check).
