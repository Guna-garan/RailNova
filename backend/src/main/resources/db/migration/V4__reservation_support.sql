-- Holds remember the journey segment so fares can be recomputed from the database, never from the client.
ALTER TABLE seat_holds
  ADD COLUMN from_station_id UUID REFERENCES stations(id),
  ADD COLUMN to_station_id   UUID REFERENCES stations(id);
CREATE INDEX ix_holds_user_status ON seat_holds (user_id, status);

ALTER TABLE bookings
  ADD COLUMN hold_id          UUID REFERENCES seat_holds(id),
  ADD COLUMN base_fare        NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN reservation_fee  NUMERIC(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN payment_deadline TIMESTAMPTZ;

-- One live booking per hold. Cancelled and failed bookings free the hold up again.
CREATE UNIQUE INDEX ux_bookings_live_hold ON bookings (hold_id)
  WHERE hold_id IS NOT NULL AND status NOT IN ('CANCELLED', 'FAILED');

ALTER TABLE booking_passengers ADD COLUMN position SMALLINT NOT NULL DEFAULT 0;
