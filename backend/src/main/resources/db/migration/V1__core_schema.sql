-- RailNova core schema. Money is NUMERIC(12,2) in INR. All timestamps are UTC.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Accounts ---------------------------------------------------------------
CREATE TABLE roles (
  id   SMALLINT PRIMARY KEY,
  name VARCHAR(20) NOT NULL UNIQUE CHECK (name IN ('PASSENGER','ADMIN','SUPPORT'))
);

CREATE TABLE users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email           VARCHAR(254) NOT NULL,
  password_hash   VARCHAR(100) NOT NULL,
  full_name       VARCHAR(120) NOT NULL,
  phone           VARCHAR(20),
  email_verified  BOOLEAN NOT NULL DEFAULT FALSE,
  enabled         BOOLEAN NOT NULL DEFAULT TRUE,
  failed_attempts INT NOT NULL DEFAULT 0,
  locked_until    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX ux_users_email ON users (lower(email));

CREATE TABLE user_roles (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id SMALLINT NOT NULL REFERENCES roles(id),
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE refresh_tokens (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  family_id   UUID NOT NULL,
  token_hash  VARCHAR(64) NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL,
  revoked_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_agent  VARCHAR(255)
);
CREATE INDEX ix_refresh_user ON refresh_tokens (user_id);
CREATE INDEX ix_refresh_family ON refresh_tokens (family_id);

CREATE TABLE email_verification_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ
);

CREATE TABLE password_reset_tokens (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(64) NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at    TIMESTAMPTZ
);

CREATE TABLE passenger_profiles (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  full_name        VARCHAR(120) NOT NULL,
  age              SMALLINT NOT NULL CHECK (age BETWEEN 0 AND 120),
  gender           VARCHAR(20),
  berth_preference VARCHAR(20),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_passenger_user ON passenger_profiles (user_id);

CREATE TABLE user_accessibility_preferences (
  user_id            UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  screen_reader_mode BOOLEAN NOT NULL DEFAULT FALSE,
  voice_guidance     BOOLEAN NOT NULL DEFAULT FALSE,
  text_to_speech     BOOLEAN NOT NULL DEFAULT FALSE,
  high_contrast      BOOLEAN NOT NULL DEFAULT FALSE,
  large_text         BOOLEAN NOT NULL DEFAULT FALSE,
  reduced_motion     BOOLEAN NOT NULL DEFAULT FALSE,
  language           VARCHAR(5) NOT NULL DEFAULT 'en' CHECK (language IN ('en','ta','hi')),
  speech_rate        NUMERIC(3,1) NOT NULL DEFAULT 1.0 CHECK (speech_rate BETWEEN 0.5 AND 2.0)
);

-- Network ----------------------------------------------------------------
CREATE TABLE stations (
  id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code      VARCHAR(10) NOT NULL UNIQUE,
  name      VARCHAR(120) NOT NULL,
  state     VARCHAR(60),
  latitude  NUMERIC(9,6),
  longitude NUMERIC(9,6)
);
CREATE INDEX ix_stations_name ON stations (lower(name) varchar_pattern_ops);

CREATE TABLE trains (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  number     VARCHAR(10) NOT NULL UNIQUE,
  name       VARCHAR(120) NOT NULL,
  train_type VARCHAR(30),
  active     BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX ix_trains_name ON trains (lower(name) varchar_pattern_ops);

CREATE TABLE routes (
  id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  train_id UUID NOT NULL REFERENCES trains(id) ON DELETE CASCADE,
  name     VARCHAR(120) NOT NULL
);

CREATE TABLE route_stations (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id       UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  station_id     UUID NOT NULL REFERENCES stations(id),
  stop_order     INT NOT NULL CHECK (stop_order >= 1),
  arrival_time   TIME,
  departure_time TIME,
  day_offset     SMALLINT NOT NULL DEFAULT 0,
  distance_km    NUMERIC(7,1) NOT NULL DEFAULT 0,
  UNIQUE (route_id, stop_order),
  UNIQUE (route_id, station_id)
);
CREATE INDEX ix_route_stations_station ON route_stations (station_id);

CREATE TABLE schedules (
  id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  train_id UUID NOT NULL REFERENCES trains(id) ON DELETE CASCADE,
  route_id UUID NOT NULL REFERENCES routes(id),
  run_date DATE NOT NULL,
  status   VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED' CHECK (status IN ('SCHEDULED','RUNNING','COMPLETED','CANCELLED')),
  UNIQUE (train_id, run_date)
);
CREATE INDEX ix_schedules_date ON schedules (run_date);

CREATE TABLE travel_classes (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code             VARCHAR(5) NOT NULL UNIQUE,
  name             VARCHAR(60) NOT NULL,
  fare_per_km      NUMERIC(6,3) NOT NULL CHECK (fare_per_km >= 0),
  reservation_fee  NUMERIC(8,2) NOT NULL DEFAULT 0
);

-- Inventory: authoritative seat supply --------------------------------------
CREATE TABLE journey_inventory (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id     UUID NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  travel_class_id UUID NOT NULL REFERENCES travel_classes(id),
  quota           VARCHAR(20) NOT NULL DEFAULT 'GENERAL' CHECK (quota IN ('GENERAL','TATKAL','PREMIUM_TATKAL')),
  total_seats     INT NOT NULL CHECK (total_seats >= 0),
  version         BIGINT NOT NULL DEFAULT 0,
  UNIQUE (schedule_id, travel_class_id, quota)
);

CREATE TABLE seat_holds (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id      UUID NOT NULL REFERENCES journey_inventory(id),
  user_id           UUID NOT NULL REFERENCES users(id),
  seat_numbers      INT[] NOT NULL,
  status            VARCHAR(12) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','CONVERTED','EXPIRED','RELEASED')),
  expires_at        TIMESTAMPTZ NOT NULL,
  idempotency_key   VARCHAR(64) NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX ix_holds_expiry ON seat_holds (status, expires_at);

-- Bookings ---------------------------------------------------------------
CREATE TABLE bookings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference       VARCHAR(24) NOT NULL UNIQUE,
  user_id         UUID NOT NULL REFERENCES users(id),
  booking_type    VARCHAR(12) NOT NULL CHECK (booking_type IN ('RESERVED','UNRESERVED','PLATFORM')),
  status          VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN
                   ('DRAFT','PENDING','PAYMENT_PENDING','CONFIRMED','WAITLISTED','FAILED','CANCELLED','REFUND_PENDING','REFUNDED')),
  mode            VARCHAR(10) NOT NULL DEFAULT 'PROTOTYPE' CHECK (mode IN ('PROTOTYPE','OFFICIAL')),
  schedule_id     UUID REFERENCES schedules(id),
  travel_class_id UUID REFERENCES travel_classes(id),
  from_station_id UUID REFERENCES stations(id),
  to_station_id   UUID REFERENCES stations(id),
  journey_date    DATE,
  total_amount    NUMERIC(12,2) NOT NULL CHECK (total_amount >= 0),
  currency        CHAR(3) NOT NULL DEFAULT 'INR',
  idempotency_key VARCHAR(64) NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, idempotency_key)
);
CREATE INDEX ix_bookings_user ON bookings (user_id, created_at DESC);

