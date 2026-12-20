# Testing

## What exists

| Suite | Count | Needs | Run |
|---|---|---|---|
| Frontend (Vitest, Testing Library, axe) | 112 in 17 files | Node | `cd frontend && npm test` |
| Backend unit (`JwtServiceTest`, `TrackingCalculatorTest`) | 15 | Java, Maven | `cd backend && mvn test` |
| Backend integration (`*IT`, real PostgreSQL via Testcontainers) | 34 | Java, Maven, Docker running | `cd backend && mvn test` |

The frontend suite was run and passes. The backend image compiles, packages and boots in Docker; Flyway migrations V1–V8 apply to PostgreSQL, `/actuator/health` is UP, seeded search and the public live board return data, and keyed ingest was exercised manually. **The backend unit and integration suites have not been run by the author** because the build environment had no Maven/Docker when they were written; the integration tests remain unverified until you run them.

## Integration test map

| Class | Covers |
|---|---|
| `AuthFlowIT` | Register, sign in, own profile, duplicate email, generic wrong-password message, protected endpoints, admin blocked for passengers, refresh rotation and reuse, weak passwords |
| `SearchFlowIT` | Autocomplete, search with classes and fares, overnight arrivals, one-way routes, filters, bad input, train details |
| `ReservationFlowIT` | Hold, repeat with the same key, booking, ownership checks (IDOR), one booking per hold, cancellation, passenger count, hold limit, expiry, unique seats |
| `SeatConcurrencyIT` | 40 passengers competing for 17 seats: exactly 17 succeed, no seat held twice, no seat allocated twice, database constraint refuses a double allocation |
| `PaymentFlowIT` | Payment lifecycle, duplicate and forged callbacks, wrong amount, lost callback and verification, payment after seats were released (refund), cancellation with refund, unreserved and platform tickets, ticket access |
| `AccountFlowIT` | Email verification (once, expiry, resend), password reset (generic answer for unknown emails, weak password, one-time link, old sessions ended, lock cleared), tokens stored only as hashes |
| `ExtrasFlowIT` | FastPass plans, Tatkal gate (password proof and opening time), Tatkal seat numbering and charge, notifications, tracking, administration and roles |

Manual checks recorded: search for `MS → MDU` on a seeded run returns results with classes and fares; `GET /api/v1/tracking/live` returns a labelled board; ingest with the configured key then a tracking read reports `OFFICIAL` mode. See the README for the curl example.

## Recorded manual browser checks (15 December 2026)

Run in Chromium against the Docker stack at `http://localhost:8081` (backend and frontend healthy; date 15 December 2026, after 18:00 IST):

- Home page: all 3D hero canvas frames rendered with WebGL, heading and body-copy lines finished visible after reveal, and the four popular journey links pointed at `2026-12-16` (tomorrow after the evening cut-off). Paragraphs were split at their measured line breaks (for example the hero lead broke into two lines and FAQ answers into two to four) with no clipped text, in light and dark themes. With the in-app reduced-motion setting on, every reveal was immediately opaque and untransformed even before intersection. The header's mobile menu opened at a 1000 px CSS viewport; the Accessibility dialog opened from it and toggled the root `theme-dark` class, then back to light.
- Live search recovery: `/trains?from=MAS&to=CBE&date=2026-12-15` showed "No trains found for these choices." with "Show trains for Wed, 16 Dec"; choosing it changed the URL to `date=2026-12-16`, updated the date field and showed RN003. Clicking a home popular link for MS → MDU opened `date=2026-12-16` and showed RN001 and RN005.
- Tracking: opened train RN007 (`6fa223dc-38fe-499a-bd61-9104fc1a0618`), switched to **Show map**, and saw the MapLibre canvas with route line, three station markers/labels and the train marker after the worker URL fix. Switched to **Show 3D view** and saw its WebGL canvas and controls. No CSP or worker console errors were reported; the only console error was the expected anonymous-session `401` from `/api/v1/auth/refresh`.
- During these checks the missing `.mjs` JavaScript MIME type in nginx and MapLibre custom-marker positioning were found and fixed; the suite now covers the map worker setup and keyboard controls with a mocked MapLibre module.
- 20 December 2026 — the Street map layer had been showing OpenStreetMap's "Access blocked" tiles because `tile.openstreetmap.org` rejects general app usage. Switched it to OpenFreeMap vector styles (`liberty` in light, `dark` in dark) and updated the CSP and attribution. In Chromium, the street map rendered roads, place labels, route line and station markers in both themes; Satellite (Esri) and Minimal still worked; no requests went to `tile.openstreetmap.org`, and no CSP, tile or console errors occurred. `RouteMap.test.tsx` now asserts the provider styles and attribution.

## What is not covered yet

- Email delivery through a real mail provider (tests read emails instead of sending them).
- Sign-in lock-out timing and rate limits (logic written, not tested).
- Injection, XSS, CSRF and header checks (see `docs/SECURITY.md`).
- Automated Playwright end-to-end runs, cross-browser checks, and the service worker cache path. The 2D map, 3D tracking view and 3D hero were checked manually only in Chromium with WebGL, as recorded above.
- Manual assistive-technology testing (see `docs/ACCESSIBILITY.md`).
- Load and reliability testing: network drops, database outage, gateway timeouts under load (see `docs/PERFORMANCE.md`).
- Browser speech recognition and synthesis on real devices, and Tamil and Hindi voices.

## Rule

A feature is described as working only if one of these tests, or a recorded manual check, shows it. Record manual checks in the relevant document with the date.
