-- Prestataires de paiement : ordre d'essai, activation et pays, réglés depuis la console. Les clés restent dans l'environnement.
CREATE TABLE IF NOT EXISTS ecom.payment_providers (
  id text PRIMARY KEY,
  position int NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  countries text[] NOT NULL DEFAULT '{}', -- vide : tous les pays couverts par le prestataire
  -- Santé : un prestataire en panne est écarté jusqu'à down_until, puis essayé de nouveau.
  failures int NOT NULL DEFAULT 0,
  down_until timestamptz,
  last_ok_at timestamptz,
  last_error text NOT NULL DEFAULT '',
  last_error_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO ecom.payment_providers (id, position) VALUES ('sebpay', 1), ('saspay', 2), ('geniuspay', 3) ON CONFLICT DO NOTHING;

ALTER TABLE ecom.payments ALTER COLUMN provider DROP DEFAULT;
ALTER TABLE ecom.payments ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'CM';
ALTER TABLE ecom.payments ADD COLUMN IF NOT EXISTS error text;

-- Erreurs techniques regroupées par empreinte. Jamais de donnée client ni de secret.
CREATE TABLE IF NOT EXISTS ecom.app_errors (
  fingerprint text PRIMARY KEY,
  source text NOT NULL,
  message text NOT NULL,
  path text NOT NULL DEFAULT '',
  count int NOT NULL DEFAULT 1,
  first_at timestamptz NOT NULL DEFAULT now(),
  last_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
CREATE INDEX IF NOT EXISTS app_errors_open ON ecom.app_errors (last_at DESC) WHERE resolved_at IS NULL;
CREATE INDEX IF NOT EXISTS payments_recent ON ecom.payments (created_at DESC);

-- Dernier passage des tâches de fond (relecture des paiements, contrôle des prestataires, ménage).
CREATE TABLE IF NOT EXISTS ecom.system_state (key text PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), value jsonb NOT NULL DEFAULT '{}');

-- Droits des membres : zones autorisées et boutiques (NULL : toutes). Le propriétaire est défini par ADMIN_EMAILS, jamais en base.
ALTER TABLE ecom.staff ADD COLUMN IF NOT EXISTS areas text[] NOT NULL DEFAULT '{}';
ALTER TABLE ecom.staff ADD COLUMN IF NOT EXISTS store_ids uuid[];
ALTER TABLE ecom.staff_invites ADD COLUMN IF NOT EXISTS areas text[] NOT NULL DEFAULT '{}';
ALTER TABLE ecom.staff_invites ADD COLUMN IF NOT EXISTS store_ids uuid[];
