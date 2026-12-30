# PropNexa – Master Production Readiness Audit Report

**Date:** 2026-12-30  
**Project:** PropNexa – AI-Powered Real Estate Platform  
**Mode:** Strictly Audit & Testing Only (0 source edits, 0 `.env` edits, 0 Atlas writes, 0 Cloudinary uploads, 0 installs, 0 deployments)  
**Baseline Reports Read:**
- `docs/propnexa_final_e2e_testing_report.md`
- `docs/propnexa_authenticated_e2e_execution_report.md` (`54 PASS / 0 FAIL / 4 BLOCKED / 1 PARTIAL`)
- `docs/propnexa_batch2_bugfix_report.md`
- `docs/propnexa_final_audit_report.md`
- `docs/propnexa_e2e_test_environment_readiness.md`

---

## Section A — Executive Summary

### **Final Decision: `NOT READY FOR DEPLOYMENT`** *(fix 2 High + 3 Medium config items before deploy)*

The application's **functional core, performance, and API security are genuinely strong**:
- **API Performance (isolated local, 50 seeded properties):** `283/283` HTTP `2xx`, **`avg 8.1ms`**, **`0` slow requests >500ms**, **`686.7 RPS` at 25 VU (`0%` errors)**, **`97.4%` cache hit rate**, **`100%` `IXSCAN`** across all 6 explained queries.
- **Security Audit:** **`14/14` live security tests PASS** (refresh replay protection, IDOR `403`, mass assignment blocked, NoSQL/prototype pollution `400`, query bracket injection `400`, `100kb` payload `413`, Helmet headers, CORS denied evil origin, login `429` rate limit), **`11/11` file-upload security tests PASS**, **`0` high/critical prod `npm audit` vulnerabilities** (both Frontend & Backend).
- **Regression:** **`8/8` PASS** (`oxlint` 0 errors / 14 warnings, `vite build` 2.16s, Backend syntax 0 failures, `41/41` unit tests, Batch 1 & Batch 2 scripts).

**Why `NOT READY FOR DEPLOYMENT` right now:**
1. **`PR-01` (High — Will Break Prod Media & Fonts):** `Frontend/vercel.json` CSP **blocks** Cloudinary `.mp4` videos (`media-src` missing), external Featured/International images (`dynamic.realestateindia.com`, `lagare.com`, `images.unsplash.com`), local `blob:` upload previews, and Google Fonts (`fonts.googleapis.com` / `fonts.gstatic.com`).
2. **`PR-02` (High — Will Break Prod Rate Limiting):** `Backend/server.js` lacks `app.set("trust proxy", 1)` — behind Render/reverse proxies, all users share the proxy IP and trigger global `429` lockouts together.
3. **Medium Config Gaps:** Missing `unhandledRejection`/`uncaughtException` handlers (`PR-03`), missing explicit Mongoose pool/timeout options (`PR-04`), missing `Cache-Control: no-store` on sensitive profile/auth responses (`PR-05`).
4. **Remaining Unverified Gaps:** `O-07`/`O-08`/`O-09`/`A-21` (separate test Cloudinary creds unavailable), `A-22` (authenticated Admin sidebar click), and Mozilla Firefox (`NOT_FOUND`).

---

## Section B — Performance

### Testing Environment (Step 1.1)
| Metric | Value |
|---|---|
| CPU | 13th Gen Intel(R) Core(TM) i5-13420H (`12` cores) |
| RAM | `16.80 GB` total (`2.51 GB` free during audit) |
| Free Disk (`C:`) | `242.81 GB` free / `232.75 GB` used |
| Node.js | `v24.14.1` (`win32`) |
| MongoDB (isolated local) | `v8.3.8` at `127.0.0.1:27017/propnexa_audit_perf` |
| Isolated Backend | `http://localhost:5001` (temporary, stopped & DB dropped afterward) |
| Atlas `propnexa` | **Untouched** (`5` buyers, `1` owner, `1` admin, `2` approved properties) |

