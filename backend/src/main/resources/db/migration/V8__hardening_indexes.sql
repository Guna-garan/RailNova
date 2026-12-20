-- Indexes and constraints found during the production-hardening audit.

-- Seat availability and selection both probe active holds by inventory.
CREATE INDEX IF NOT EXISTS ix_holds_inventory ON seat_holds (inventory_id, status, expires_at);

-- Payment idempotency belongs to a booking, not the whole table. A key reused on
-- a different booking is a new payment, not a server error.
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_idempotency_key_key;
CREATE UNIQUE INDEX IF NOT EXISTS ux_payments_booking_idempotency ON payments (booking_id, idempotency_key);

-- Telemetry is pruned by age; this keeps the retention job cheap.
CREATE INDEX IF NOT EXISTS ix_live_positions_reported ON live_train_positions (reported_at);

-- The tracking trail is written only by the ingest path, at most once a minute per run.
