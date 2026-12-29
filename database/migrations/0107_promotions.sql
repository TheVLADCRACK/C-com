-- Promotions : code à saisir (code rempli) ou remise automatique (code vide), entre deux dates réelles.
CREATE TABLE IF NOT EXISTS ecom.promotions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES ecom.stores ON DELETE CASCADE,
  name text NOT NULL,
  code text,
  kind text NOT NULL CHECK (kind IN ('percent', 'amount', 'shipping')),
  value int NOT NULL DEFAULT 0 CHECK (value >= 0),
  category text NOT NULL DEFAULT '', -- chemin de catégorie ; vide : toute la boutique
  min_subtotal int NOT NULL DEFAULT 0,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz CHECK (ends_at > starts_at),
  max_uses int CHECK (max_uses > 0),
  once_per_customer boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  banner boolean NOT NULL DEFAULT false,
  popup boolean NOT NULL DEFAULT false,
  title text NOT NULL DEFAULT '',
  message text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (store_id, code)
);
ALTER TABLE ecom.orders ADD COLUMN IF NOT EXISTS promotion_id uuid REFERENCES ecom.promotions ON DELETE SET NULL;
ALTER TABLE ecom.orders ADD COLUMN IF NOT EXISTS promo text NOT NULL DEFAULT ''; -- nom gardé même si la promotion est supprimée
CREATE INDEX IF NOT EXISTS orders_promotion ON ecom.orders (promotion_id) WHERE promotion_id IS NOT NULL;

-- Avis laissé par le client depuis le suivi de sa commande : un seul par commande et par produit, relu avant publication.
ALTER TABLE ecom.reviews ADD COLUMN IF NOT EXISTS order_id uuid REFERENCES ecom.orders ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS reviews_order_product ON ecom.reviews (order_id, product_slug) WHERE order_id IS NOT NULL;
