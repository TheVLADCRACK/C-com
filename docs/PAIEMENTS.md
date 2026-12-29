# Paiements

Paiement à la livraison, toujours proposé, et paiement en ligne (Mobile Money, carte) par trois prestataires : SebPay, SasPay, GeniusPay. Sans clé, un prestataire est ignoré ; sans aucun prestataire, seule la livraison est proposée. KPay a été retiré.

## Bascule automatique

1. Le client choisit pays et moyen ; il est envoyé sur la page du prestataire (ces pages refusent d'être affichées dans la nôtre).
2. Les prestataires sont essayés dans l'ordre de la console. Si l'un ne répond pas ou refuse, le suivant prend le relais dans le même appel. Le client ne voit rien.
3. Un prestataire en panne est écarté pour une durée croissante, puis réessayé. Un contrôle de fond repère pannes et retours à la normale.
4. Si tous échouent, la commande est gardée, à régler à la livraison.

**Limite** : la bascule agit à l'ouverture du paiement. Une panne survenue quand le client est déjà sur la page du prestataire n'est pas invisible ; il peut relancer le paiement depuis sa commande.

Un paiement n'est accepté qu'après relecture chez le prestataire et contrôle du montant. Le retour du navigateur ou un webhook seul ne valide rien.

## Mise en service

1. Copier les clés dans l'environnement (`.env.local`, ou variables de l'hébergeur). Elles ne sont jamais en base ni affichées.
2. Déclarer l'adresse de webhook chez le prestataire, puis copier le secret qu'il donne.
3. Console › Paiements : régler l'ordre, l'activation et les pays, puis « Tester ».
4. Faire un vrai petit paiement avant d'ouvrir au public.

| Prestataire | Variables | Webhook |
| --- | --- | --- |
| SebPay | `SEBPAY_PUBLIC_KEY`, `SEBPAY_SECRET_KEY`, `SEBPAY_WEBHOOK_SECRET` | `https://c-com.nerix.site/api/webhooks/sebpay` |
| SasPay | `SASPAY_API_KEY`, `SASPAY_WEBHOOK_SECRET` | `https://c-com.nerix.site/api/webhooks/saspay`, événement `transaction.success` |
| GeniusPay | `GENIUSPAY_API_KEY`, `GENIUSPAY_API_SECRET`, `GENIUSPAY_WEBHOOK_SECRET` | `https://c-com.nerix.site/api/webhooks/geniuspay`, événements `payment.*` |

`CONTACT_EMAIL` (par défaut `contact@nerix.site`) est transmis aux prestataires pour chaque paiement, même si le client a donné son email : celui-ci reste dans la commande. Son nom et son numéro sont transmis aussi ; la page du prestataire les préremplit si elle le permet.

## À confirmer avec de vraies clés

Aucun vrai paiement n'a été fait à ce jour. GeniusPay signe le JSON réécrit par son serveur (guide du 30/12/2025) : les écritures équivalentes du même message sont acceptées, toujours avec le secret. À confirmer avec le bouton de test de son tableau de bord. Même sans webhook valide, le paiement est relu au retour du client et par la tâche de fond.

## Ajouter un prestataire

Un objet dans `src/server/providers.ts` (création, lecture, contrôle, signature), son identifiant dans `src/lib/payment.ts`, une ligne dans `ecom.payment_providers`.
