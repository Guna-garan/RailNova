# Performance plan

**No load tests have been run, so there are no results.** Do not quote numbers until you have measured them under recorded conditions.

## What is in place

- Indexed search queries (station and train name prefixes, route stops by station, schedules by date), paging, DTO-only responses, no per-row queries in lists (booking list counts passengers in one query), connection pool of 20.
- One transaction per seat change, locking only the one inventory row involved, so different trains and classes do not wait for each other.
- Frontend: stable vendor chunks (React, data, forms) plus map and 3D code loaded only on demand, hashed assets cached for a year by nginx, fonts bundled (no third-party requests). The 3D hero is a lazy chunk fetched only when WebGL is available, and the MapLibre worker is a separate hashed module worker.
- Background work (schedule generation, hold expiry, payment checks, refunds, reminders) runs on timers and is safe to repeat.

## How to measure

Files: `loadtest/railnova-search.jmx` (Apache JMeter 5.6 or newer). It has not been opened or run by the author, so check it in the JMeter GUI first.

1. Start the stack: `docker compose up --build`. Note the machine, CPU, memory and Docker limits.
2. In JMeter set `host` and `port` (the compose frontend proxies `/api` on 8081), `threads`, `rampup` and `loops`. Run headless: `jmeter -n -t loadtest/railnova-search.jmx -l results.jtl -e -o report`.
3. Measure these, one at a time, and record them below with the conditions:
   - Search: station autocomplete and train search (public, read only).
   - Sign-in (rate limited to 20 a minute per address, so spread requests across addresses or raise `railnova.auth.rate-limit-per-minute` for the test).
   - Seat holds on one popular class with many users (the contention case). `SeatConcurrencyIT` checks correctness; JMeter measures latency under it.
   - Booking and payment completion.
4. Also record CPU and memory of the backend and database, slow queries (`pg_stat_statements`), frontend Lighthouse performance, and error rate.

## Results (fill in)

| Date | Scenario | Users | Requests per second | Average | p95 | p99 | Error rate | Notes and limits |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

## Measured build output (not a load test)

From `npm run build` in `frontend` on the development machine (gzip in brackets): app `index` 246 kB (72 kB), React vendor 164 kB (54 kB), forms 90 kB (25 kB), data 43 kB (13 kB), stylesheet 52 kB (14 kB), with a separate 72 kB (10 kB gzip) MapLibre stylesheet. MapLibre's route chunk is 1,099 kB (306 kB gzip) plus a 524 kB hashed worker; Three.js is 580 kB (146 kB gzip), with small lazy chunks for the hero train (14 kB) and 3D route (24 kB). These are fetched only when the map or a 3D feature is opened; the build reports a chunk-size warning for the lazy MapLibre and Three.js chunks, which is expected. These figures say nothing about server latency.

## Known bottlenecks to watch

- Seat holds on one class are serialised by design. Expect throughput per class, not per system, to be the limit on a launch-day train.
- Search recomputes availability per request. If it becomes slow, cache the indicative counts for a few seconds; never use the cache to allocate seats.
- The in-memory rate limiter and the single instance are the first things to change when scaling (see ARCHITECTURE.md).
