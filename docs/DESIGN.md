# Design

Sobre et chaud, dans l'esprit d'Apple, de Shopify et de nerix.site. Ni bleu électrique, ni dégradé, ni effet « tech ».

## Outil

- **Couleurs** (variables dans `src/styles/platform.css`) : fond porcelaine `#f6f3f5`, encre `#121214`, cartes blanches. L'encre est l'accent : une seule action pleine par écran. Vert, ambre et rouge, assourdis, sont réservés aux états.
- **Clair et sombre** : suit l'appareil par défaut. Chacun choisit dans Paramètres › Apparence ou avec le bouton de la barre du haut ; le choix reste sur l'appareil (cookie `nx-theme`). Chaque couleur est déclarée une fois avec `light-dark(clair, sombre)`.
- **Son** : `public/sounds/notification-commande.mp3`, joué pour toute nouvelle notification dès que l'outil est ouvert, une seule fois par alerte même avec plusieurs onglets. Il se coupe dans la cloche. Outil fermé : le téléphone joue son propre son, un site ne peut pas en imposer un autre.
- **Application** : bandeau « Installer C-com » (`src/components/platform/install.tsx`), masqué pour 7 jours par « Plus tard », et bouton permanent dans le menu (au-dessus de la première rubrique sur mobile, au-dessus du profil sur ordinateur). Les deux disparaissent une fois l'application installée. `public/sw.js` garde sur l'appareil le code, les polices, le son et la page hors ligne, jamais une page ni une donnée client. Le cadre s'affiche avant la réponse de la base ; une page déjà vue se rouvre sans attendre pendant 30 s.
- **Typographie** : Plus Jakarta Sans, graisses 400 à 600, titres serrés. Chiffres à chasse fixe, alignés à droite. Libellés en casse de phrase.
- **Formes** : cartes à 18 px, boutons en pilule, filet fin et ombres légères. Jamais un cadre dans un cadre.
- **États** : squelette pendant le chargement, une phrase utile quand une liste est vide, suppression à l'écart avec confirmation.
- **Icônes** : Lucide. Ajouter un nom dans `scripts/lucide.mjs`, puis le relancer ; rien n'est chargé depuis l'extérieur.
- **Logo** : `public/logo.svg`, un « C » plié, d'une seule encre, qui s'inverse en sombre. Icônes d'application dans `public/icons/`.

### Formulaires (outil et boutiques)

- Une seule hauteur pour champs, listes, dates, fichiers et boutons : `--nx-control` (40 px, 46 px à la connexion) dans l'outil, `--control` (48 px) dans les boutiques. Ne jamais fixer une hauteur ailleurs.
- Même marge intérieure partout ; flèche des listes : `--nx-chevron`, `--chevron`.
- Cases et choix : 18 px (20 px en boutique), calés sur le bord gauche des champs et sur la première ligne du texte. L'aide d'une case (`.nx-check + small`) s'aligne sous son texte ; option dépendante : `.nx-check.sub`.
- Deux colonnes : alignées en haut (`.nx-form-grid`, `.sf-two`).
- Pages d'accès : formulaire au centre exact de la page, logo au-dessus sur le même axe.

## Boutiques

Chaque boutique a son style : 14 palettes sourdes ou couleurs libres, ambiance claire, contrastée ou sombre, titres modernes ou classiques, angles droits, doux ou ronds. Le tout se règle dans l'éditeur, onglet Style (`src/lib/tabula.ts`).
