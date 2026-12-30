# Déploiement

Le même code tourne sur Vercel (version 1) et sur Hostinger Node.js (version 2). Base, connexion et images restent sur Neon.

## Avant la première mise en ligne de la version 2

1. **Régler les paiements KPay en attente** : la nouvelle version ne sait plus les relire.
2. Créer un instantané de la base dans Neon.
3. Renseigner les variables de `.env.example` chez l'hébergeur, dont `ADMIN_EMAILS`, `APP_URL` et `CRON_SECRET`.
4. Appliquer les migrations : `npm run db:migrate`. Elles ajoutent des tables et des colonnes ; à faire **avant** de publier le code.
5. Publier, puis rendre leurs droits aux membres existants dans Équipe : seul le propriétaire en a au départ.

## Adresses des boutiques

`APP_URL` donne l'adresse de l'outil (`https://c-com.nerix.site`). Elle est lue **à la construction** : après un changement, reconstruire. `ROOT_DOMAIN` n'est utile que si l'hôte diffère de celui d'`APP_URL`.

| Adresse | Mise en place |
| --- | --- |
| `c-com.nerix.site/s/<boutique>` | Aucune : elle marche dès la création de la boutique et continue de marcher ensuite |
| Domaine ou sous-domaine (`maboutique.com`, `boutique.nerix.site`) | 1. L'ajouter comme domaine associé (alias) au site `c-com.nerix.site` chez Hostinger, avec son certificat. 2. Dans l'outil : boutique, Paramètres, « Domaine de la boutique » |

L'outil n'enregistre un domaine que s'il ouvre déjà C-com en https (il lit `/api/health`). Dès lors, tous les liens l'utilisent : plan du site, adresse canonique, campagnes, relances, demandes d'avis, retour de paiement. Un domaine ne sert qu'à une boutique, et n'ouvre jamais l'outil.

`<boutique>.<hôte de l'outil>` est reconnu aussi, si le DNS et le certificat existent. Un certificat générique (`*.c-com.nerix.site`) n'a pas été vérifié chez Hostinger.

Une boutique sans domaine partage l'origine de l'outil : ne lui installer un conteneur Google Tag Manager que si l'on maîtrise tout son contenu, ou lui donner son propre domaine.

## Changer le nom de la base Neon

Fait le 29 décembre 2026 (`ccom`). Le nom figure dans `DATABASE_URL` **et** dans `NEON_AUTH_BASE_URL` (`…/<base>/auth`). Trois effets :

1. L'ancien nom cesse de répondre aussitôt : changer les deux variables chez l'hébergeur et redéployer.
2. Neon détache la gestion de l'authentification (comptes intacts). La réactiver sur la même base la rattache, sans toucher aux comptes ni aux réglages.
3. Vérifier que l'adresse de l'outil est dans les domaines de confiance de Neon Auth, sinon la connexion est refusée (« Invalid origin »).

## Hostinger

Node.js 22.12 ou plus. Construction : `npm ci && npm run build`. Démarrage : `npm start`.

## Fonctionnement en continu

- Héberger près de la base, à Francfort : `vercel.json` l'impose sur Vercel (`fra1`) ; sur Hostinger, choisir un centre de données européen. Chaque page de l'outil fait plusieurs requêtes : la distance se paie à chacune.
- Appeler toutes les 5 minutes `GET /api/cron` avec l'en-tête `Authorization: Bearer <CRON_SECRET>` : relecture des paiements, contrôle des prestataires, cours des monnaies, alertes de retour en stock, notifications en attente, ménage. Le planificateur de Vercel n'est fréquent que sur une offre payante ; un planificateur externe ou celui de Hostinger convient. Sans planificateur, ces tâches ne partent qu'après une commande ou quand l'outil est ouvert.
- Boutiques publiques : lectures gardées une minute (`src/server/front.ts`), vidées à chaque action de l'équipe. Si la base ne répond plus, la dernière version connue reste affichée ; les commandes, elles, relisent toujours la base.
- `GET /api/health` : à surveiller par un service de disponibilité.
- Erreurs et état : console, Surveillance.

## Tests

- `npm run typecheck`, `npm test`, `npm run build`, `npm audit`.
- Recette dans le navigateur : `npm run dev` (`scripts/dev-recette.mjs`), sur la branche Neon de test. Jamais sur la base réelle.
- Les prestataires de paiement ne sont jamais appelés par les tests. Un bug corrigé ajoute un test.
