# RailNova

One Journey. Infinite Possibilities.

A railway passenger platform: search, book, pay, track and manage journeys, designed for independent use with assistive technology.
React + TypeScript frontend, Spring Boot backend, PostgreSQL.

> **Prototype.** Timetables, seats, fares and train positions are samples. Payments use a sandbox with no real money.
> Official railway and payment integrations are not available to this project; the code is built so authorised providers can be added later.

## Quick start

```bash
cp .env.example .env     # set DB_PASSWORD and JWT_SECRET (openssl rand -base64 48)
docker compose up --build
```

Open http://localhost:8081. Details, settings and production notes are in `docs/DEPLOYMENT.md`.

## What is built

| Area | Status |
|---|---|
| Accounts: register, sign in and out, refresh-token rotation, roles, profile, saved accessibility settings | Done |
| Email verification and password reset | Done (emails go to MailHog in development at http://localhost:8025; a real mail provider is configured with `SMTP_*` settings) |
| Search: station autocomplete, train search, filters, timetables, IST-aware dates, next-day recovery for empty same-day results | Done |
| Reserved booking: seat holds, passengers, fare, booking, cancellation, safe seat allocation | Done |
| Unreserved and platform tickets | Done |
| Sandbox payments: signed callbacks, duplicate protection, reconciliation, refunds | Done (a real gateway is not connected) |
| Digital tickets with signed QR code and full text alternative | Done |
| FastPass and Tatkal: plans, countdown, password re-confirmation, Tatkal quota and charge | Done (preparation only, by design) |
| Tracking: live board, text view, 2D map, optional 3D view, keyed telemetry ingest with a clearly labelled timetable fallback | Done (no commercial feed is shipped; positions arrive through `POST /api/v1/tracking/ingest`; 2D map and 3D view checked in Chromium with WebGL) |
| Interface: blue brand tokens, light theme by default with optional dark theme, compact header with animated hover pill, line-by-line scroll reveals for headings and body copy, spotlight, 3D hero train with static fallback | Done |
| Help centre (`/help`): booking, payment, Tatkal, accessibility and tracking guidance with a working FAQ anchor | Done |
| Offline use: installable app, saved tickets and journeys with timestamps, clear on sign-out | Done |
| English, Tamil, Hindi; spoken announcements; voice assistant | Main screens only; Tamil and Hindi wording is a draft needing review |
| Notifications | In-app only; email notifications and push are not built (email is used only for verification and password reset) |
| Administration: overview, users, bookings, payments, trains and runs, stations, fares, audit, health | Done |

## Interface notes

- The home hero uses a procedural Three.js train loaded only when WebGL is available, with a static CSS train as the fallback; it is decorative and the same information is in the visible copy and live board. Headings reveal line by line on scroll via `IntersectionObserver`. Body copy does the same through `TextReveal`, which measures the rendered width, splits paragraphs into their real visual lines and re-splits after resize or font load, so the animation never changes where lines break. Both fall back to visible text when `IntersectionObserver` is unavailable or motion is reduced.
- The animated CTA button is adapted from Uiverse.io by nathAd17 (MIT); the credit is kept at the top of `frontend/src/components/UiverseButton.tsx`.
- The 2D tracking map uses MapLibre with OpenFreeMap vector street tiles (free, no API key, commercial use allowed, attribution shown) in light and dark styles, Esri World Imagery for Satellite and an offline Minimal view. OpenStreetMap's own tile server is not used because it blocks general app usage. The MapLibre worker is a hashed `.mjs` asset imported with `?url` and registered with `setWorkerUrl`; production nginx serves `.mjs` as JavaScript and CSP allows the worker and those tile origins.

## Documents

| File | Contents |
|---|---|
| `docs/ARCHITECTURE.md` | Modules, rules, booking flow, scaling path |
| `docs/DATABASE.md` | ER diagram and the constraints that protect correctness |
| `docs/SECURITY.md` | Controls, test coverage, known limits, tests still to run |
| `docs/ACCESSIBILITY.md` | What is built, automated checks, manual test protocol (not yet done) |
| `docs/PERFORMANCE.md` | Plan, how to measure, empty results table |
| `docs/TESTING.md` | Test inventory and what is not covered |
| `docs/DEPLOYMENT.md` | Settings, development, production notes |
| `docs/USER_GUIDE.md` | How to use RailNova |
| `loadtest/railnova-search.jmx` | JMeter plan (not yet run) |

API documentation is generated: http://localhost:8080/swagger-ui.html.

## Tests

```bash
cd frontend && npm test        # 110 tests in 17 files, run and passing
cd backend && mvn test         # 49 tests, not yet run by the author; the 34 integration tests need Docker running
```

## Honest status

Verified by running: the frontend type-check, production build and all 110 frontend tests (17 files), a clean backend Docker build and boot, Flyway migrations V1–V8 against PostgreSQL, `/actuator/health`, seat search for seeded runs, the public live board, and keyed telemetry ingest followed by official-mode tracking reads.
Also checked manually in Chromium against the Docker stack on 15 December 2026: the light-default home page and dark theme switch, the 3D hero train canvas, heading and body-copy reveals in both themes (including immediate visibility with reduced motion), popular journey links after 18:00 IST resolving to tomorrow, empty-search recovery from 15 to 16 December showing RN003, and the 2D map and 3D tracking view with WebGL (the map worker loaded after the nginx `.mjs` MIME fix; no CSP or worker errors). Re-checked the 2D map on 20 December 2026: OpenFreeMap street tiles, light/dark styles, Esri satellite and Minimal all rendered; no blocked OSM tile requests or console errors.
Not yet run: the backend integration tests, load tests, manual accessibility testing with real assistive technology, automated Playwright end-to-end runs, and cross-browser checks.
See `docs/TESTING.md`.

## Live positions

Set `TRACKING_INGEST_KEY` and `TRACKING_PROVIDER=official`, then push a position:

```bash
curl -X POST http://localhost:8080/api/v1/tracking/ingest \
  -H 'Content-Type: application/json' \
  -H "X-Tracking-Key: $TRACKING_INGEST_KEY" \
  -d '{"trainNumber":"RN001","runDate":"2026-12-13","latitude":11.9,"longitude":79.4,
       "delayMinutes":7,"atStation":false,"lastStationCode":"VM","nextStationCode":"TPJ"}'
```

The public `GET /api/v1/tracking/live` board and `GET /api/v1/tracking/{trainId}` then report the pushed position as `OFFICIAL` for ten minutes. With no fresh push, both fall back to a timetable projection and say so in `modeLabel` and `dataSource`; they never pretend the fallback is live railway data.
