# Security report

This describes what is built and what has and has not been verified. **No penetration test, Burp Suite session or dependency scan has been run yet.** The table says which controls have automated tests that you can run.

## Controls

| Area | Control | Automated test |
|---|---|---|
| Passwords | BCrypt (cost 12), 10 to 72 characters with a letter and a number, never stored or logged in plain text | `AuthFlowIT` |
| Email links | One-time random links, hashed at rest, expiring; reset ends every existing session and clears lock-outs | `AccountFlowIT` |
| Sign-in | Generic error for wrong email or password, unknown emails cost the same time, lock-out for 15 minutes after 5 failures, rate limit per address on `/api/v1/auth/**` | `AuthFlowIT` (messages), lock-out not yet tested |
| Sessions | 15-minute access token in memory only; refresh token is a random value in an HttpOnly, SameSite=Strict cookie scoped to `/api/v1/auth`, stored hashed, rotated on every use; reuse of an old token ends the whole session | `AuthFlowIT` |
| Sensitive steps | Tatkal booking needs a five-minute proof from re-entering the password. The proof cannot be used to sign in, and a sign-in token cannot be used as proof | `JwtServiceTest`, `ExtrasFlowIT` |
| Authorization | Identity comes only from the verified token. Every query for a booking, payment, ticket, hold, plan or notification includes the owner; other people's records return 404 | `ReservationFlowIT`, `PaymentFlowIT`, `ExtrasFlowIT` |
| Roles | `/api/v1/admin/**`: GET for ADMIN or SUPPORT, every change for ADMIN only, enforced in `SecurityConfig`. Administrators cannot lock themselves out or remove their own role | `ExtrasFlowIT` |
| Injection | All SQL is parameterised. User text used in `LIKE` has wildcards removed. Bean Validation on every request body | Search and booking tests; no dedicated injection suite yet |
| XSS | React escapes output; no raw HTML from users. The only `dangerouslySetInnerHTML` is the QR image generated from a server-signed value. Strict Content-Security-Policy in nginx and on the API (no inline scripts; the pre-paint theme script is the external `/theme-init.js`; the MapLibre worker is a same-origin `.mjs` script) | Not tested |
| CSRF | Stateless bearer tokens. The only cookie is SameSite=Strict and scoped to the auth endpoints | Not tested |
| CORS | Allow-list from `ALLOWED_ORIGINS`; credentials allowed only for those origins | Not tested |
| Payments | Amount always read from the booking. Callbacks need a valid HMAC-SHA256 signature and the right amount. Each event id is processed once. Idempotency keys on payment start. A timeout is checked with the gateway before another payment is allowed | `PaymentFlowIT` |
| Money safety | A succeeded payment never confirms a booking whose seats were released; the payment is refunded instead | `PaymentFlowIT` |
| Seats | Row lock plus unique constraint. 40 simultaneous passengers for 17 seats | `SeatConcurrencyIT` |
| Tickets | QR codes carry a truncated HMAC signature so an invented code is recognisable | Signing tested through `PaymentFlowIT`; no scanner implemented |
| Logging | Passwords, tokens and card data are never passed to the audit log. Errors return a plain message, never a stack trace | Not reviewed |
| Offline data | Saved per signed-in person, only for a fixed list of endpoints, wiped on sign-out. Payment status and all changes are never saved | `offline.test.tsx` |
| Voice | Voice can only open pages and read information aloud, never book, pay, cancel or change details. Speech input needs explicit consent because browsers may send audio to their maker | `voice.test.tsx` |
| Headers | HSTS, no-referrer, frame denial, nosniff, CSP, permissions policy | Not tested |
| Secrets | From environment variables. `.env` is in `.gitignore`. A missing or short `JWT_SECRET` stops start-up | `JwtServiceTest` |

## Known limits and risks

- The sign-in rate limiter keeps counts in memory, so it works for one instance only. Use Redis before running more than one.
- The audit log records actions but is not tamper-proof. Ship it to separate storage for production.
- Email verification is offered but not required: a passenger can book without confirming their email. Decide whether to require it before real use.
- Reset and verification links are random, one-time, stored only as hashes, expire (60 minutes and 24 hours), and a reset ends all other sessions. The reset request answers the same whether or not the email has an account. Emails are sent through SMTP; use TLS with a real provider.
- Offline sign-in: when the app starts without a connection it trusts the saved session on that device so saved tickets can be shown. Passengers on shared devices should sign out, which wipes saved data.
- The sandbox gateway is part of the application. It must be turned off (`PAYMENT_SANDBOX_ENABLED=false`) wherever real money could be involved, and a real gateway integrated and reviewed first.
- Only the `PAYMENT_WEBHOOK_SECRET` default derives from `JWT_SECRET`. Set a separate value for anything real.
- The Docker images use Maven and npm dependencies without a vulnerability scan. Add `mvn dependency-check:check` and `npm audit` to your pipeline.

## Tests to run before any real use

1. Burp Suite against a local instance: IDOR on every `{id}` endpoint with two accounts, forced browsing to `/api/v1/admin/**`, token tampering, replaying refresh cookies, injection in every text parameter, header and CSP review.
2. Callback replay and tampering against `/api/v1/payments/webhook`.
3. Sign-in lock-out and rate-limit behaviour.
4. Dependency scans (Maven and npm) and container image scan.
5. Review of logs for personal data.

Record findings, dates and fixes in this file. Do not mark a control as tested unless a test or a recorded manual check exists.