### API Response-Time Benchmarks (Step 1.2 — 50 seeded properties, isolated local)
| Endpoint | N | Min | Avg | Median | p90 | p95 | p99 | Max | RPS | Error % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `GET /api/health` | 20 | 1.14ms | 1.82ms | 1.59ms | 2.33ms | 2.68ms | 3.88ms | 3.88ms | 543.8 | 0% |
| `GET /api/ready` | 20 | 0.95ms | 1.48ms | 1.46ms | 1.92ms | 1.95ms | 2.09ms | 2.09ms | 673.2 | 0% |
| `GET /api/properties (page 1)` | 15 | 1.99ms | 3.83ms | 2.69ms | 3.06ms | 21.22ms | 21.22ms | 21.22ms | 260.6 | 0% |
| `GET /api/properties (filtered)` | 15 | 1.74ms | 2.84ms | 2.45ms | 2.77ms | 10.86ms | 10.86ms | 10.86ms | 351.8 | 0% |
| `GET /api/properties (page 3)` | 15 | 1.89ms | 3.77ms | 2.26ms | 8.54ms | 12.49ms | 12.49ms | 12.49ms | 264.8 | 0% |
| `GET /api/properties/:id` | 15 | 1.52ms | 2.64ms | 2.04ms | 4.75ms | 7.67ms | 7.67ms | 7.67ms | 378.6 | 0% |
| `POST /api/comparisons/preview` | 10 | 5.02ms | 7.74ms | 5.93ms | 6.60ms | 25.14ms | 25.14ms | 25.14ms | 129.1 | 0% |
| `GET /api/recommendations/trending` | 10 | 1.20ms | 4.43ms | 1.75ms | 2.84ms | 27.33ms | 27.33ms | 27.33ms | 225.3 | 0% |
| `GET /api/users/profile (auth)` | 15 | 3.74ms | 4.78ms | 4.53ms | 6.12ms | 7.77ms | 7.77ms | 7.77ms | 209.1 | 0% |
| `GET /api/admin/dashboard/overview (auth)` | 10 | 7.85ms | 8.92ms | 8.48ms | 9.56ms | 11.21ms | 11.21ms | 11.21ms | 112.0 | 0% |
| `GET /api/admin/properties (auth, 50)` | 10 | 8.59ms | 10.56ms | 10.08ms | 12.70ms | 12.76ms | 12.76ms | 12.76ms | 94.7 | 0% |

*(Every request returned HTTP `200`. Latency against remote MongoDB Atlas will be higher due to WAN RTT.)*

### Concurrent User Load Test (Step 1.3 — `GET /api/properties?page=1&limit=9&sort=newest`)
| Level | Virtual Users | Total Reqs | Duration | RPS | Avg | Median | p90 | p95 | p99 | Max | Error % |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Level 1 | 1 | 3 | 0.011s | 278.7 | 3.54ms | 3.17ms | 4.91ms | 4.91ms | 4.91ms | 4.91ms | **0%** |
| Level 2 | 5 | 15 | 0.023s | 639.6 | 7.11ms | 6.29ms | 11.29ms | 12.31ms | 12.31ms | 12.31ms | **0%** |
| Level 3 | 10 | 30 | 0.046s | 648.9 | 13.96ms | 11.25ms | 24.20ms | 24.31ms | 25.38ms | 25.38ms | **0%** |
| Level 4 | 25 | 75 | 0.109s | 686.7 | 34.02ms | 26.61ms | 68.71ms | 69.23ms | 69.40ms | 69.40ms | **0%** |

### Frontend Bundle & Asset Audit (Step 1.4)
- **Total JS (`dist/assets/*.js`):** `1,484.2 KB` raw (route-split across lazy chunks)
  - Initial core: `vendor-react` (`239.7 KB` / `78.41 KB` gzip) + `index` (`117.9 KB` / `30.63 KB` gzip)
  - Largest lazy chunk: `vendor-charts` (`473.9 KB` / `134.39 KB` gzip — loaded only on dashboard/analytics routes)
  - Feature chunks: `api` (`62.3 KB`), `Properties` (`59.0 KB`), `PropertyDetails` (`48.1 KB`), `OwnerPropertyForm` (`43.9 KB`), `vendor-socket` (`40.5 KB`), `vendor-icons` (`34.4 KB`)
