# Deployment

## Requirements

Docker with Compose. For development without Docker: Java 21, Maven 3.9, Node 20 or newer, PostgreSQL 16.

## First run (Docker)

```bash
cp .env.example .env
# Edit .env: set DB_PASSWORD, JWT_SECRET (openssl rand -base64 48), and optionally ADMIN_EMAIL and ADMIN_PASSWORD.
docker compose up --build
```

Open http://localhost:8081. API documentation: http://localhost:8080/swagger-ui.html. If a database migration complains after you pull new code during development, `docker compose down -v` removes the local database (nothing real is stored in it) and starts clean.

To create the first administrator, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (10 to 72 characters) before the first start. Change that password after signing in; the setting only creates the account if it does not exist.

## Settings

| Variable | Meaning | Default |
|---|---|---|
| `DB_USER`, `DB_PASSWORD` | Database login | none, required |
| `JWT_SECRET` | Base64 value of at least 32 bytes. Signs sessions, re-confirmation proofs and QR codes | none, required |
| `ALLOWED_ORIGINS` | Browser origins allowed to call the API | localhost 8081 and 5173 |
| `COOKIE_SECURE` | `true` behind HTTPS, `false` only for plain http on localhost | `true` |
| `PAYMENT_SANDBOX_ENABLED` | Built-in sandbox gateway. **Must be `false` where real money could be involved** | `true` |
| `PAYMENT_WEBHOOK_SECRET` | Signs payment callbacks. Empty reuses a value derived from `JWT_SECRET` | empty |
| `TRACKING_PROVIDER` | `official` prefers positions pushed to `/api/v1/tracking/ingest`; `simulated` always projects from the timetable. Either way the UI labels a fallback as simulated | `official` |
| `TRACKING_INGEST_KEY` | Shared key for the telemetry ingest endpoint. Empty disables ingestion; the endpoint answers `INGEST_DISABLED` rather than accepting open writes | empty |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Create a first administrator | empty |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | Outgoing email for verification and password reset. Compose includes MailHog, which catches all mail at http://localhost:8025 | MailHog |
| `APP_BASE_URL` | Address used in email links | http://localhost:8081 |
| `DB_HOST_PORT`, `BACKEND_PORT` | Host ports. Change them if Windows reports a port as forbidden | 15432, 8080 |

## Development without Docker

```bash
docker compose up db                       # database only
cd backend && mvn spring-boot:run          # with DB_USER, DB_PASSWORD, JWT_SECRET, COOKIE_SECURE=false exported
cd frontend && npm install && npm run dev  # http://localhost:5173, proxies /api to the backend
```

## Frontend hosting notes

- Keep the supplied `frontend/nginx.conf`: its strict CSP has no `unsafe-inline`; the saved theme is applied before paint by the external `/theme-init.js`. It also includes `worker-src 'self' blob:` for the MapLibre worker, serves `.mjs` files with `application/javascript` (without that MIME type, module workers are rejected), and allows map tile/glyph origins `tiles.openfreemap.org` and `server.arcgisonline.com` in `img-src`/`connect-src`.
- `RouteMap` adds a `?v=` revision to the worker URL so a response cached by an older service worker with the wrong MIME type is bypassed. If you change worker serving or caching rules, bump that revision or the service worker cache name.
- Vite emits hashed asset names: cache `/assets/` and `.mjs` files for a year with immutable caching, but keep `/sw.js` and the manifest uncached as in the supplied config.

## Going further than a local demo

1. Put the frontend container (or any nginx) behind HTTPS and set `COOKIE_SECURE=true` and `ALLOWED_ORIGINS` to your real address.
2. Use a managed PostgreSQL with backups and tested restore. The schema is managed by Flyway; take a backup before every upgrade.
3. Do not publish the database or the backend port. Only the frontend (nginx) needs to be reachable.
4. Set strong, separate values for `JWT_SECRET` and `PAYMENT_WEBHOOK_SECRET`; keep them in a secrets store, not in files.
5. Replace the sandbox with a real gateway only after reviewing its accessibility and security, and set `PAYMENT_SANDBOX_ENABLED=false`.
6. Run the checks in `docs/SECURITY.md`, `docs/ACCESSIBILITY.md` and `docs/PERFORMANCE.md` and record the results.
7. Before running more than one backend instance, move the sign-in rate limiter to Redis.

## Backups and recovery

Database: nightly dump (`pg_dump`) plus point-in-time recovery if the host offers it. Seat inventory and bookings are the data that matter; schedules regenerate themselves.
