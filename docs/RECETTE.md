# Recette du 29 décembre 2026

Faite sur la branche Neon de test, jamais sur la base réelle. La boutique « Maison Sawa » a été créée depuis zéro dans l'outil : thème, 9 produits, 10 achats, villes, livreurs, 17 commandes d'octobre à décembre 2026.

| Domaine | Vérifié |
| --- | --- |
| Commandes | Boutique et saisie, confirmation, livraison, remise, annulation, retour, modification avec promotion |
| Stock | Quantités après ventes, retour et pertes, sur 9 produits et un article acheté en deux lots |
| Comptabilité | CA, coût des ventes, livraison, publicité, charges, pertes, retrait, impôt, taxe : recalculés à part, écart nul à l'arrondi près |
| Promotions | Dates et codes invalides refusés, meilleure remise, limite et usage unique, pause, reprise, suppression |
| Avis | Achat vérifié, validation avant publication, pas de doublon |
| Relation client | Message, panier abandonné, segments, reversement d'un livreur, recherche |
| Affichage | 27 écrans de l'outil en clair et en sombre (contraste mesuré), 25 écrans à 390 px sans débordement |

Résultat 2026 de la boutique de test au moment du contrôle : CA 722 850 FCFA, bénéfice net 179 968 FCFA.

## Défauts trouvés et corrigés

- Une section de promotion faisait échouer la page publique.
- Un client ayant commandé pouvait rester dans les paniers à relancer.
- Les ventes du jour manquaient dans le calcul des jours de stock.
- L'écran Modifier n'affichait pas la remise.
- Une livraison du jour était datée dans le futur.
- Textes peu lisibles en thème clair ou sombre.

## Non testé

Paiement en ligne réel, envoi d'images vers le stockage de production, tâche planifiée chez l'hébergeur, téléphones physiques, son à l'oreille.
