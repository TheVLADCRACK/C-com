-- Formulaire de commande modulable : réponses aux champs ajoutés par le commerçant, dans l'ordre affiché.
ALTER TABLE ecom.orders ADD COLUMN IF NOT EXISTS extra jsonb NOT NULL DEFAULT '[]'; -- [{ "label": "Taille", "value": "M" }]

-- Fenêtres (pop-ups) : cinq modèles, une seule par visite et par visiteur.
CREATE TABLE IF NOT EXISTS ecom.popups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES ecom.stores ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('bienvenue', 'code', 'contact', 'annonce', 'rebours')),
  name text NOT NULL,
  active boolean NOT NULL DEFAULT false,
  promotion_id uuid REFERENCES ecom.promotions ON DELETE CASCADE, -- code et compte à rebours : ceux d'une vraie promotion
  page text NOT NULL DEFAULT 'toutes' CHECK (page IN ('toutes', 'accueil', 'shop', 'produit')),
  delay int NOT NULL DEFAULT 6 CHECK (delay BETWEEN 0 AND 120), -- secondes
  title text NOT NULL,
  message text NOT NULL DEFAULT '',
  image text NOT NULL DEFAULT '',
  button text NOT NULL DEFAULT '',
  href text NOT NULL DEFAULT '/shop',
  ask text NOT NULL DEFAULT 'whatsapp' CHECK (ask IN ('whatsapp', 'email', 'deux')),
  ask_name boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS popups_store ON ecom.popups (store_id);
-- Les promotions qui avaient une fenêtre la gardent, sous la nouvelle forme.
INSERT INTO ecom.popups (store_id, kind, name, active, promotion_id, title, message, button)
SELECT p.store_id, CASE WHEN p.code IS NULL THEN 'rebours' ELSE 'code' END, p.name, true, p.id, coalesce(nullif(p.title, ''), p.name), p.message, 'Voir les produits'
FROM ecom.promotions p WHERE p.popup AND NOT EXISTS (SELECT 1 FROM ecom.popups x WHERE x.promotion_id = p.id);

-- Inscrits : WhatsApp ou email.
ALTER TABLE ecom.subscribers ALTER COLUMN phone DROP NOT NULL;
ALTER TABLE ecom.subscribers ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE ecom.subscribers ADD COLUMN IF NOT EXISTS name text NOT NULL DEFAULT '';
ALTER TABLE ecom.subscribers ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS subscribers_email ON ecom.subscribers (store_id, email) WHERE email IS NOT NULL;

-- Avis par lien personnel : photo de profil facultative.
ALTER TABLE ecom.reviews ADD COLUMN IF NOT EXISTS avatar text;
