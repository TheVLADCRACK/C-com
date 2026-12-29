-- Notifications envoyées quand l'outil est fermé : un abonnement par appareil.
CREATE TABLE IF NOT EXISTS ecom.push_subscriptions (
  endpoint text PRIMARY KEY,
  staff_id uuid NOT NULL REFERENCES ecom.staff ON DELETE CASCADE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_staff ON ecom.push_subscriptions (staff_id);
ALTER TABLE ecom.notifications ADD COLUMN IF NOT EXISTS pushed boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS notifications_push ON ecom.notifications (created_at) WHERE NOT pushed;

-- « Me prévenir du retour en stock ».
CREATE TABLE IF NOT EXISTS ecom.stock_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES ecom.stores ON DELETE CASCADE,
  sku text NOT NULL,
  phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  notified_at timestamptz, -- l'équipe a été prévenue du retour en stock
  contacted_at timestamptz, -- le client a reçu son message
  UNIQUE (store_id, sku, phone)
);
