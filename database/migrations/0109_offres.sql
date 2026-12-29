-- Offres : pack à prix fixe, lot au choix, prix dégressif, X achetés + Y offerts, cadeau dès un montant.
ALTER TABLE ecom.promotions DROP CONSTRAINT IF EXISTS promotions_kind_check;
ALTER TABLE ecom.promotions ADD CONSTRAINT promotions_kind_check CHECK (kind IN ('percent', 'amount', 'shipping', 'pack', 'lot', 'tiers', 'bogo', 'gift'));
ALTER TABLE ecom.promotions ADD COLUMN IF NOT EXISTS config jsonb NOT NULL DEFAULT '{}'; -- réglage propre au modèle (src/lib/promo.ts)
-- Produit complémentaire proposé au panier (adresse du produit).
ALTER TABLE ecom.products ADD COLUMN IF NOT EXISTS companion text NOT NULL DEFAULT '';