- **Total CSS (`dist/assets/*.css`):** `107.9 KB` (`19.15 KB` gzip)
- **Local Images (`dist/assets/*.webp|jpg`):** `4,718.9 KB` (`4.72 MB`; `luxury-hero.jpg` = `680.65 KB`)
- **Public Videos (`Frontend/public/videos/*.mp4`):** **`21.46 MB`** across 3 videos (**Low/Medium bandwidth finding** — consider CDN/compression)
- **Core Web Vitals (LCP / CLS / INP / FCP / TBT):** **`NOT TESTED`** — Lighthouse CLI is not installed and Chrome MCP `evaluate_script` is denied by user config (no estimates fabricated).

### MongoDB Query Execution Plans (Step 1.5 — `explain("executionStats")`)
| Query | Scan Type | `nReturned` | `totalKeysExamined` | `totalDocsExamined` | Exec ms |
|---|---|---:|---:|---:|---:|
| Public list (`approved`, newest) | **IXSCAN** | 10 | 10 | 10 | 1ms |
| Filter `city` + `propertyType` | **IXSCAN** | 9 | 10 | 10 | 0ms |
| Filter `listingType` + `status` | **IXSCAN** | 10 | 10 | 10 | 0ms |
| Owner scoped list (`owner`, `isRemoved`, sort `createdAt`) | **IXSCAN** | 10 | 50 | 50 | 1ms |
| Admin pending queue (`status=pending`) | **IXSCAN** | 5 | 5 | 5 | 0ms |
| Regex case-insensitive city (`/noida/i`) | **IXSCAN** | 9 | 45 | 45 | 1ms |

*Observation:* Zero `COLLSCAN`s. At larger scale (>10k properties), unanchored `/regex/i` city search and Owner sort without `isRemoved` in index will examine more docs than returned (informational/Low).

### Backend Resource Snapshot (Step 1.6 — `/api/admin/metrics`)
- Total requests: `283` (`283 × 2xx`, `0 × 3xx/4xx/5xx`, `0` slow >500ms, `avg 8.1ms`, `max 404.5ms` cold start)
- Cache (`MemoryTTLCache`): `188 hits / 5 misses` (`97.4%` hit rate), `5 / 300` entries, `0` inflight
- Memory: **`RSS 118.8 MB`**, **`heapUsed 44.6 MB`**, **`heapTotal 60.3 MB`** (healthy, zero leak signal)

---

## Section C — Security

### Live Security Test Results (`14/14 PASS`)
| ID | Category | Test | Status | Evidence |
|---|---|---|---|---|
| SEC-01 | Auth | Refresh token rotation blocks replay | **PASS** | Rotated `200`, replayed consumed cookie rejected `401` |
| SEC-02 | Auth | Malformed & missing JWT rejected cleanly | **PASS** | Both `401`, no stack trace / secret leaked |
| SEC-03 | Auth | Refresh cookie flags | **PASS** | `HttpOnly`, `SameSite`, `Path=/api/auth` verified (`Secure=true` & `SameSite=none` in prod) |
| SEC-04 | Mass Assign | `POST /properties` ignores spoofed `status` & `owner` | **PASS** | Forced `status="pending"` & `owner=req.user._id` |
| SEC-05 | Mass Assign | `PUT /users/profile` ignores `role`, `isVerified`, `isBlocked` | **PASS** | Remained `buyer`, `isBlocked=false` |
| SEC-06 | IDOR | Owner B cannot GET/PUT/DELETE Owner A's property | **PASS** | All returned `403` |
| SEC-07 | IDOR | Buyer B cannot GET/DELETE Buyer A's saved comparison | **PASS** | Both returned `403` |
| SEC-08 | IDOR | Buyer B cannot GET Buyer A's conversation/messages | **PASS** | Both returned `403` |
| SEC-09 | Injection | `$ne` & `__proto__` JSON keys rejected | **PASS** | Both returned `400` |
| SEC-10 | Injection | Query param bracket injection (`price[$gt]=0`) | **PASS** | Returned `400` (Express 5 `simple` parser) |
| SEC-11 | Payload | Oversized JSON body (`>100kb`) | **PASS** | Returned `413` |
| SEC-12 | Headers | Helmet headers & evil CORS origin | **PASS** | `nosniff`, `SAMEORIGIN`, `Referrer-Policy` present; `https://evil.example.com` denied |
| SEC-13 | Headers | `Cache-Control` on `/api/users/profile` | **INFO / MED** | **`<NOT_SET>`** — recommend `Cache-Control: no-store` on sensitive endpoints (`PR-05`) |
| SEC-14 | Rate Limit | `POST /api/auth/login` brute-force limiter (`30/15m`) | **PASS** | Triggered `HTTP 429` cleanly |

