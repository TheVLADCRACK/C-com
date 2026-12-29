# C-com : plan de la version 2

Décidé le 28 décembre 2026. Remplace le nom « Nerix Ecom ». Ce document décrit ce qui change, dans l'ordre d'exécution.

## 1. Objectif

Une plateforme e-commerce multi-boutiques, avec CRM, dont les sites publics se construisent sans code à partir de la bibliothèque Tabula. Trois priorités, dans cet ordre : tout fonctionne, tout est simple, tout est rapide.

## 2. Stratégie

| Sujet | Décision | Raison |
| --- | --- | --- |
| Base technique | On garde Next.js, Neon (base, auth, stockage) et le moteur de calcul | Il fonctionne et il est testé ; le réécrire n'apporterait rien |
| Tabula | Copiée en entier dans `vendor/tabula-ecommerce/`, puis **compilée** en sections natives | C'est du PHP pour WooCommerce et Elementor : il ne peut pas s'exécuter ici. Ses 374 sections, 10 pages modèles, 130 classes et ses icônes sont des données réutilisables à 100 % |
| Dépendances | Aucune nouvelle | Sobriété, sécurité |
| Services payants | Aucun nouveau | Demande du propriétaire |
| Hébergement | Le même code tourne sur Vercel (v1) et sur Hostinger Node.js (v2) | Rien n'est propre à Vercel dans le code |

## 3. Système de design

Détail et version finale dans [DESIGN.md](DESIGN.md).

- **Marque** : « C » plié, d'une seule encre, tracé en SVG.
- **Couleurs** : porcelaine et encre, sans bleu électrique (demande du propriétaire) ; vert, ambre et rouge réservés aux états.
- **Typographie** : Plus Jakarta Sans, deux graisses (400, 600). Chiffres à chasse fixe, alignés à droite. Libellés en casse de phrase.
- **Surfaces** : cartes blanches, filet fin, plusieurs petites ombres. Plus de cadre dans un cadre.
- **États** : squelettes pendant le chargement, une seule action par écran vide, suppression à l'écart.
- **Clair et sombre** : suit le réglage de l'appareil, noir adouci.

## 4. Interfaces

### Coquille
```
┌ C-com ────────┬───────────────────────────────────────────────┐
│ [Boutique ▾]  │ Fil d'Ariane        [Rechercher ⌘K] [🔔] [VD] │
│ Accueil       ├───────────────────────────────────────────────┤
│ Commandes  3  │ Titre                        [Action unique]  │
│ Produits      │ Contenu                                       │
│ Clients       │                                               │
│ Boutique en ligne · Marketing · Finances · Réglages           │
└───────────────┴───────────────────────────────────────────────┘
```
Mobile : quatre onglets (Accueil, Commandes, Produits, Clients) et « Menu », qui ouvre le reste en feuille. Remplace la barre de 16 onglets à faire défiler.

### Écrans

| Écran | Ce qui change |
| --- | --- |
| Accueil boutique | D'abord ce qu'il y a à traiter, puis les chiffres, puis la tendance |
| Commandes | Recherche réelle, filtres par statut, sélection multiple avec actions (confirmer, archiver), pagination |
| Commande | Montant dû exact (« Payée » si réglée), lien vers le client |
| Produits | Recherche, filtres Actifs, Brouillons, Archivés, statut réel, image de remplacement, import CSV |
| Clients (CRM) | Segments calculés, recherche, export CSV, fiche client : historique, note, étiquettes, WhatsApp |
| Éditeur de site | Voir section 5 |
| Pages | Créer, supprimer, composer avec les mêmes sections que l'accueil |
| Articles | Statut réel (publié, brouillon, programmé) |
| Finances | Sélecteur d'année (précédente, suivante) |
| Équipe | Inviter par email, désactiver un accès |
| Réglages | Uniquement de vrais réglages ; le formulaire factice disparaît |

## 5. Éditeur de site (Tabula)

