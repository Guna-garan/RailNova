# RailNova architecture

RailNova is a **modular monolith**: one Spring Boot application, one PostgreSQL database, and a React progressive web app. Modules have clear boundaries so they can be split later if measurements justify it.

```mermaid
flowchart LR
  B[Browser: React PWA<br/>service worker + IndexedDB] -->|HTTPS /api/v1| N[Nginx<br/>TLS, static files, headers]
  N --> A[Spring Boot application]
  A --> D[(PostgreSQL)]
  A -. provider interfaces .-> P1[Sandbox payments]
  A -. provider interfaces .-> P2[Tracking: keyed ingest + timetable fallback]
  A -. later .-> P3[Authorised official providers]
```

## Backend modules (`backend/src/main/java/com/railnova`)

| Module | Responsibility |
|---|---|
| `security`, `auth`, `user` | Sign-in, refresh-token rotation, roles, password re-confirmation, rate limiting |
| `station`, `train`, `search`, `schedule` | Reference data, search, nightly generation of 60 days of schedules and seat inventory |
| `reservation` | Seat holds, reserved bookings, Tatkal window, cancellation, expiry. The only code that changes seat state |
| `ticketing` | Unreserved and platform tickets, fare rules, digital tickets with signed QR codes |
| `payment` | Provider interface, sandbox gateway, signed callbacks, reconciliation, refunds |
| `fastpass` | Prepared Tatkal plans (preparation only) |
| `tracking` | Provider interface, keyed telemetry ingest into `live_train_positions`, official-first reads with a labelled timetable fallback, pure position calculator, live board |
| `notification` | In-app notifications and journey reminders |
| `admin` | Back-office reads and audited changes |
| `common`, `exception` | Audit log, references, one error format with plain-language messages |

## Rules that hold the system together

1. **The database is the authority for seats.** Every seat change locks the class's inventory row first. A unique constraint on `(inventory, seat)` makes double allocation impossible even if application code had a bug. Caches and the search page are only hints.
2. **Booking, inventory, payment and confirmation are separate states.** A successful payment never confirms a booking by itself. The booking is confirmed only if its seats or ticket can still be honoured; otherwise the money is refunded.
3. **Every retried action is safe.** Holds, bookings and payments take an `Idempotency-Key`; gateway events are processed once by their event id.
4. **Identity comes only from the verified token.** Every read or write of a booking, payment, ticket, plan or notification includes the owner in its query, and other people's records answer "not found".
5. **Money and fares are computed on the server** from stored routes and `fare_config`. The browser never sends an amount.
6. **Nothing is presented as more official than it is.** Bookings, payments and tracking carry "Prototype", "Sandbox" or "Simulation" labels all the way to the screen. Public tracking reads are read-only; positions arrive only through the key-checked ingest endpoint, and a missing fresh position is shown as a simulation rather than blanked out.

## Frontend (`frontend/src`)

React, TypeScript, Vite, Tailwind, React Router, TanStack Query (server data), Zustand (small client state), React Hook Form and Zod (forms).
`pages/` screens, `components/` shared parts, `services/` API calls, `store/` state, `i18n/` text in three languages, `voice/` speech, `offline/` saved information.
MapLibre is loaded only when someone opens the map, and Three.js only when they open the 3D tracking view or when the home hero can draw WebGL. The hero checks WebGL first and falls back to a static CSS train otherwise; its canvas is decorative and hidden from assistive technology. The MapLibre worker is imported with `?url`, emitted as a hashed `.mjs` asset, and registered with `setWorkerUrl`. Appearance defaults to the blue light theme; dark mode is an optional `theme-dark` class applied before paint by `/theme-init.js`, keeping inline scripts out of the strict CSP. Line reveals use a small local `IntersectionObserver` component that falls back to fully visible text when the API is absent, and the header's hover/focus nav pill is local measured-spring motion.

## Booking flow

```mermaid
sequenceDiagram
  participant P as Passenger
  participant API as RailNova API
  participant DB as PostgreSQL
  participant G as Gateway (sandbox)
  P->>API: hold seats (Idempotency-Key)
  API->>DB: lock inventory row, pick lowest free seats, store hold (10 minutes)
  P->>API: create booking from hold
  API->>DB: booking = PAYMENT_PENDING, fare recomputed on the server
  P->>API: start payment
  API->>G: initiate
  G-->>API: signed callback (or none)
  API->>DB: record event once, update payment
  alt booking can still be honoured
    API->>DB: allocate seats, booking = CONFIRMED, issue ticket
  else seats released or booking cancelled
    API->>DB: booking = REFUND_PENDING, refund, booking = REFUNDED
  end
```

## Scaling path

Start as one instance. When measurements show a need: Redis for rate limits and caches, a queue for notifications, more instances behind a load balancer, read replicas for search. The in-memory sign-in rate limiter is single-instance and must move to Redis before scaling out.
