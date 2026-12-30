# C-com

Plateforme multi-boutiques (type Shopify) réservée au propriétaire et à son équipe. L'outil **C-com** crée, construit (éditeur de sections sans code) et gère des boutiques. Première boutique : **Energy Plus** (Cameroun, XAF, mobile d'abord, paiement à la livraison). Plan et décisions : [docs/README.md](docs/README.md).

## Stack

- Next.js 16 App Router, React 19, TypeScript strict, Zod 4 à toutes les frontières.
- PostgreSQL 18 sur Neon (projet `odd-tree-12471015`), requêtes SQL paramétrées via `@neondatabase/serverless` (`src/lib/db.ts`).
- Neon Auth (`@neon/auth`) pour l'outil. Neon Object Storage pour les médias : toute image envoyée passe par `storeImage` (`src/lib/storage.ts`), qui la convertit en WebP en trois largeurs. Paiement à la livraison et en ligne (SebPay, SasPay, GeniusPay, avec bascule automatique : docs/PAIEMENTS.md).
- Hébergement Vercel, puis Hostinger Node.js (docs/DEPLOIEMENT.md). Pas de Cloudflare.

## Architecture

- Boutiques publiques : `<hôte de l'outil>/s/<boutique>` dès la création, ou leur propre domaine (`settings.domain`), que `src/proxy.ts` réécrit vers `src/app/s/[store]/…`. Liens publics : toujours `storeUrl` (`src/lib/site.ts`). L'outil vit dans `src/app/(platform)/…`.
- Multi-boutique : toute donnée métier porte un `store_id` ; toute requête filtre par boutique ; toute action de l'outil vérifie la session **et** le rôle du membre sur la boutique.
- Données dans le schéma Postgres `ecom` de la base `ccom` (`database/migrations/`). **Aucune donnée de boutique dans le code ni dans `public/`** : produits, textes, logos et images viennent de la base et du stockage. Seuls les modèles communs à toutes les boutiques sont dans le code (bibliothèque Tabula, thèmes, pages de départ `src/data/pages.ts`). Lectures : `src/server/repo.ts` ; écritures : Server Actions `src/server/actions/*` (session + permission, Zod strict, store_id, audit_log).
- Droits : `src/lib/access.ts` (zones et boutiques). Pages composées avec la bibliothèque Tabula compilée (docs/EDITEUR.md).
- `src/server/*` : logique serveur (`import "server-only"`). `src/lib/*` : utilitaires (dont `finance.ts`, moteur de calcul testé). `src/components/{platform,store,ui}` : interface.
- Server Components par défaut ; Client Components seulement pour l'interactivité.

## Design

- Outil : porcelaine et encre, sobre, sans bleu électrique (docs/DESIGN.md). Plus Jakarta Sans, icônes Lucide, logo `public/logo.svg`.
- Boutiques : style réglé par boutique dans l'éditeur. Energy Plus : fond blanc, texte et boutons noirs, une pointe d'or, titres Plus Jakarta Sans, grandes photos sur fond clair, logo de la boutique comme favicon public.
- Couleurs et tailles uniquement via les variables CSS (`src/styles`).

## Règles absolues

- **Git** : jamais de commit, push, PR ni publication. Le propriétaire s'en charge.
- **Attribution** : aucune signature, aucune mention « généré par IA ».
- **Secrets** : `.env.local` uniquement (ignoré par Git), lus via `src/lib/env.ts`, jamais en `NEXT_PUBLIC_*`, jamais affichés.
- **Contenu** : aucune caractéristique, garantie ou promesse de santé sans source ; aucun avis, compteur ou « % vendu » fictif sur une boutique publique.
- **Sécurité** : session et permission vérifiées côté serveur dans chaque action ; Zod sur chaque entrée ; prix, stock et paiement toujours recalculés côté serveur ; webhooks de paiement vérifiés par HMAC sur le corps brut, puis relus chez le prestataire. Détails : `.claude/rules/security.md`.
- **Honnêteté** : ne jamais annoncer un test ou une opération qui n'a pas été exécuté.

## Commandes

`npm run dev` (base de test, sans clés de paiement) · `npm run build` · `npm run typecheck` · `npm test` · `npm run tabula` (recompile la bibliothèque) · `npm run db:migrate`

En local, une boutique s'ouvre sur `http://localhost:3000/s/<boutique>` et l'outil sur `http://localhost:3000`.
