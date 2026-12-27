# PropNexa — Phase 14 Monitoring, Logging & Health Report

**Date:** 2026-12-27

## 1. Health & Readiness Endpoints
| Endpoint | Purpose | Healthy | Unavailable | Exposes Secrets? |
|---|---|---|---|---|
| `GET /api/health` | Liveness probe (process running + `uptimeSeconds`) | `200` | — | No |
| `GET /api/ready` | Readiness probe (`mongoose.connection.readyState === 1`) | `200` | `503` | No |

*Note:* Both endpoints execute zero DB queries and skip verbose request-log spam while preserving `X-Request-Id` and `X-Response-Time`.

## 2. Structured Logging (`Backend/src/utils/logger.js`)
- Emits structured JSON in `NODE_ENV=production` and readable timestamped lines in development.
- Includes `timestamp`, `level`, `message`, `requestId`, `method`, `route`, `status`, and `durationMs`.
- Recursive key redaction strips `password`, `token`, `accessToken`, `refreshToken`, `authorization`, `cookie`, `secret`, `apiKey`, `jwt_access_secret`, `gemini_api_key`, `cloudinary_api_secret`, and `mongodb_uri`.
- Verified via automated unit test (`[REDACTED]`).

## 3. Error Monitoring Preparation
- **Backend:** `logger.captureException(error, context)` + optional `logger.registerErrorReporter(fn)` hook (zero paid SDK coupled yet; connect Sentry/Datadog later by registering a callback at startup).
- **Frontend:** `Frontend/src/components/common/ErrorBoundary.jsx` wraps `<App />` in `main.jsx`, catches render crashes cleanly, provides Reload recovery, and checks optional `window.__PROPNEXA_ERROR_HOOK__`.

## 4. Runtime Metrics (`Backend/src/utils/metrics.js`)
- Admin-only read-only endpoint: `GET /api/admin/metrics` (`401` unauthenticated, `403` non-admin).
- Reports `uptimeSeconds`, `requests` (`total`, `2xx/3xx/4xx/5xx`, `slowRequestsOver500ms`, `serverErrorRatePct`, `avgDurationMs`, `maxDurationMs`), `cache` (`publicCache.getStats()`), and `memoryMb` (`rss`, `heapUsed`, `heapTotal`).

## 5. Uptime & Availability Strategy (Prepared — Not Configured Externally)
- Backend readiness target: `GET <API_ORIGIN>/api/ready` → expect HTTP `200` every `60s`.
- Frontend target: `GET <CLIENT_ORIGIN>/` → expect HTTP `200` every `60s`.
- Alert threshold: `2` consecutive non-200 responses → notify operator via email/Slack webhook when external uptime monitoring is enabled post-deployment.
