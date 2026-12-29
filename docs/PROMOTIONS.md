# Promotions, bannières et avis

## Promotions

Boutique › Promotions. Une promotion est automatique ou liée à un code. Elle donne un pourcentage, un montant ou la livraison offerte.

- **Conditions** : dates de début et de fin (heure de Douala), catégorie, achat minimum, nombre maximum, une fois par client (par numéro de téléphone).
- **Modèles** : vente flash, Black Friday, fêtes de fin d'année, Saint-Valentin, fête des mères, rentrée, bienvenue, livraison offerte. Les dates sont proposées, puis modifiables.
- **Affichage** : bandeau en haut de la boutique, fenêtre d'annonce (après 6 secondes, une fois par visiteur, jamais pendant un achat), compte à rebours.
- **Pas de cumul** : la promotion la plus avantageuse pour le client s'applique seule.

Les règles sont dans `src/lib/promo.ts`, communes au navigateur et au serveur. Le serveur recalcule toujours (`src/server/orders.ts`) ; si le total diffère de celui affiché, la commande est refusée et le nouveau total est montré. Un code privé n'est jamais envoyé au navigateur : seuls les codes du bandeau ou de la fenêtre sont publics.

Une commande garde sa remise si la promotion est supprimée. Une commande modifiée la recalcule sur ses nouveaux articles. Une commande saisie par l'équipe ne reçoit pas de promotion automatique.

Le compte à rebours suit la vraie date de fin. Il ne repart jamais à zéro.

## Bannières défilantes

Éditeur › Ajouter › Bannières défilantes : messages, icônes, mots géants, contour, bande inclinée, étiquettes, photos des produits, promotion en cours, vrais avis. Vitesse et sens réglables. Dans Style, la barre d'annonce peut défiler aussi : séparer les messages par « | ».

Elles s'arrêtent au survol et au clavier, et restent immobiles si le visiteur a réduit les animations (`src/components/store/marquee.tsx`).

## Avis

Le client dépose un avis depuis le suivi d'une commande **livrée**, un par produit. L'avis attend une validation dans Avis clients. Les sections « Vrais avis » n'affichent que des avis publiés et disparaissent s'il n'y en a pas.

## Pages Contact

Éditeur › page Contact : 12 pages complètes, chacune avec un formulaire relié aux Messages.
