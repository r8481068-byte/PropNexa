# PropNexa — Phase 14 Debugging Report

**Date:** 2026-12-27

| # | Issue Encountered | Root Cause | Fix Applied | Verification |
|---|---|---|---|---|
| 1 | Previous backend process lingered on port `5000` when restarting | Windows `npm` wrapper exit leaves child `node` bound briefly | Checked listener via `Get-NetTCPConnection`, ensured port cleared before starting Phase 14 server | Fresh Phase 14 server booted cleanly (`INFO SERVER_STARTED`) |
| 2 | `reminderService` had an unstored startup `setTimeout` handle | Only `setInterval` handle was tracked; graceful shutdown could leave a pending startup timer | Stored `startupTimeoutHandle` and added `stopReminderScheduler()` clearing both timer & interval | Syntax check passed; clean shutdown path verified in `server.js` |
| 3 | `socketService` lacked explicit shutdown helper | `ioInstance` had no exported teardown for `SIGTERM`/`SIGINT` | Added `closeSocketServer()` clearing `onlineUsers` and closing `io` cleanly | Syntax check passed; clean shutdown path verified in `server.js` |

*(Zero test failures occurred during Phase 14 verification.)*