CREATE TABLE booking_passengers (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id       UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  full_name        VARCHAR(120) NOT NULL,
  age              SMALLINT NOT NULL CHECK (age BETWEEN 0 AND 120),
  gender           VARCHAR(20),
  berth_preference VARCHAR(20),
  seat_status      VARCHAR(12) NOT NULL DEFAULT 'PENDING' CHECK (seat_status IN ('PENDING','ALLOCATED','WAITLISTED','CANCELLED')),
  seat_number      INT
);
CREATE INDEX ix_booking_passengers_booking ON booking_passengers (booking_id);

-- A seat can belong to at most one active allocation. Enforced by the database.
CREATE TABLE seat_allocations (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id         UUID NOT NULL REFERENCES journey_inventory(id),
  seat_number          INT NOT NULL CHECK (seat_number >= 1),
  booking_passenger_id UUID NOT NULL UNIQUE REFERENCES booking_passengers(id),
  allocated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (inventory_id, seat_number)
);

CREATE TABLE tickets (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id    UUID NOT NULL UNIQUE REFERENCES bookings(id),
  ticket_number VARCHAR(24) NOT NULL UNIQUE,
  qr_payload    VARCHAR(512) NOT NULL,
  valid_from    TIMESTAMPTZ,
  valid_until   TIMESTAMPTZ,
  issued_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Payments ---------------------------------------------------------------
CREATE TABLE payments (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id         UUID NOT NULL REFERENCES bookings(id),
  provider           VARCHAR(30) NOT NULL,
  mode               VARCHAR(10) NOT NULL DEFAULT 'SANDBOX' CHECK (mode IN ('SANDBOX','LIVE')),
  provider_reference VARCHAR(80),
  amount             NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  currency           CHAR(3) NOT NULL DEFAULT 'INR',
  status             VARCHAR(14) NOT NULL DEFAULT 'INITIATED' CHECK (status IN
                      ('INITIATED','PENDING','SUCCEEDED','FAILED','TIMED_OUT','REFUNDED')),
  idempotency_key    VARCHAR(64) NOT NULL UNIQUE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_payments_booking ON payments (booking_id);

CREATE TABLE payment_events (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id        UUID NOT NULL REFERENCES payments(id),
  provider_event_id VARCHAR(80) NOT NULL UNIQUE,
  event_type        VARCHAR(40) NOT NULL,
  payload           JSONB,
  received_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE cancellations (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id   UUID NOT NULL REFERENCES bookings(id),
  reason       VARCHAR(255),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE refunds (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cancellation_id    UUID NOT NULL REFERENCES cancellations(id),
  payment_id         UUID NOT NULL REFERENCES payments(id),
  amount             NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  status             VARCHAR(12) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','COMPLETED','FAILED')),
  provider_reference VARCHAR(80),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Tracking, notifications, saved items, audit -------------------------------
CREATE TABLE tracking_updates (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id     UUID NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  last_station_id UUID REFERENCES stations(id),
  next_station_id UUID REFERENCES stations(id),
  delay_minutes   INT NOT NULL DEFAULT 0,
  latitude        NUMERIC(9,6),
  longitude       NUMERIC(9,6),
  source          VARCHAR(10) NOT NULL CHECK (source IN ('OFFICIAL','SIMULATED')),
  reported_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_tracking_schedule ON tracking_updates (schedule_id, reported_at DESC);

CREATE TABLE notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       VARCHAR(30) NOT NULL,
  title      VARCHAR(120) NOT NULL,
  body       VARCHAR(500) NOT NULL,
  dedupe_key VARCHAR(80) NOT NULL,
  read_at    TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, dedupe_key)
);

CREATE TABLE saved_journeys (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_station_id UUID NOT NULL REFERENCES stations(id),
  to_station_id   UUID NOT NULL REFERENCES stations(id),
  train_id        UUID REFERENCES trains(id),
  label           VARCHAR(60),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_saved_journeys_user ON saved_journeys (user_id);

CREATE TABLE audit_logs (
  id          BIGSERIAL PRIMARY KEY,
  actor_id    UUID,
  action      VARCHAR(60) NOT NULL,
  entity_type VARCHAR(40),
  entity_id   VARCHAR(64),
  detail      JSONB,
  ip_address  VARCHAR(45),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_audit_created ON audit_logs (created_at DESC);
