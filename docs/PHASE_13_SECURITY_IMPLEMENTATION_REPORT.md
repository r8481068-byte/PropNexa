# PropNexa — Phase 13 Security Implementation Report

**Date:** 2026-12-27

## Summary of Controls Implemented

| Module | Control Implemented | File(s) |
|---|---|---|
| **13.2 Auth Security** | Explicit `.trim().toLowerCase()` email normalization; defensive `safeRole` (`buyer\|owner` only); atomic `RefreshToken.findOneAndDelete({ tokenHash })` rotation eliminating replay race | `Backend/src/controllers/authController.js` |
| **13.3/13.4 RBAC & API** | Verified strict `401`/`403` across Buyer/Owner/Admin & IDOR ownership checks; `100kb` JSON/urlencoded body limit | `Backend/server.js`, existing middleware preserved |
| **13.5 Input & NoSQL** | Recursive `rejectUnsafeKeys` middleware blocking `$`, `.`, `__proto__`, `constructor`, `prototype` keys; fixed `typeof name !== "string"` crash in `updateUserProfile` | `Backend/src/middleware/rejectUnsafeKeys.js`, `userController.js` |
| **13.6 XSS & CSRF** | Zero unsafe DOM injection APIs in Frontend; added `isAllowedCookieOrigin` check on cookie-authenticated `POST /api/auth/refresh` and `/logout` | `Backend/src/controllers/authController.js` |
| **13.7 Rate Limiting** | Added dedicated limiters: `POST /api/properties` (`20/15m`), `POST /api/inquiries` (`20/15m`), `POST /api/conversations/:id/messages` (`60/1m`) | `propertyRoutes.js`, `inquiryRoutes.js`, `conversationRoutes.js` |
| **13.8 File Uploads** | Extension allowlist + `fields: 30` in `multer.js`; magic-byte image signature verification (`JPEG`, `PNG`, `WebP`, `AVIF`) before Cloudinary upload | `Backend/src/utils/fileSecurity.js`, `multer.js`, `propertyController.js` |
| **13.9 Secrets** | Verified `.gitignore` excludes `.env`; only `Backend/.env.example` tracked; `Frontend/.env` holds only `VITE_API_URL` | Verified read-only |
| **13.10 Headers & CORS** | Explicit comma-separated CORS allowlist (no wildcard with credentials), Helmet `referrerPolicy`, `crossOriginResourcePolicy`, API CSP, and prod-only HSTS | `Backend/server.js` |
| **13.11 Socket.IO** | CORS allowlist matching Express + per-socket sliding-window limiters (`chat:join` 20/10s, `typing:start` 30/10s, `message:send` 20/10s) | `Backend/src/services/socketService.js` |
| **13.12 Admin** | Verified all `/api/admin/*` and `/api/appointments/admin` reject Buyer/Owner with `403` | Verified live |
| **13.13 Error Handling** | Global Express `(err, req, res, _next)` JSON handler handling Multer errors, `413` payload limits, malformed JSON `400`, and sanitizing `500` errors with zero stack traces | `Backend/server.js` |
| **13.14 Dependencies** | `npm --prefix Backend audit --omit=dev` → **0 vulnerabilities**; `npm --prefix Frontend audit --omit=dev` → **0 vulnerabilities** | No upgrades needed |
