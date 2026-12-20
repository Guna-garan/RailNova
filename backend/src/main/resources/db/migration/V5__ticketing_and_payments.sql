-- Prototype fare and validity rules. Kept in the database so an administrator can change them later.
CREATE TABLE fare_config (
  config_key   VARCHAR(60) PRIMARY KEY,
  config_value NUMERIC(10,2) NOT NULL,
  description  VARCHAR(200) NOT NULL
);
INSERT INTO fare_config (config_key, config_value, description) VALUES
 ('UNRESERVED_ORDINARY_PER_KM', 0.20, 'Unreserved ordinary fare per km (prototype)'),
 ('UNRESERVED_EXPRESS_PER_KM', 0.30, 'Unreserved express fare per km (prototype)'),
 ('UNRESERVED_MIN_FARE', 10, 'Minimum unreserved fare per passenger per trip'),
 ('UNRESERVED_VALIDITY_HOURS', 24, 'Single unreserved ticket validity from payment'),
 ('UNRESERVED_RETURN_VALIDITY_HOURS', 48, 'Return unreserved ticket validity from payment'),
 ('PLATFORM_FARE', 10, 'Platform ticket fare each'),
 ('PLATFORM_MAX_TICKETS', 4, 'Most platform tickets in one booking'),
 ('PLATFORM_VALIDITY_HOURS', 2, 'Platform ticket validity from payment'),
 ('CANCEL_CHARGE_PERCENT', 10, 'Cancellation charge on reserved tickets, percent of total'),
 ('PAYMENT_WINDOW_MINUTES', 15, 'Time allowed to pay once a payment is started');

ALTER TABLE bookings
  ADD COLUMN quantity     SMALLINT NOT NULL DEFAULT 1,
  ADD COLUMN category     VARCHAR(20),
  ADD COLUMN journey_kind VARCHAR(10);

-- The built-in sandbox gateway's own record of each transaction (what a real gateway would hold on its side).
CREATE TABLE sandbox_transactions (
  provider_reference VARCHAR(80) PRIMARY KEY,
  amount             NUMERIC(12,2) NOT NULL,
  outcome            VARCHAR(12) CHECK (outcome IN ('SUCCESS', 'FAILURE')),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX ux_payments_provider_ref ON payments (provider_reference) WHERE provider_reference IS NOT NULL;
CREATE INDEX ix_payments_pending ON payments (status, created_at);
CREATE INDEX ix_refunds_pending ON refunds (status, created_at);
