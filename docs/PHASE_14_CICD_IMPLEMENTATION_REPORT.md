# PropNexa — Phase 14 CI/CD Implementation Report

**Date:** 2026-12-27  
**Workflow File:** `.github/workflows/ci.yml`  
**Deployment:** **NONE** (CI verification only; no deploy jobs, no hosting credentials)

---

## Workflow Design
- **Triggers:** `push` and `pull_request` on `main`.
- **Permissions:** Least-privilege `permissions: contents: read`.
- **Concurrency:** Cancels outdated runs per branch/PR (`cancel-in-progress: true`).
- **Node.js Version:** `24` (matches local runtime `v24.14.1`).
- **Reproducible Installs:** `npm ci` using committed `Frontend/package-lock.json` and `Backend/package-lock.json`.

## Automated Quality Gates
### Job 1: `frontend-quality`
1. `npm ci`
2. `npm run lint` (`oxlint` — fails on errors; preserves existing non-blocking warnings)
3. `npm run build` (`vite build` with placeholder `VITE_API_URL=https://api.example.com/api`)
4. `npm audit --omit=dev --audit-level=high`

### Job 2: `backend-quality`
1. `npm ci`
2. Syntax check all backend `.js` files (`node --check`)
3. `npm run test:phase8` (`9/9`)
4. `npm run test:recommendations` (`10/10`)
5. `npm run test:ai` (`22/22` — mocked Gemini contract tests, no live API key required)
6. `npm audit --omit=dev --audit-level=high`

## Hosting Config Templates (Prepared, Not Deployed)
- **`Frontend/vercel.json`:** SPA history rewrite, `immutable` cache for hashed `/assets/*`, and page security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, page-level CSP).
- **`render.yaml`:** Blueprint template targeting `rootDir: Backend`, `buildCommand: npm ci`, `startCommand: npm start`, `healthCheckPath: /api/ready`, and `sync: false` placeholders for all secrets.