### File Upload Security (`11/11 PASS`, isolated HTTP, 0 Cloudinary calls)
- Valid PNG + MP4 streamed to disk (`hasPath: true`, `hasBuffer: false`), magic-byte verified, cleaned up (`0` files left).
- Rejected `400` with `0` leaked temp files: `.txt`, spoofed `.jpg`, `0`-byte empty PNG, spoofed MP4 signature, unsupported `.avi`, `3` videos (`>2`), `21` images (`>20`), simulated `400` validation failure, and mid-request client disconnect.
- `profilePhotoUpload` & default `upload` remain intact (`memoryStorage`).

### Dependency Audit (`npm audit --omit=dev --audit-level=high`)
- **Backend:** **`0 vulnerabilities`** (`EXIT=0`)
- **Frontend:** **`0 vulnerabilities`** (`EXIT=0`)

---

## Section D — Cross-Browser Testing

| Browser | Installed | Version / Path | Status | Evidence |
|---|---|---|---|---|
| **Google Chrome** | **YES** | `%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe` | **PASS (public/guest)** | Verified live across `/`, `/about`, `/agent-services`, `/gallery`, `/properties`, `/properties/6b33f8addffbdb8ce554ea4a`, `/compare`, `/login`, `/register`, `/404` at **`1440`, `1280`, `768`, `375px`** (`0` console errors, `0` warnings, `0` HTTP ≥ 400) |
| **Microsoft Edge** | **YES** | `159.0.4402.78` (`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`) | **PASS (headless smoke)** | Headless DOM checks `7/7` PASS (`/`: PropNexa, Video Showcase, Footer; `/properties`: Explore, Filters; `/login`: Welcome Back, Login); screenshots saved: `edge_home_1440.png` (`893 KB`), `edge_home_375.png` (`142 KB`) |
| **Mozilla Firefox** | **NO** | Not installed | **BLOCKED** | Not installed locally; not downloaded/installed without approval |

*(Authenticated dashboards for Buyer/Owner/Admin were verified via API in prior E2E run — `54 PASS`, not re-run in Edge headless without passing credentials.)*

---

## Section E — Production Configuration Audit

### 1. Environment Variables (Names/Presence Only — Zero Secrets Displayed)
- **Frontend `VITE_*` exposed vars (safe — zero secrets):** `VITE_API_URL` only (plus Vite built-ins `DEV`, `PROD`).
- **Backend `process.env` vars (15 total):** `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CLIENT_URL`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_CLOUD_NAME`, `CUSTOM_DNS_SERVERS` (optional), `GEMINI_API_KEY`, `GEMINI_MODEL`, `JWT_ACCESS_EXPIRES_IN`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_EXPIRES_DAYS`, `MONGODB_URI`, `NODE_ENV`, `PORT`.
- **Config drift spotted (`PR-06`):** `Backend/.env.example` lists `GEMINI_MODEL=gemini-3.8-flash` whereas `Backend/.env` and `render.yaml` use `gemini-3.5-flash-lite`.