### Chaîne
```
vendor/tabula-ecommerce ──► scripts/tabula-build.mjs ──► src/tabula/library.json (arbre et CSS par section)
                                                     ├─► src/tabula/tabula.css   (130 classes, variables)
                                                     └─► public/tabula/          (aperçus, icônes)
```
Une section insérée devient une **copie modifiable** rangée dans la base. Le site public n'envoie que le HTML et le CSS des sections présentes : ni Elementor, ni jQuery, ni WordPress.

### Écran
```
┌ Page [Accueil ▾]   [Ordinateur | Mobile]     Annuler  Voir  Publier ┐
├──────────────┬──────────────────────────────────────────────────────┤
│ Sections     │                                                      │
│  Héros     ⋮ │        Aperçu réel du site                           │
│  Produits  ⋮ │        un clic sur un texte, une image ou un bouton  │
│ + Ajouter    │        ouvre son réglage à gauche                    │
│ Style        │                                                      │
└──────────────┴──────────────────────────────────────────────────────┘
```
- **Bibliothèque** : 374 sections avec aperçu, 17 catégories, recherche, filtre clair, sombre, photo.
- **Contenu** : textes, images (envoi vers le stockage Neon), liens, icônes ; masquer, dupliquer, supprimer un élément.
- **Synchronisation** : les sections produits, catégories, articles, contact et inscription lisent les vraies données de la boutique.
- **Style** : 14 palettes de Tabula ou couleurs libres, fond clair, contrasté ou sombre, arrondis, typographie.
- **Garde-fou** : les textes d'exemple de Tabula contiennent des avis et des chiffres inventés. Ils sont signalés dans l'éditeur et **bloquent la publication** tant qu'ils ne sont pas remplacés ou masqués.

### Créer un site
Nom, adresse, style, puis modèle : « Boutique complète » (accueil, à propos, contact, livraison, FAQ), « Essentiel » ou « Page vide ». Le site est créé en brouillon et l'éditeur s'ouvre dessus.

## 6. Données et serveur

Migration `0105_ccom.sql`, additive :

- `pages.sections` : composition des pages ;
- `customers` : note et étiquettes par téléphone et par boutique ;
- `staff_invites` : email invité, jeton haché, expiration ;
- index pour les listes et la recherche.

Chaque action garde la règle : session, permission, Zod strict, `store_id`, journal d'audit.

## 7. Bugs à corriger

1. Recherche globale, recherches de listes, export et import sans effet.
2. Aperçu impossible pour une boutique en brouillon (404).
3. Statuts faux : produits toujours « Actif », articles toujours « Publié ».
4. Commandes passées entre minuit et 1 h comptées la veille (UTC au lieu de Douala).
5. Années passées inaccessibles dès le 1er janvier 2027.
6. Produit sans image : image cassée.
7. Seuil de stock bas codé en dur.
8. Page « Réglages » factice, « Inviter » désactivé, badge « Aperçu » faux.
9. Indicateur ROAS affiché deux fois.
10. Vulnérabilité élevée dans `domutils`.

## 8. Performance

Squelettes sur chaque écran ; lectures en parallèle ; cache des données publiques, vidé à chaque modification ; images WebP, chargement différé ; CSS par section ; fichiers versionnés gardés un an ; saisies de recherche temporisées ; listes paginées ; interface optimiste sur les actions rapides.

## 9. Sécurité

Contenu de l'éditeur validé par un schéma strict (types d'éléments, classes, liens et images autorisés), jamais de HTML libre. Invitations à usage unique, hachées, qui expirent. Prix, stock et paiement recalculés côté serveur, comme avant. Aucun test sur la base de production.

## 10. Vérification

1. Types, tests unitaires, construction de production, `npm audit`.
2. Les 374 sections rendues automatiquement ; comparaison visuelle avec les aperçus de Tabula.
3. Chaque écran ouvert et chaque bouton actionné, sur ordinateur et mobile, sur la branche de test.
4. Relecture critique, corrections, nouveau passage.

## 11. Hors périmètre

Remboursement automatique, application mobile, plusieurs langues, rôles fins par boutique. Rien ne les empêche plus tard.
