# Sécurité

## Accès

- **Propriétaire** : emails de `ADMIN_EMAILS`, dans l'environnement seulement. Il a tous les droits et ne peut pas être retiré depuis l'outil.
- **Équipe** : invitée par le propriétaire (lien à usage unique, haché, qui expire). Chaque membre reçoit des zones et des boutiques ; sans droit accordé, il ne voit rien.
- Chaque page appelle `requireArea`, chaque action `requirePermission` ou `requireOwner`. Masquer un bouton ne protège rien.

## Contrôles

| Risque | Contrôle |
| --- | --- |
| Entrées falsifiées | Zod strict ; prix, frais, stock et montants recalculés côté serveur |
| Injection SQL | Requêtes paramétrées uniquement (`src/lib/db.ts`) |
| XSS | Rendu React ; Markdown assaini par liste blanche ; contenu de l'éditeur validé par schéma, jamais de HTML libre |
| Accès à une commande | Jeton signé, ou numéro et téléphone |
| Remise falsifiée | Promotion relue et recalculée dans la transaction ; codes privés jamais envoyés au navigateur ; 20 essais par heure et par adresse |
| Faux avis | Lien signé, commande livrée exigée, un avis par produit, masquage par l'équipe |
| Faux webhook | HMAC en temps constant sur le corps brut, puis relecture chez le prestataire |
| Abus | Limites sur connexion, inscription, commande, paiement, suivi, recherche, contact, avis, alerte de stock, abonnement |
| Notifications | Contenu chiffré de bout en bout vers l'appareil ; envoyées aux seuls membres qui gèrent les commandes de la boutique |
| Import de produits | Zod sur chaque ligne, 5 Mo, 2 000 lignes, aucune écriture avant confirmation |
| Fichiers | Signature binaire, 10 Mo, ré-encodage, EXIF retirées |
| Exports | Cellules protégées contre l'injection de formules |
| Traçabilité | `audit_log` pour chaque action sensible ; erreurs regroupées dans Surveillance, sans donnée client |

## Risques restants

- Un avis client paraît sans relecture : le contrôle se fait après coup.
- Pas de second facteur à la connexion (non proposé par Neon Auth au moment du choix).
- Pas de politique CSP : les pixels publicitaires l'obligeraient à être large.
- Pas de pare-feu dédié ; seules les limites applicatives protègent d'un afflux.
- Loi camerounaise n° 2024/017 sur les données personnelles et textes légaux des boutiques : à faire relire par un juriste.
