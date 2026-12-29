-- Conversations Telegram (comptes, groupes, canaux) qui reçoivent les alertes de la plateforme. Le jeton du bot reste dans l'environnement.
CREATE TABLE IF NOT EXISTS ecom.telegram_chats (
  id text PRIMARY KEY, -- identifiant donné par Telegram
  name text NOT NULL,
  type text NOT NULL CHECK (type IN ('private', 'group', 'channel')),
  linked_by text NOT NULL DEFAULT '', -- compte Telegram qui a fait la connexion : ses prochains canaux sont reconnus sans confirmation
  error text NOT NULL DEFAULT '', -- dernier envoi refusé
  created_at timestamptz NOT NULL DEFAULT now()
);
