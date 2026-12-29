-- Pays de livraison : chaque ville appartient à un pays, avec ses frais (toujours en FCFA).
ALTER TABLE ecom.cities ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'CM' CHECK (country ~ '^[A-Z]{2}$');
ALTER TABLE ecom.cities DROP CONSTRAINT IF EXISTS cities_store_id_name_key;
CREATE UNIQUE INDEX IF NOT EXISTS cities_country_name ON ecom.cities (store_id, country, lower(name));

-- Cours du jour : unités de la monnaie pour 1 FCFA.
CREATE TABLE IF NOT EXISTS ecom.rates (
  code text PRIMARY KEY CHECK (code ~ '^[A-Z]{3}$'),
  rate numeric(20, 10) NOT NULL CHECK (rate > 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Les montants d'une commande restent en FCFA ; la monnaie vue par le client et son cours sont figés.
ALTER TABLE ecom.orders ADD COLUMN IF NOT EXISTS country text NOT NULL DEFAULT 'CM';
ALTER TABLE ecom.orders ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'XAF';
ALTER TABLE ecom.orders ADD COLUMN IF NOT EXISTS rate numeric(20, 10) NOT NULL DEFAULT 1;

-- Anglais : traduction de chaque texte français de la boutique (sans traduction, le français reste affiché).
CREATE TABLE IF NOT EXISTS ecom.translations (
  store_id uuid NOT NULL REFERENCES ecom.stores ON DELETE CASCADE,
  key text NOT NULL, -- empreinte SHA-256 du texte français
  fr text NOT NULL,
  en text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (store_id, key)
);
