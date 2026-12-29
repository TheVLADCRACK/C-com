# Éditeur de site

## Bibliothèque Tabula

L'extension est copiée en entier dans `vendor/tabula-ecommerce/` (licence GPL 2.0 ou ultérieure). C'est du PHP pour WordPress : elle ne peut pas s'exécuter ici. `npm run tabula` la compile en sections natives :

- `src/tabula/library.json` : 374 sections, 17 catégories, modèles de pages ;
- `public/tabula/` : aperçus et icônes.

Relancer la commande seulement si le contenu de `vendor/` change. Le site public n'envoie que le HTML et le CSS des sections présentes.

## Créer une boutique

Boutiques › Nouvelle boutique : nom, adresse, style, modèle. La boutique naît en brouillon et l'éditeur s'ouvre. Un brouillon n'est visible que par l'équipe connectée.

## Composer

- Cliquer un texte, une image ou un bouton dans l'aperçu ouvre son réglage.
- Onglet Sections : ordre (glisser ou flèches), masquer, dupliquer, supprimer. Ajouter : recherche dans la bibliothèque. Style : couleurs, titres, angles.
- Les sections produits, catégories, articles, contact et inscription lisent les vraies données.
- **Textes d'exemple** : Tabula contient des avis, des prix et des promesses inventés. Ils sont comptés en haut de l'éditeur et bloquent la mise en ligne tant qu'ils ne sont pas remplacés, confirmés ou masqués.

Promotions, fenêtres, avis, bannières défilantes, version anglaise et pages Contact : [PROMOTIONS.md](PROMOTIONS.md). Ces sections prêtes sont dans `src/lib/ready.ts`.

La mise en ligne se fait dans Paramètres › Statut.
