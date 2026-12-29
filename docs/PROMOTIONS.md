# Vendre : promotions, offres, fenêtres, avis, relances

## Promotions

Boutique › Promotions. Une promotion est automatique ou liée à un code. Elle prend une de ces formes :

| Forme | Exemple |
| --- | --- |
| Remise en % ou en FCFA | −15 % sur une catégorie |
| Livraison offerte | dès 20 000 FCFA |
| Pack à prix fixe | 2 tasses et 1 coupe pour 14 000 FCFA |
| Pack au choix | 3 articles au choix pour 10 000 FCFA |
| Prix dégressif | 2 pièces −20 %, 3 pièces −30 % |
| Achetés et offerts | 2 achetés, le 3e offert |
| Cadeau dès un montant | une bougie dès 60 000 FCFA |

Les offres s'affichent sur la fiche des produits concernés. Un produit peut aussi en proposer un autre, complémentaire : réglage sur sa fiche.

- **Conditions** : dates de début et de fin (heure de Douala), catégorie, achat minimum, nombre maximum, une fois par client (par numéro de téléphone).
- **Modèles** : vente flash, Black Friday, fêtes de fin d'année, Saint-Valentin, fête des mères, rentrée, bienvenue, livraison offerte. Les dates sont proposées, puis modifiables.
- **Affichage** : bandeau en haut de la boutique, compte à rebours, fenêtre (voir plus bas).
- **Pas de cumul** : la promotion la plus avantageuse pour le client s'applique seule.

Les règles sont dans `src/lib/promo.ts`, communes au navigateur et au serveur. Le serveur recalcule toujours (`src/server/orders.ts`) ; si le total diffère de celui affiché, la commande est refusée et le nouveau total est montré. Un code privé n'est jamais envoyé au navigateur : seuls les codes du bandeau ou de la fenêtre sont publics.

Une commande garde sa remise si la promotion est supprimée. Une commande modifiée la recalcule sur ses nouveaux articles. Une commande saisie par l'équipe ne reçoit pas de promotion automatique. Dans la boutique, le champ de code reste fermé derrière « J'ai un code promo » ; ce lien se retire dans Formulaire de commande.

Le compte à rebours suit la vraie date de fin. Il ne repart jamais à zéro.

## Fenêtres

Site › Fenêtres. Cinq modèles : bienvenue, code promo, email ou WhatsApp (avec code offert si souhaité), annonce avec image, compte à rebours d'une vraie promotion. Page et délai réglables. Une seule par visite, jamais pendant une commande, et pas deux fois la même en 7 jours. Les contacts recueillis sont listés et exportables sur la même page.

## Formulaire de commande

Site › Formulaire de commande : chaque champ est affiché ou non, obligatoire ou non. Prénom, nom, téléphone et ville restent toujours. Champs personnels possibles, libres ou à choix ; les réponses sont sur la commande.

## Bannières défilantes

Éditeur › Ajouter › Bannières défilantes : messages, icônes, mots géants, contour, bande inclinée, étiquettes, photos des produits, promotion en cours, vrais avis. Vitesse et sens réglables. Dans Style, la barre d'annonce peut défiler aussi : séparer les messages par « | ».

Elles s'arrêtent au survol et au clavier, et restent immobiles si le visiteur a réduit les animations (`src/components/store/marquee.tsx`).

## Avis

Le client dépose un avis depuis le suivi d'une commande **livrée**, un par produit. Sur une commande livrée, « Demander un avis » ouvre WhatsApp avec le lien personnel du client : étoiles, commentaire, photos facultatives. L'avis paraît aussitôt avec la mention « Achat vérifié » ; il peut être masqué dans Avis clients. La carte montre la photo du client ou une silhouette grise, son nom, le texte, puis l'image s'il y en a une. Le badge vérifié n'apparaît que sur un achat vérifié : un avis saisi par l'équipe ne l'a jamais (`src/components/store/review-card.tsx`). Les sections « Vrais avis » n'affichent que des avis publiés et disparaissent s'il n'y en a pas.

## Boutons de commande

Site › Boutons de commande, pour toute la boutique. Par défaut : panier, « Acheter maintenant » et WhatsApp.

- **Commande rapide** : « Commander » ouvre un formulaire court sur la fiche (prénom, nom, téléphone, ville, lieu de livraison), sans panier, payé à la livraison.
- **Commander sur WhatsApp** : la commande est d'abord enregistrée dans C-com, puis WhatsApp s'ouvre vers le numéro de la boutique avec le message rempli. Il faut un numéro WhatsApp dans Paramètres.
- Au moins un bouton reste actif. Sans panier, l'icône du panier et les boutons d'ajout disparaissent.
- **Copier une commande** : bouton dans la liste et sur la fiche d'une commande, même texte que WhatsApp (`orderText`, `src/lib/wa.ts`) ; « Envoyer sur WhatsApp » laisse choisir le destinataire.

## Relances et alertes

- **Retour en stock** : sur un article épuisé, le client laisse son numéro. Dès que l'article revient, l'équipe reçoit une alerte ; Relances ouvre le message WhatsApp prêt à envoyer. Rien ne part tout seul.
- **Notifications** : cloche › « Activer sur cet appareil », sur chaque téléphone ou ordinateur. Sur iPhone, ajouter d'abord C-com à l'écran d'accueil. Changer `TOKEN_SECRET` oblige à réactiver chaque appareil.

## Pays, monnaies et anglais

- Livraison › Pays livrés, puis un pays par ville. Le client voit les prix dans sa monnaie. FCFA d'Afrique centrale et de l'Ouest : même montant. Autres monnaies : cours public relu deux fois par jour, figé sur la commande ; un écart de plus de 30 % d'un coup est refusé.
- La comptabilité reste en FCFA. Hors zone FCFA, le paiement se fait à la livraison.
- Paramètres › version anglaise : bouton FR / EN dans la boutique. Les textes de C-com sont déjà traduits ; ceux de la boutique se traduisent dans Version anglaise ou sur chaque fiche. Un texte non traduit reste en français.

## Import de produits

Produits › Importer, fichier Excel (.xlsx) ou CSV, 2 000 lignes. Un contrôle s'affiche avant l'enregistrement. Une référence connue ne change que de prix ; le stock vient des achats et les photos s'ajoutent sur la fiche.

## Pages Contact

Éditeur › page Contact : 12 pages complètes, chacune avec un formulaire relié aux Messages.