### 2. MongoDB, DNS, CORS, Cloudinary, Logging & Deployment Files
- **MongoDB (`Backend/src/config/db.js`):** Connects cleanly; **missing** explicit `maxPoolSize`, `serverSelectionTimeoutMS`, `socketTimeoutMS` (`PR-04`).
- **DNS (`Backend/server.js`):** Respects `BUG-12` — production uses OS/cloud DNS (or optional `CUSTOM_DNS_SERVERS`); Google/Cloudflare fallback runs only when `NODE_ENV !== "production"`.
- **CORS (`Backend/server.js` & `socketService.js`):** Strict allowlist from `CLIENT_URL` (`credentials: true`); rejects evil origins.
- **Reverse Proxy (`Backend/server.js`):** **MISSING `app.set("trust proxy", 1)`** (`PR-02` — critical behind Render/Nginx/Cloudflare for per-IP rate limiting!).
- **Process Error Handlers (`Backend/server.js`):** **MISSING `unhandledRejection` & `uncaughtException` handlers** (`PR-03`).
- **Cloudinary:** Hardcoded upload folders (`propnexa/properties`, `propnexa/properties/videos`, `propnexa/profiles`); zero prod credentials touched during audit.
- **Deployment Blueprints:**
  - `render.yaml`: Healthy (`buildCommand: npm ci`, `startCommand: npm start`, `healthCheckPath: /api/ready`, `NODE_ENV=production`, `GEMINI_MODEL=gemini-3.5-flash-lite`).
  - `Frontend/vercel.json`: SPA rewrite + immutable asset cache **PASS**; **CSP header (`PR-01`) is TOO RESTRICTIVE** and will break videos, external project images, `blob:` previews, and Google Fonts in production!
  - `.github/workflows/ci.yml`: Clean CI workflow (Node 24, `npm ci`, lint, build, syntax, 3 unit suites, `npm audit --omit=dev --audit-level=high`).
  - Root `package.json`: Stale leftover file (`"name": "backend"`, `"main": "index.js"`). `Backend/package.json` & `Frontend/package.json` lack `"engines": { "node": ">=20" }`.

---

## Section F — Regression (`8/8 PASS`)

| Check | Result |
|---|---|
| `npm --prefix Frontend run lint` | **PASS** — `Found 14 warnings and 0 errors.` (`LINT_EXIT=0`) |
| `npm --prefix Frontend run build` | **PASS** — `✓ built in 2.16s` (`BUILD_EXIT=0`) |
| Backend full syntax check (`node --check`) | **PASS** — `BACKEND_SYNTAX_FAILS=0` |
| `npm --prefix Backend run test:phase8` | **PASS** — `9/9 passed (0 failed)` |
| `npm --prefix Backend run test:recommendations` | **PASS** — `10/10 passed (0 failed)` |
| `npm --prefix Backend run test:ai` | **PASS** — `22/22 passed (0 failed)` |
| `verify_batch1.mjs` (`BUG-01`, `BUG-02`, `BUG-03`) | **PASS** — `BATCH1_EXIT=0` |
| `verify_batch2.mjs` (`BUG-04` – `BUG-20`) | **PASS** — `BATCH2_EXIT=0` |

---

## Section G — Remaining Previously Known Issues

| ID | Status | Notes |
|---|---|---|
| `BUG-16` | **DEFERRED** | Unused `Frontend/src/pages/OwnerDashboard.jsx`; 2,019-line `Properties.jsx` |
| `BUG-18` | **PARTIAL** | Copy/data fixed; official PropNexa social URLs & watermark-free compressed showcase videos need user assets |
| `BUG-19` | **PARTIAL** | Owner direct preview fallback implemented; Admin `500`-record client-side stats cap deferred |
| `O-07`, `O-08`, `O-09`, `A-21` | **BLOCKED** | Separate test Cloudinary env vars (`TEST_CLOUDINARY_*` / `E2E_CLOUDINARY_*`) unavailable |
| `A-22` | **PARTIAL** | Isolated `:5174` ↔ `:5001` routes, CORS & wiring verified; authenticated browser click awaits user sign-in |

---

## Section H — Risk Register

