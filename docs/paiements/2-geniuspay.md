# GeniusPay (au départ : rang 3 en Mobile Money, 1 par carte)

Sources : https://geniuspay.ci/docs/api et https://geniuspay.ci/docs/subscription-api, relues le 23/12/2026. Fiche d'intégration rédigée d'après la documentation ; en cas de doute, la source fait foi.

## Accès
`https://geniuspay.ci/api/v1/merchant`, en-têtes `X-API-Key` (`pk_sandbox_` / `pk_live_`) et `X-API-Secret` (`sk_sandbox_` / `sk_live_`). Même URL en sandbox et en production. Serveur seulement.

## Paiement unique
`POST /payments` → 201
- Requis : `amount` (minimum 200 XOF).
- `currency` : XOF (défaut), EUR, USD. Le XAF est refusé (`422 validation.in`, vérifié le 25/12/2026) : Koeda l'envoie en XOF, même valeur.
- `payment_method` : omis = page hébergée où le client choisit ; `card` = carte seulement ; aussi `wave`, `pawapay`, `orange_money`, `mtn_money`, `moov_money`, `airtel_money`, `paystack`.
- `success_url`, `error_url`, `description` (500), `metadata`, `customer.{name,email,phone,country}` (tous facultatifs).
- Réponse : `reference` (MTX-…), `checkout_url` ou `payment_url`, `status`. La page expire après 24 h.
- Aucune clé d'idempotence documentée sur cette route.

`GET /payments/{reference}` : `pending`, `processing`, `completed`, `failed`, `expired`, `cancelled`, `refunded`. **Payé seulement si `completed`.** Montants renvoyés en XOF.
`GET /account` : statut du compte (peut servir de test de disponibilité). `GET /pawapay/providers?country=XX` : opérateurs.

## Abonnement carte à débit automatique (Stripe) : fermé pour l'instant
**Vérifié en réel le 25/12/2026** : seule l'adresse `geniuspay.ci/api/v1/merchant/subscriptions` existe (les deux autres rendent 404). Elle crée l'abonnement et l'affiche « actif », mais ne rend **aucune page de carte** (`redirect_url` absent) : rien n'est jamais débité. `payment_method: stripe` sur `/payments` répond « Your account cannot currently make live charges » : le compte Stripe n'est pas activé.
Tant que `GENIUSPAY_SUBSCRIPTIONS_URL` est vide, la carte passe donc par `POST /payments` avec `payment_method: card` (page Paystack, paiement unique, référence `MTX-…`).
**Pour allumer le débit automatique** : faire activer Stripe par GeniusPay, puis mettre `GENIUSPAY_SUBSCRIPTIONS_URL=https://geniuspay.ci/api/v1/merchant` dans Coolify et redéployer. Si leur réponse n'a toujours pas de page, Koeda annule l'abonnement et propose le paiement unique.

`POST /subscriptions` : `customer_phone`, `plan_name`, `amount` (500 à 10 000 000), `billing_cycle` (`daily`, `weekly`, `monthly`, `quarterly`, `yearly`), `payment_method: stripe_checkout`, `customer_email` (**obligatoire** en `stripe_checkout`), `success_url`, `cancel_url`. Réponse 202 avec `redirect_url`.
Suivi : `GET /subscriptions/{uuid}/status`, `/cancel`, `/invoices`. Événements `subscription.payment_succeeded`, `subscription.payment_failed`, `subscription.cancelled`…
- **Pas de cycle de 6 mois**, alors que Koeda le vend.
- **Incohérences de la documentation, à faire confirmer par GeniusPay** : trois bases d'URL différentes (`geniuspay.ci/v1/merchant`, `api.geniuspay.ci/v1/merchant`, et `geniuspay.ci/api/v1/merchant` pour les paiements), authentification `Bearer` au lieu des deux en-têtes, signature des webhooks « si fournie ».

## Webhook
Création : `POST /webhooks` ou tableau de bord ; secret `whsec_…` affiché une fois. En-têtes `X-Webhook-Signature`, `X-Webhook-Timestamp`, `X-Webhook-Event`, `X-Webhook-Environment`. HMAC-SHA256 de `timestamp.corps`, écart maximal de 5 min. L'exemple officiel signe un JSON ré-encodé en PHP : **vérifier en sandbox que le corps brut donne la même signature**.
Événements : `payment.success`, `payment.failed`, `payment.cancelled`, `payment.expired`, `payment.refunded`, `payment.initiated`, `webhook.test`. Corps : `data.reference`, `data.status`, `data.metadata`.

## Erreurs
`{ success: false, error: { code, message } }` : `MISSING_API_KEY` et `INVALID_API_KEY` (401), `MERCHANT_INACTIVE` (403), `PAYMENT_INIT_FAILED` (400), `VALIDATION_ERROR` (422), `COUNTRY_NOT_SUPPORTED` (404).

## Couverture
Mobile Money détaillé : BJ, CM, CI, CD, GA, KE, CG, RW, SN, SL, UG, ZM. Annoncés aussi, sans détail d'opérateur par pays : ML, BF, TG, NE, GW, GH, NG, CF, ZA. Carte Visa et Mastercard : internationale.
Frais : non publiés dans la documentation.

## Affichage intégré
Non vérifié : la page de paiement n’a pas répondu au test du 23/12/2026. Les abonnements carte passent par la page Stripe Checkout, ouverte par redirection (`redirect_url`). À contrôler en sandbox.
