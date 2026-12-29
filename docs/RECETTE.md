# Recette du 29 décembre 2026

Faite sur la branche Neon de test, jamais sur la base réelle. La boutique « Maison Sawa » a été créée depuis zéro dans l'outil : thème, 9 produits, 10 achats, villes, livreurs, 20 commandes d'octobre à décembre 2026.

| Domaine | Vérifié |
| --- | --- |
| Commandes | Boutique et saisie, confirmation, livraison, remise, annulation, retour, modification avec promotion |
| Stock | Quantités après ventes, retour et pertes, sur 9 produits et un article acheté en deux lots |
| Comptabilité | CA, coût des ventes, livraison, publicité, charges, pertes, retrait, impôt, taxe : recalculés à part, écart nul à l'arrondi près |
| Promotions | Dates et codes invalides refusés, meilleure remise, limite et usage unique, pause, reprise, suppression |
| Offres | Pack, dégressif et cadeau commandés ; recalcul après modification d'une commande |
| Fenêtres et formulaire | Code, contact et compte à rebours affichés ; champ obligatoire et champ personnel |
| Avis | Lien WhatsApp, photos, publication directe, masquage, lien falsifié refusé |
| Pays et langue | Commandes livrées à Abidjan (FCFA) et préparées pour Lagos (NGN) ; parcours et suivi en anglais |
| Alertes et import | Retour en stock jusqu'au message WhatsApp ; import CSV enregistré, Excel contrôlé, fichier faux refusé |
| Droits | Un membre « commandes » n'ouvre que commandes, relances et avis, parmi 14 pages essayées |
| Relation client | Message, panier abandonné, segments, reversement d'un livreur, recherche |
| Affichage | 27 écrans de l'outil en clair et en sombre (contraste mesuré), 25 écrans à 390 px sans débordement |

Résultat 2026 au moment du contrôle détaillé (17 commandes) : CA 722 850 FCFA, bénéfice net 179 968 FCFA. Après la livraison de la commande 19 : CA 797 850 FCFA, soit bien 75 000 de plus.

## Défauts trouvés et corrigés

- Une section de promotion faisait échouer la page publique.
- Un client ayant commandé pouvait rester dans les paniers à relancer.
- Les ventes du jour manquaient dans le calcul des jours de stock.
- L'écran Modifier n'affichait pas la remise.
- Une livraison du jour était datée dans le futur.
- Après un premier avis, le formulaire sautait un produit de la commande.
- Le suivi refusait un numéro d'un autre pays que celui choisi dans la boutique.
- La fenêtre « L'un ou l'autre » exigeait à la fois le numéro et l'email.
- Textes peu lisibles en thème clair ou sombre.

## Non testé

Réception réelle d'une notification sur un appareil, offres « pack au choix » et « achetés et offerts » jusqu'à la commande dans le navigateur (calcul couvert par les tests), bon de commande en naira, paiement en ligne réel, envoi d'images vers le stockage de production, tâche planifiée chez l'hébergeur, téléphones physiques, son à l'oreille.