| ID | Severity | Category | Description | Evidence | Impact | Recommended Fix | Approval Needed |
|---|---|---|---|---|---|---|---|
| **PR-01** | **High** | Prod Config / CSP | `Frontend/vercel.json` CSP missing `media-src` (`res.cloudinary.com`, `blob:`), `img-src` (`dynamic.realestateindia.com`, `lagare.com`, `images.unsplash.com`, `blob:`), `style-src` (`fonts.googleapis.com`), `font-src` (`fonts.gstatic.com`) | [vercel.json](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Frontend/vercel.json#L18) | Videos, external showcase images, local upload previews, and Google Fonts will be blocked on Vercel | Expand CSP directives explicitly to allowlist those exact hosts + `blob:` | Yes |
| **PR-02** | **High** | Prod Config / Security | Missing `app.set("trust proxy", 1)` in `Backend/server.js` | Grep across `Backend/` = `0` hits | Behind Render/proxy, all users share 1 IP and trip rate limits together | Add `app.set("trust proxy", 1)` when `NODE_ENV === "production"` (or configurable `TRUST_PROXY`) | Yes |
| **PR-03** | **Medium** | Reliability | Missing `unhandledRejection` & `uncaughtException` handlers | Grep across `Backend/` = `0` hits | Unhandled async errors may silently hang or crash without structured logging | Register safe handlers calling `logger.captureException` + graceful shutdown | Yes |
| **PR-04** | **Medium** | DB Reliability | `Backend/src/config/db.js` omits explicit pool/timeout settings | [db.js](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Backend/src/config/db.js) | Relies on Mongoose defaults under slow WAN/Atlas failovers | Add `maxPoolSize: 20`, `serverSelectionTimeoutMS: 10000`, `socketTimeoutMS: 45000` | Yes |
| **PR-05** | **Medium** | Security / Headers | Missing `Cache-Control: no-store` on sensitive auth/profile API responses | `SEC-13` observed `<NOT_SET>` on `/api/users/profile` | Shared proxies/browsers could cache sensitive responses | Set `Cache-Control: no-store, no-cache, must-revalidate` on `/api/auth`, `/api/users`, `/api/admin` | Yes |
| **PR-06** | **Low** | Config Hygiene | `Backend/.env.example` has `gemini-3.8-flash` instead of `gemini-3.5-flash-lite`; missing `engines` in `package.json`; stale root `package.json` | Inspected files directly | Setup confusion for new devs/hosts | Align `.env.example`, add `"engines": { "node": ">=20" }`, clean stale root `package.json` | Yes |
| **PR-07** | **Low** | Perf / Bandwidth | `Frontend/public/videos/` totals `21.46 MB` (3 static `.mp4` files) | Asset size audit | High egress & slow video start on mobile | Compress/transcode or serve via Cloudinary/CDN | Yes |
| **PR-08** | **Low** | Testing Gap | Firefox unavailable; Core Web Vitals (Lighthouse) not installed; `O-07`/`O-08`/`O-09`/`A-21` blocked without test Cloudinary creds | Phase 1.4, Phase 3 | Minor browser/metric blind spots | Test in Firefox & run Lighthouse on staging; supply `TEST_CLOUDINARY_*` | Yes |

---

## Section I — Final Readiness Decision

### **`NOT READY FOR DEPLOYMENT`**

PropNexa's **application code, API performance, database indexing, security guards, Chrome/Edge compatibility, lint, and build are all in strong shape**. Deploying right now, however, would immediately hit **`PR-01`** (`vercel.json` CSP blocking videos, showcase images, previews, and fonts) and **`PR-02`** (missing `trust proxy` breaking per-IP rate limiting behind Render).

Once you approve a small **Production Config Patch (`PR-01`–`PR-06`)**, PropNexa will be ready for staging deployment preparation!

---

### Cleanup & Safety Confirmation
- Temporary Backend `:5001` stopped; local `propnexa_audit_perf` dropped (`AUDIT_PERF_DB_EXISTS_AFTER_DROP: false`; all `11` unrelated local DBs intact).
- Atlas `propnexa` re-verified **untouched** (`5` buyers, `1` owner, `1` admin, `2` approved properties, `0` `E2E_TEST_` records).
- Production Cloudinary **untouched** (`0` uploads/deletes).
- **Source & `.env` files modified:** **`0` (ZERO)**.
- **New report created:** `docs/propnexa_master_production_readiness_report.md`
- **Scratch artifacts (outside repo):** `audit_phase1_perf.mjs`, `audit_phase2_sec.mjs`, `edge_home_1440.png`, `edge_home_375.png`.
