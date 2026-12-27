# PropNexa — Phase 12.9 Controlled Load & Stress Test Report

**Date:** 2026-12-27  
**Target:** Local Express backend (`http://localhost:5000`) connected to MongoDB Atlas  
**Tool:** Built-in Node.js concurrent `fetch` + `performance.now()` harness (zero extra dependencies)  
**Safety:** Read-only public endpoints only; well under `apiReadLimiter` (`500 req/15m`). Zero Gemini/Cloudinary calls; zero production record mutations.

---

## 1. Cold vs Warm Cache Verification

| Request | HTTP | `X-Cache` | `X-Response-Time` | `Content-Encoding` |
|---|---:|---|---:|---|
| 1st (`GET /api/properties`) | 200 | `MISS` | **125.4 ms** | `gzip` |
| 2nd (`GET /api/properties`) | 200 | `HIT` | **1.7 ms** | `gzip` |

**Result:** **73.7x faster** server response time (**-98.6%**) on warm cache hits.

---

## 2. Initial Concurrent Load Run (Before Singleflight Coalescing)

| Scenario | Requests | Concurrency | RPS | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Error % | HIT / MISS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Health Check | 40 | 10 | 578.8 | 15.98 | 14.02 | 29.02 | 31.43 | 0% | — |
| Cached Public Property List | 40 | 10 | **672.2** | **14.13** | 13.31 | 19.27 | 20.37 | 0% | 40 / 0 |
| Cached Filtered Search (cold burst) | 40 | 10 | 65.1 | 96.97 | 16.10 | 285.79 | 613.15 | 0% | 30 / **10** |
| Cached Property Details (cold burst) | 40 | 10 | 207.8 | 47.38 | 14.45 | 155.32 | 157.45 | 0% | 30 / **10** |
| Cached Trending (cold burst) | 40 | 10 | 70.8 | 77.61 | 2.25 | 295.00 | 565.12 | 0% | 30 / **10** |
| Uncached Live Availability | 15 | 5 | 32.7 | 152.47 | 142.01 | 177.59 | 177.59 | 0% | uncached |

**Bottleneck Found:** When 10 concurrent requests hit an uncached key simultaneously, all 10 missed the cache and queried MongoDB Atlas in parallel (classic thundering-herd cache stampede), pushing `p99` to `565–613 ms`.

---

## 3. Post-Fix Concurrent Load Run (After Singleflight Coalescing)

| Scenario | Requests | Concurrency | RPS | Avg (ms) | p50 (ms) | p95 (ms) | p99 (ms) | Error % | HIT / COALESCED / MISS |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Cold→Warm Filtered Search | 40 | 10 | **153.8** | **56.15** | 16.82 | 179.08 | **213.03** | 0% | 30 / **9** / **1** |
| Cold→Warm Property Details | 40 | 10 | **152.2** | 64.96 | 31.12 | 178.94 | 179.74 | 0% | 30 / **9** / **1** |
| Cold→Warm Trending | 40 | 10 | **142.0** | 69.56 | 19.87 | 214.44 | **217.95** | 0% | 30 / **9** / **1** |
| Cold→Warm Property List | 40 | 10 | **190.9** | 51.33 | 22.82 | 140.17 | 140.40 | 0% | 30 / **9** / **1** |

### Key Impact of Singleflight Fix
- **Filtered Search:** `MISS`es `10 -> 1` (**-90%** cold DB load), RPS `65.1 -> 153.8` (**2.36x**), avg `-42.1%`, p99 `-65.3%`.
- **Trending:** `MISS`es `10 -> 1` (**-90%** cold DB load), RPS `70.8 -> 142.0` (**2.0x**), p99 `-61.4%`.
- **Property Details:** `MISS`es `10 -> 1` (**-90%** cold DB load).
- **Compression:** `40/40` gzipped on property list, filtered search, property details, and `15/15` on availability responses (`> 1 kB` threshold).
- **Error Rate:** **`0%`** across every scenario.

---

## 4. Concurrency Safety (Booking Double-Booking Race)
Verified in Phase 11 live test suite (`p11_live_qa.js`): two simultaneous owner `PATCH /api/appointments/:id/confirm` calls for the exact same slot returned **`[200, 409]`** — protected by MongoDB partial unique index `unique_confirmed_owner_slot` and atomic conditional update.
