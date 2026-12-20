# Database

PostgreSQL 16, schema managed by Flyway (`backend/src/main/resources/db/migration`, V1 to V8). Money is `NUMERIC(12,2)` in INR, times are UTC.

```mermaid
erDiagram
  users ||--o{ user_roles : has
  roles ||--o{ user_roles : grants
  users ||--o{ refresh_tokens : owns
  users ||--o{ passenger_profiles : saves
  users ||--|| user_accessibility_preferences : sets
  users ||--o{ bookings : makes
  users ||--o{ notifications : receives
  users ||--o{ fastpass_plans : prepares
  users ||--o{ audit_logs : acts
  trains ||--o{ routes : runs
  routes ||--o{ route_stations : visits
  stations ||--o{ route_stations : appears_in
  trains ||--o{ schedules : follows
  trains ||--o{ train_classes : offers
  travel_classes ||--o{ train_classes : used_by
  schedules ||--o{ journey_inventory : creates
  travel_classes ||--o{ journey_inventory : sold_as
  journey_inventory ||--o{ seat_holds : reserves
  journey_inventory ||--o{ seat_allocations : allocates
  bookings ||--o{ booking_passengers : includes
  booking_passengers ||--o| seat_allocations : sits_in
  bookings ||--o| tickets : produces
  bookings ||--o{ payments : paid_by
  payments ||--o{ payment_events : logs
  bookings ||--o{ cancellations : may_have
  cancellations ||--o| refunds : triggers
  payments ||--o{ refunds : returned_by
  schedules ||--o{ tracking_updates : reports
  schedules ||--o{ live_train_positions : receives
  schedules ||--o{ fastpass_plans : targets
```

## Constraints that carry correctness

| Constraint | Protects against |
|---|---|
| `seat_allocations (inventory_id, seat_number)` unique | Selling a seat twice |
| `seat_allocations (booking_passenger_id)` unique | One passenger holding two seats |
| `bookings (user_id, idempotency_key)` and `seat_holds (user_id, idempotency_key)` unique | Duplicate requests |
| `bookings (hold_id)` unique where the booking is live | Two bookings on one hold |
| `payments (booking_id, idempotency_key)`, `payments (provider_reference)` unique | Duplicate payments, including a key reused on a different booking |
| `payment_events (provider_event_id)` unique | Processing a gateway callback twice |
| `notifications (user_id, dedupe_key)` unique | Telling a passenger the same thing twice |
| `schedules (train_id, run_date)`, `journey_inventory (schedule, class, quota)` unique | Duplicate generation |
| Status columns have `CHECK` lists | Unknown states |

Indexes cover station and train name search (`varchar_pattern_ops`), route stops by station, schedules by date, bookings by user and time, pending payments, pending refunds, unread notifications, active seat holds by inventory, and telemetry by report time.

Prototype data: station codes and names are real. Trains `RN001` to `RN008`, their timings, seat counts and fares are samples and are labelled as such everywhere they are shown.
