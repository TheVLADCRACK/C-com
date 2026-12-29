# SebPay (rang 1)

Source : https://app.sebpay.africa/fr/docs (v2), relue le 23/12/2026. Fiche d'intégration rédigée d'après la documentation ; en cas de doute, la source fait foi.

## Accès
| | Sandbox | Production |
|---|---|---|
| URL | `https://api.sandbox.sebpay.bj/api/v1` | `https://newapi.sebpay.bj/api/v1` (`newapi.sebpay.africa`, aussi citée par la documentation, n’existe plus dans le DNS : relevé le 25/12/2026) |
| Clés | `pk_test_` / `sk_test_` | `pk_live_` / `sk_live_` (KYC approuvé) |

En-têtes `X-Public-Key` et `X-Secret-Key`, serveur seulement. Clé du mauvais environnement : `401 WRONG_ENVIRONMENT`. Limites : 60 POST et 300 GET par minute (`429`, `Retry-After`).
Réponses enveloppées : `{ success, data, message }`. Erreur : code stable dans `errors.code`.

## Page hébergée (aucune autorisation à demander)
`POST /checkout/sessions` → 201 (200 + `idempotent_replay` si rejeu)
- Requis : `amount`, `currency` (XOF, XAF, EUR…), `redirect_url`.
- Utiles : `external_reference` (idempotence, 255 car.), `callback_url` (https public), `cancel_url`, `description` (255), `customer_name`, `customer_email`, `customer_phone`, `metadata`.
- Réponse : `id`, `status`, `checkout_url`, `expires_at` (30 min).

`GET /checkout/sessions/{id ou external_reference}` : relit l'opérateur si le paiement est en attente. **Payé seulement si `transaction_status = approved`.** `status` : `open`, `completed`, `expired`.
Retour client : `redirect_url?checkout_session_id=…`, ne prouve rien. Un webhook `rejected` ne ferme pas la session (le client peut réessayer).

## Collecte directe (sans quitter notre écran)
`POST /collections` : `amount`, `currency`, `phone` (international sans +), `operator`, `country`, `external_reference` ; options `callback_url`, `return_url`, `otp_code`. En production il faut l'**autorisation de l'API directe** (sinon `403 DIRECT_API_NOT_AUTHORIZED`), à demander dans le tableau de bord.
- `provider_link` non nul (Wave, Orange) : rediriger le client vers ce lien.
- `GET /operators?country=XX` : `otp_required`, `ussd_code`. Orange CI, BF, SN peuvent exiger un code obtenu par USSD avant l'appel.
- `pending` : ne jamais relancer avec une autre référence (double débit possible).
- `GET /collections/{id ou référence}` : `pending`, `approved`, `rejected`.

## Webhook
En-tête `X-SebPay-Webhook-Signature: t=<unix>,v1=<hex>[,v1=<hex>]` ; HMAC-SHA256 de `t.corps brut` avec le secret `whsec_…`. Accepter chaque `v1` (rotation de 24 h), refuser un écart de plus de 5 min. Seulement `approved` et `rejected`. Dédoublonner sur `event_id`. Répondre 2xx en moins de 10 s ; 3 envois au plus. Générer soi-même le secret dans le tableau de bord, sinon la signature est invérifiable.

## Erreurs qui font passer au prestataire suivant
Réseau ou délai dépassé, `429`, `500`, `503` (`FEATURE_DISABLED`, `COUNTRY_UNAVAILABLE`, `OPERATOR_MAINTENANCE`, `AGGREGATOR_MAINTENANCE`, `ACCOUNT_PAYIN_DISABLED`), `401`, `403` (`ACCOUNT_SUSPENDED`, `KYC_REQUIRED`), `400` pays ou devise non pris en charge, `MONTHLY_LIMIT_REACHED`.

## Couverture et frais d'encaissement (grille standard)
BJ 2,7 % · CI 3 · SN 3 · CM 3,5 · GH 3,5 · NG 3,5 · KE 3,5 · BF 4 · GM 4 · RW 4 · UG 4 · CG 4,5 · GA 4,5 · GN 4,5 · ML 4,5 · TZ 4,5 · CD 5,5 · NE 5,5 · TG 5,5 · GW 6,5 · TD 7.
Un compte standard paie en plus le frais de payout de son pays, et la conversion éventuelle.
Pays listés actifs mais dont **tous les opérateurs sont inactifs** au 23/12/2026 : Kenya, Gambie.

**Carte bancaire** : annoncée sur https://sebpay.africa/services/carte et réservée au **compte Business** (entreprise constituée), absente de la documentation technique et de l'API au 25/12/2026. Les moyens affichés sur la page se choisissent dans leur tableau de bord : Koeda ouvre déjà cette page pour la carte (`card_position`, dernier au départ). À l'activation : vérifier qu'aucun paramètre n'est exigé, faire un vrai paiement, puis remonter SebPay dans la console.
E-mail : facultatif.

## Affichage intégré
Les pages publiques de `app.sebpay.africa` interdisent l’iframe (`X-Frame-Options: DENY`, `frame-ancestors none`, relevé le 23/12/2026) : fenêtre séparée ou redirection. À confirmer sur une vraie session.
