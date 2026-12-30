# PropNexa – Isolated Authenticated E2E Test Environment Readiness Report

**Date:** 2026-12-30  
**Mode:** Strictly Read-Only Inspection (0 accounts created, 0 DB writes, 0 Cloudinary uploads, 0 source edits)  
**Prerequisite Context:** `79` Guest/Security/Responsive/Regression checks **PASS**, `0` **FAIL**, `56` authenticated Buyer/Owner/Admin checks **BLOCKED** pending dedicated `E2E_TEST_` accounts.

---

## 1. Currently Connected Database & Environment

*(No secrets, credentials, passwords, or full connection strings are included.)*

| Setting | Current Value / Status |
|---|---|
| MongoDB URI Scheme | `mongodb+srv` (MongoDB Atlas) |
| Atlas Cluster Host | `cluster0.hyijk87.mongodb.net` |
| Currently Connected DB Name | **`propnexa`** (`15` collections; shared dev database with `7` users & `2` approved properties) |
| Other Databases on Cluster | `legal_consultation`, `propnexa`, `sample_mflix`, `test`, `wanderlust`, `admin`, `local` |
| Dedicated PropNexa E2E DB Exists? | **NO** (no `propnexa_e2e_test` database currently exists) |
| `NODE_ENV` | `development` |
| `PORT` | `5000` |
| `CLIENT_URL` | `http://localhost:5173` |
| Cloudinary Configured | `true` (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` set) |
| Gemini AI Configured | `true` (`GEMINI_MODEL=gemini-3.5-flash-lite`) |
| Email / SMS / Payment SDKs | **NONE installed** in `Backend/package.json` (no `nodemailer`, `sendgrid`, `resend`, `twilio`, `stripe`, or `razorpay`) |

---

## 2. Is Isolated Testing Possible?

### **YES — Two Safe Options (Zero Source Code Changes Required)**

| Option | Isolation Level | Availability on This Machine | Recommendation |
|---|---|---|---|
| **Option A: Local `mongod.exe` (`propnexa_e2e_test`)** | **100% Air-Gapped from Atlas** (cannot accidentally touch `propnexa` even by typo) | `C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe` and `mongosh.exe` are **installed** *(Windows service status could not be queried inside sandbox)* | **Recommended (safest)** |
| **Option B: Separate Atlas DB (`.../propnexa_e2e_test`)** | Logical DB isolation on the same Atlas cluster (`cluster0.hyijk87.mongodb.net`) | Cluster user has `listDatabases` permission; creating a new DB name requires only a different DB suffix in runtime `MONGODB_URI` | Good fallback if local `mongod` is not started |

*(Note: `docker.exe` is also installed if a containerized MongoDB instance is preferred.)*

### Side-by-Side Port Isolation (Prevents Disturbing Running Dev Servers)
- Keep existing dev servers untouched (`Backend :5000` / `Frontend :5173` → `propnexa`).
- Run a **second temporary E2E stack** strictly with process-level env overrides (**do NOT edit `Backend/.env` or `Frontend/.env`**):
  - **E2E Backend:** `PORT=5001`, `CLIENT_URL=http://localhost:5174`, `MONGODB_URI=mongodb://127.0.0.1:27017/propnexa_e2e_test` (or Atlas `propnexa_e2e_test`), `CUSTOM_DNS_SERVERS=` (unused for localhost).
  - **E2E Frontend:** `VITE_API_URL=http://localhost:5001/api` on `http://localhost:5174`.
- Because `dotenv.config()` does **not** overwrite environment variables already set in the shell, both `server.js` and `seedAdmin.js` respect process-level `MONGODB_URI`, `PORT`, `CLIENT_URL`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` overrides cleanly without touching `.env` files!

---

## 3. How Dedicated Test Accounts Can Be Created Safely

**Zero existing real accounts (`5` buyers, `1` owner, `1` admin) will be touched.**

1. **Pre-flight Safety Assertion (mandatory before seeding):** Confirm `mongoose.connection.name === "propnexa_e2e_test"` and `!== "propnexa"`.
2. **Buyer test account (`E2E_TEST_Buyer`):** Register via the real public endpoint `POST http://localhost:5001/api/auth/register` with `role: "buyer"`, clearly prefixed name/email (e.g., `E2E_TEST_Buyer` / `e2e_test_buyer@propnexa.local`). Password provided transiently via shell env var (never hardcoded or logged).
3. **Owner test account (`E2E_TEST_Owner`):** Register via `POST http://localhost:5001/api/auth/register` with `role: "owner"` (e.g., `E2E_TEST_Owner` / `e2e_test_owner@propnexa.local`).
4. **Admin test account (`E2E_TEST_Admin`):** Run existing [seedAdmin.js](file:///c:/Users/singh/OneDrive/Desktop/Projects/PropNexa%20%E2%80%93%20AI-Powered%20Real%20Estate%20Platform/Backend/src/scripts/seedAdmin.js) **with runtime env overrides** pointing strictly at `propnexa_e2e_test` and dedicated `E2E_TEST_` `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
5. **Teardown:** Drop **only** the isolated `propnexa_e2e_test` database after E2E sign-off (never run against `propnexa`).

---

## 4. How One Test Property Can Be Created Safely

1. Log into `http://localhost:5174` as **`E2E_TEST_Owner`**.
2. Submit **exactly 1 property** through the real 5-step Owner form (`POST http://localhost:5001/api/properties`) prefixed with **`E2E_TEST_`** (e.g., `E2E_TEST_Luxury 2 BHK Apartment`).
3. Verify it enters `propnexa_e2e_test` with `status: "pending"`.
4. Log in as **`E2E_TEST_Admin`** to verify `GET /api/admin/properties` (all 23 fields from `BUG-02`), approve/reject workflow, `AuditLog`, and `verificationHistory`.
5. Log in as **`E2E_TEST_Buyer`** to test search, favorites, compare, inquiry, real-time Socket.IO chat with `E2E_TEST_Owner`, visit scheduling, notifications, settings, `changePassword` refresh-token revocation, and Back-button logout guard.
6. Verify **zero** emails, SMS, or payments can fire (no external email/SMS/payment SDK exists in the backend). In-app notifications and Socket.IO messages go strictly to `E2E_TEST_` accounts inside `propnexa_e2e_test`.

---

## 5. Media Upload & Cloudinary Isolation Analysis

| Finding | Impact |
|---|---|
| `Backend/src/controllers/propertyController.js` hardcodes **`"propnexa/properties"`** and **`"propnexa/properties/videos"`** | Live E2E property uploads cannot be redirected to a separate folder without code changes |
| `Backend/src/controllers/userController.js` hardcodes **`"propnexa/profiles"`** | Live E2E profile photo uploads share the same folder |
| No `CLOUDINARY_FOLDER_PREFIX` env var exists | Same Cloudinary cloud is used unless separate free test Cloudinary credentials are supplied via process env overrides |

### Safe Media Test Strategy
- **Preferred (100% isolated):** Supply a **separate test Cloudinary account** via process-level `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` when launching the `:5001` E2E backend.
- **Alternative (if using existing Cloudinary account):** Upload **only disposable synthetic test assets** (small generated PNG/JPEG images + a tiny synthetic MP4), **record every returned `publicId`**, and delete them immediately after E2E testing via `cloudinary.uploader.destroy(...)` or `DELETE /api/properties/:id` as `E2E_TEST_Owner`. Never upload personal/private documents or genuine user media.

---

## 6. Required Setup & Approvals Before Running E2E

Before we execute the 56 blocked authenticated tests, please confirm:

1. **Database choice:**
   - Option A: Local `mongod.exe` (`mongodb://127.0.0.1:27017/propnexa_e2e_test`) — *preferred*
   - Option B: Separate Atlas DB (`cluster0.hyijk87.mongodb.net/propnexa_e2e_test`)
2. **Cloudinary choice:**
   - Option 1: Separate test Cloudinary credentials supplied via local terminal env vars
   - Option 2: Existing Cloudinary cloud using disposable synthetic assets, deleting every `publicId` immediately on teardown
3. **Explicit approval** to:
   - Start temporary isolated E2E servers on ports `5001` (Backend) and `5174` (Frontend)
   - Create the 3 `E2E_TEST_` accounts (`Buyer`, `Owner`, `Admin`) inside `propnexa_e2e_test`
   - Create & test 1 `E2E_TEST_` property (images + 1 MP4), favorites, comparison, inquiry, chat, appointment, and `changePassword` token revocation
   - Clean up the test DB (`propnexa_e2e_test`) and synthetic Cloudinary assets afterward

*(No passwords need to be pasted into chat if you prefer running the seed commands locally or using randomly generated single-session ephemeral passwords stored only in process memory.)*

---

## 7. Risks & Limitations

| Risk / Limitation | Severity | Mitigation |
|---|---|---|
| Hardcoded Cloudinary folder names (`propnexa/properties`, `propnexa/profiles`) | Medium | Record every `publicId` for guaranteed teardown delete, or supply separate test Cloudinary env vars |
| Same Atlas cluster if choosing Option B (`propnexa_e2e_test`) | Medium | Enforce strict startup assertion `mongoose.connection.name === "propnexa_e2e_test"` before any write; Option A (local `mongod`) eliminates this risk completely |
| `seedAdmin.js` calls `dns.setServers(["8.8.8.8", "1.1.1.1"])` | Low | Safe for Atlas SRV and ignored for `127.0.0.1`; only affects SRV lookups |
| `GEMINI_API_KEY` quota shared across dev & E2E | Low | Avoid bulk AI search loops during E2E; limit to 1–2 live checks if tested |
| Actual 15-minute access-token expiry test | Low | Either skip in favor of our verified deterministic `401` single-flight interceptor test, or wait 15 minutes on `:5001` without altering production config |
| `evaluate_script` denied in Chrome MCP | Low | Use snapshots, screenshots, network/console panels, and Node HTTP probes |

---

## Confirmation of Zero Mutations

- **Test accounts created:** `0`
- **Database records modified/created/deleted:** `0`
- **Cloudinary uploads/deletes:** `0`
- **Source code files modified:** `0`
- **Emails / notifications / messages sent:** `0`
- **Deployments performed:** `0`
