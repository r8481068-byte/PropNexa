# PropNexa — Phase 13 Debugging Report

| # | Issue Identified | Root Cause | File | Fix Applied | Retest Result |
|---|---|---|---|---|---|
| 1 | Concurrent refresh-token replay race window | `findOne()` followed by separate `deleteOne()` was non-atomic | `Backend/src/controllers/authController.js` | Replaced with atomic `RefreshToken.findOneAndDelete({ tokenHash })` | **PASS** — simultaneous replay returns `[200, 401]` |
| 2 | Unhandled `TypeError` (`500`) on non-string `name` in profile update | `name.trim()` invoked without `typeof name === "string"` check | `Backend/src/controllers/userController.js` | Added explicit string type check returning `400` | **PASS** — `{ name: 12345 }` returns `400` |
| 3 | Unvalidated image magic bytes & missing Multer JSON error formatting | `multer.js` trusted client MIME only; no global Express error handler | `fileSecurity.js`, `multer.js`, `propertyController.js`, `server.js` | Added magic-byte validator + extension check + global JSON error handler | **PASS** — spoofed MIME returns `400`, `.pdf` returns `400 JSON` |
| 4 | Unbounded JSON body & absent recursive dangerous-key guard | `express.json()` lacked `limit`; no `$` / `__proto__` middleware | `Backend/server.js`, `rejectUnsafeKeys.js` | Added `limit: "100kb"` + recursive key guard | **PASS** — `>100kb` returns `413`, `$ne`/`__proto__` return `400` |
