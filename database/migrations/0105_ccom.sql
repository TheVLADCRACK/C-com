-- C-com v2 : pages composées, fiche client (note, étiquettes), invitations d'équipe. Additif, sans perte.
ALTER TABLE ecom.pages ADD COLUMN IF NOT EXISTS sections jsonb NOT NULL DEFAULT '[]';

CREATE TABLE IF NOT EXISTS ecom.customers (
  store_id uuid NOT NULL REFERENCES ecom.stores (id) ON DELETE CASCADE,
  phone text NOT NULL,
  note text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (store_id, phone)
);

CREATE TABLE IF NOT EXISTS ecom.staff_invites (
  token_hash text PRIMARY KEY,
  email text NOT NULL,
  invited_by uuid REFERENCES ecom.staff (id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS staff_invites_open ON ecom.staff_invites (expires_at) WHERE used_at IS NULL;

UPDATE ecom.stores SET logo = '/logo.svg' WHERE logo IN ('/nerix-64.png', '/nerix.png');
UPDATE ecom.stores SET favicon = '/logo.svg' WHERE favicon IN ('/nerix-64.png', '/nerix.png');
