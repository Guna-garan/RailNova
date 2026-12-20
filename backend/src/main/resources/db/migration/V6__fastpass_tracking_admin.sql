-- FastPass: a prepared Tatkal journey. It only stores choices; nothing is booked or charged until the passenger confirms each step.
CREATE TABLE fastpass_plans (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  schedule_id     UUID NOT NULL REFERENCES schedules(id),
  travel_class_id UUID NOT NULL REFERENCES travel_classes(id),
  from_station_id UUID NOT NULL REFERENCES stations(id),
  to_station_id   UUID NOT NULL REFERENCES stations(id),
  quota           VARCHAR(20) NOT NULL DEFAULT 'TATKAL' CHECK (quota IN ('TATKAL')),
  passengers      JSONB NOT NULL,
  payment_ready   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_fastpass_user ON fastpass_plans (user_id, created_at DESC);

INSERT INTO fare_config (config_key, config_value, description) VALUES
 ('TATKAL_OPEN_HOUR_AC', 10, 'Hour (India time) Tatkal opens, the day before travel, for AC classes (prototype)'),
 ('TATKAL_OPEN_HOUR_NON_AC', 11, 'Hour (India time) Tatkal opens, the day before travel, for non-AC classes (prototype)'),
 ('TATKAL_CHARGE_PERCENT', 15, 'Tatkal charge, percent of base fare (prototype)');

CREATE INDEX ix_notifications_user ON notifications (user_id, read_at, created_at DESC);
CREATE INDEX ix_audit_actor ON audit_logs (actor_id, created_at DESC);
