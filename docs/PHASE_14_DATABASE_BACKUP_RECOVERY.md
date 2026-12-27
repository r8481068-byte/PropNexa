# PropNexa — Phase 14 Database Backup & Recovery Plan

**Date:** 2026-12-27  
**Database:** MongoDB Atlas (`propnexa`)  
**Safety Policy:** Documentation only — no destructive restore or migration commands were executed.

---

## 1. Recommended Backup Strategy
- **Atlas Continuous / Snapshot Backups:**
  - Daily automated snapshots retained for **30 days** (minimum recommended for production).
  - Pre-release manual snapshot before any schema or index migration.
  - Enable point-in-time recovery (PITR) if upgraded to Atlas M10+.
- **Storage & Access:**
  - Encrypted at rest by MongoDB Atlas (AES-256) and in transit (TLS 1.2+).
  - Separate read-only backup viewer role; never share root cluster credentials.
  - Never commit `.gz`/`.archive`/JSON database dumps to Git.

## 2. Manual Logical Backup Procedure (Authorized Operator Only)
```bash
# Always target an explicit database name and encrypted off-repo directory
mongodump --uri="$MONGODB_URI" --db="propnexa" --archive="propnexa-YYYY-MM-DD.archive.gz" --gzip
```

## 3. Safe Recovery Procedure (Never Overwrite Production Blindly)
1. **Restore to an isolated staging/recovery database first** (`--nsTo="propnexa_recovery.*"`):
   ```bash
   mongorestore --uri="$RECOVERY_URI" --gzip --archive="propnexa-YYYY-MM-DD.archive.gz" --nsFrom="propnexa.*" --nsTo="propnexa_recovery.*"
   ```
2. **Verify recovered data** before swapping:
   - Check collection document counts (`users`, `properties`, `inquiries`, `conversations`, `messages`, `notifications`, `appointments`, `owneravailabilities`).
   - Confirm critical indexes exist (especially `Appointment.unique_confirmed_owner_slot` and `Property.location_2dsphere`).
   - Spot-check authenticated API reads against the recovery database.
3. **Cutover / Promote** only after explicit operator confirmation during a planned maintenance window.

## 4. Roles & Responsibilities
- **Primary Owner:** Repository/Atlas project owner approves restores and manages retention/rotation.
- **Verification Frequency:** Perform a quarterly dry-run restore into an isolated test database.
