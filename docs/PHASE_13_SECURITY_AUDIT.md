# PropNexa — Phase 13.1 Complete Security Audit

**Date:** 2026-12-27  
**Scope:** Full Frontend (`React/Vite`), Backend (`Express 5/Mongoose`), Socket.IO, Cloudinary Uploads, Gemini AI, Environment & Dependencies  
**Safety Note:** Zero secrets, passwords, tokens, or connection strings are included in this report.

---

## Findings Summary

| ID | Severity | Area | Finding & Risk | Affected File(s) | Status |
|---|---|---|---|---|---|
| **H-01** | **High** | Auth | `loginUser` & `registerUser` rely on raw `req.body.email` without explicit `.trim().toLowerCase()` normalization | `Backend/src/controllers/authController.js` | **Fixed & Verified** |
| **H-02** | **High** | Auth / Replay | `refreshAccessToken` performs non-atomic `findOne()` then `deleteOne()`, enabling concurrent refresh-token replay race | `Backend/src/controllers/authController.js` | **Fixed & Verified** |
| **H-03** | **High** | API / Errors | Missing explicit JSON body size limit (`express.json()`) and missing final Express error handler (Multer / malformed JSON errors could return HTML or stack traces outside prod) | `Backend/server.js` | **Fixed & Verified** |
| **H-04** | **High** | File Upload | `multer.js` trusts client-supplied `file.mimetype` only; spoofed MIME types or mismatched extensions could pass through to Cloudinary | `Backend/src/config/multer.js`, `propertyController.js` | **Fixed & Verified** |
| **M-01** | **Medium** | Socket.IO | No per-socket event rate limiting on `chat:join`, `typing:start`, or `message:send` | `Backend/src/services/socketService.js` | **Fixed & Verified** |
| **M-02** | **Medium** | Headers / CORS | Single-origin CORS lacks explicit allowlist validation; `helmet()` uses defaults without explicit `referrerPolicy` / `hsts` policy | `Backend/server.js` | **Fixed & Verified** |
| **M-03** | **Medium** | Input / Role | `userController.updateUserProfile` calls `name.trim()` without `typeof name === "string"` guard (`500` crash on non-string); `registerUser` relies solely on route validator for role restriction | `Backend/src/controllers/userController.js`, `authController.js` | **Fixed & Verified** |
| **M-04** | **Medium** | CSRF | Cookie-authenticated endpoints (`POST /api/auth/refresh`, `/logout`) lack `Origin`/`Referer` allowlist verification | `Backend/src/controllers/authController.js` | **Fixed & Verified** |
| **M-05** | **Medium** | Rate Limiting | Dedicated route-level burst limits absent on `POST /api/properties`, `POST /api/inquiries`, and `POST /api/conversations/:id/messages` (relying only on global `120/15m`) | `propertyRoutes.js`, `inquiryRoutes.js`, `conversationRoutes.js` | **Fixed & Verified** |
| **L-01** | **Low** | NoSQL / Proto | No global recursive key guard blocking `$` operators or `__proto__`/`constructor`/`prototype` keys in JSON request bodies | `Backend/server.js` | **Fixed & Verified** |
| **L-02** | **Low** | Auth Routes | Legacy auth test endpoints (`/protected-test`, `/buyer-test`, `/owner-test`, `/admin-test`, `/owner-dashboard-test`) remain mounted (all auth/RBAC-protected) | `Backend/src/routes/authRoutes.js` | **Documented (preserved)** |
| **L-03** | **Low** | Infra | In-memory rate limiters and `MemoryTTLCache` are single-instance only (require Redis store in multi-instance production) | `Backend/server.js`, `memoryCache.js` | **Documented** |

---

## Verified Clean Controls (No Vulnerability Found)
- **Git & Secrets:** `.env` files properly excluded by `.gitignore`; `git ls-files` shows only `Backend/.env.example`. `Frontend/.env` contains only `VITE_API_URL` (zero private keys/secrets).
- **Frontend XSS:** Zero `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, or `new Function` occurrences across `Frontend/src`.
- **Password Storage:** `bcryptjs` (salt rounds `12`), `password` has `select: false` in `User.js`, never returned in API responses.
- **Socket.IO Auth:** Single Socket.IO instance, JWT handshake verification, blocked-user rejection, private `user:<userId>` rooms, participant-checked `chat:join`, `maxHttpBufferSize: 1e6`.
- **Phase 11 Double Booking:** Partial unique index `unique_confirmed_owner_slot` + atomic conditional update verified `[200, 409]`.
- **Dependency Audit (`--omit=dev`):**
  - `Backend`: **0 vulnerabilities**
  - `Frontend`: **0 vulnerabilities**
