-- Live telemetry: positions reported by an authorised operator feed or an
-- onboard device. The tracking screens read the newest fresh row per run and
-- fall back to the clearly-labelled timetable projection when none exists.
CREATE TABLE live_train_positions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schedule_id      UUID NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  latitude         NUMERIC(9,6) NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude        NUMERIC(9,6) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  delay_minutes    INTEGER NOT NULL DEFAULT 0 CHECK (delay_minutes BETWEEN 0 AND 720),
  at_station       BOOLEAN NOT NULL DEFAULT FALSE,
  last_station_id  UUID REFERENCES stations(id),
  next_station_id  UUID REFERENCES stations(id),
  source           VARCHAR(40) NOT NULL DEFAULT 'OFFICIAL',
  reported_at      TIMESTAMPTZ NOT NULL,
  received_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ix_live_positions_schedule ON live_train_positions (schedule_id, reported_at DESC);
CREATE INDEX ix_live_positions_recent ON live_train_positions (reported_at DESC);
