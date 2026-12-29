# Déploiement

Le même code tourne sur Vercel (version 1) et sur Hostinger Node.js (version 2). Base, connexion et images restent sur Neon.

## Avant la première mise en ligne de la version 2

1. **Régler les paiements KPay en attente** : la nouvelle version ne sait plus les relire.
2. Créer un instantané de la base dans Neon.
3. Renseigner les variables de `.env.example` chez l'hébergeur, dont `ADMIN_EMAILS`, `ROOT_DOMAIN`, `APP_URL` et `CRON_SECRET`.
4. Appliquer les migrations : `npm run db:migrate`. Elles ajoutent des tables et des colonnes ; à faire **avant** de publier le code.
5. Publier, puis rendre leurs droits aux membres existants dans Équipe : seul le propriétaire en a au départ.

## Domaine

`ROOT_DOMAIN` est le domaine de l'outil (en production `c-com.nerix.site`, avec `APP_URL=https://c-com.nerix.site`) ; chaque boutique est à `<boutique>.<ROOT_DOMAIN>`. Il faut un enregistrement et un certificat génériques (`*.<ROOT_DOMAIN>`).

## Changer le nom de la base Neon

Essayé sur la branche de test : le nom figure dans `DATABASE_URL` **et** dans `NEON_AUTH_BASE_URL` (`…/<base>/auth`). Dès le renommage, l'ancien nom ne répond plus : changer les deux variables chez l'hébergeur et redéployer aussitôt.

## Hostinger

Node.js 22 ou plus. Construction : `npm ci && npm run build`. Démarrage : `npm start`. Vérifier avec le support que l'offre accepte un certificat générique avant de basculer le domaine.

## Fonctionnement en continu

- Héberger près de la base, à Francfort : `vercel.json` l'impose sur Vercel (`fra1`) ; sur Hostinger, choisir un centre de données européen. Chaque page de l'outil fait plusieurs requêtes : la distance se paie à chacune.
- Appeler toutes les 5 minutes `GET /api/cron` avec l'en-tête `Authorization: Bearer <CRON_SECRET>` : relecture des paiements, contrôle des prestataires, cours des monnaies, alertes de retour en stock, notifications en attente, ménage. Le planificateur de Vercel n'est fréquent que sur une offre payante ; un planificateur externe ou celui de Hostinger convient. Sans planificateur, ces tâches ne partent qu'après une commande ou quand l'outil est ouvert.
- Boutiques publiques : lectures gardées une minute (`src/server/front.ts`), vidées à chaque action de l'équipe. Si la base ne répond plus, la dernière version connue reste affichée ; les commandes, elles, relisent toujours la base.
- `GET /api/health` : à surveiller par un service de disponibilité.
- Erreurs et état : console, Surveillance.

## Tests

- `npm run typecheck`, `npm test`, `npm run build`, `npm audit`.
- Recette dans le navigateur : `node scripts/dev-recette.mjs`, sur la branche Neon de test. Jamais sur la base réelle.
- Les prestataires de paiement ne sont jamais appelés par les tests. Un bug corrigé ajoute un test.
