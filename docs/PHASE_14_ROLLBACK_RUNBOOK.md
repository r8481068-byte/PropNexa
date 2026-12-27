# PropNexa — Phase 14 Deployment Rollback Runbook

**Date:** 2026-12-27  
**Current Reference Baseline Commit:** `296ac7e` (`feat(security): complete phase 13 security hardening`)  
**Policy:** Documentation only — no rollback or Git history rewrite was performed.

---

## 1. Identify Target Stable Release
1. Check recent commits/tags before releasing: `git log -n 10 --oneline`.
2. Record the last known-good Frontend deploy ID (Vercel) and Backend deploy ID (Render) alongside the Git SHA.

## 2. Frontend Rollback (Vercel)
1. Open the project deployment history in Vercel.
2. Locate the previous healthy production deployment matching the known-good Git SHA.
3. Trigger **Promote to Production** (instant atomic CDN switch; zero rebuild delay).
4. Verify `GET /`, `/properties`, and `/login` return `200` with zero console errors.

## 3. Backend Rollback (Render)
1. Open the `propnexa-backend` service → **Deploys / Events**.
2. Select the previous healthy deploy and trigger **Rollback to this deploy**.
3. Wait until `healthCheckPath` (`/api/ready`) reports HTTP `200` (`database: "connected"`).
4. Verify `/api/health`, `/api/properties`, and authenticated login + refresh.

## 4. Environment & Database Compatibility
- Never remove required environment variables during a rollback (`MONGODB_URI`, `JWT_ACCESS_SECRET`).
- PropNexa schemas across Phases 1–14 are backward-compatible additive changes (embedded `preferences`, `notificationPreferences`, `adminStatus`, `verificationHistory`).
- Do **not** run destructive schema drops on rollback; if a bad data migration occurred, follow `docs/PHASE_14_DATABASE_BACKUP_RECOVERY.md` using an isolated recovery database first.

## 5. Post-Rollback Verification Checklist
- `GET /api/health` → `200`
- `GET /api/ready` → `200` (`database: "connected"`)
- Login / refresh / logout functional
- Property search, details, chat, notifications, and appointments responsive
- Admin `GET /api/admin/metrics` shows normal error rate (`< 1%`) and memory usage
