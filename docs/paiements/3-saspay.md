# SasPay (rang 3)

Sources : https://docs.saspay.me/llms-full.txt et https://docs.saspay.me/api-reference/openapi.json, relues le 23/12/2026. Déjà intégré dans Koeda (`apps/app/lib/saspay.ts`) ; détail complet : `docs/tools/saaspay/SKILL.md`.

- URL : `https://api.saspay.me/api/v1` (`sk_live_`), `https://sandbox-api.saspay.me/api/v1` (`sk_test_`). En-tête `Authorization: Bearer`. 300 requêtes par minute.
- Page hébergée : `POST /checkout-sessions/` (montant en chaîne décimale, `customer_email` et `customer_name` obligatoires). Pas d'idempotence sur cette route ; une session ne débite rien tant qu'elle n'est pas payée. `return_url` ne sert qu'en cas de succès.
- Statut : `GET /checkout-sessions/{id}/status/`. **Payé seulement si `PAID` et transaction `SUCCESS`.**
- Direct : `POST /payments/softpay/` avec `Idempotency-Key`, puis `GET /payments/{id}/verify/`. OTP avant paiement pour Orange CI et BF.
- Carte : Visa et Mastercard via Stripe, **toujours convertie en USD**, page hébergée.
- Webhook : `X-Webhook-Signature`, `X-Webhook-Timestamp`, HMAC-SHA256 de `timestamp.corps brut`, écart maximal de 5 min. L'adresse doit répondre 200 à l'enregistrement.
- Couverture : BF, BJ, CD, CI, CM, GH, GN, KE, ML, MW, NE, NG, RW, SN, TG, TZ, UG, ZM. Carte : tous pays.
- E-mail : **obligatoire** → adresse fixe de Koeda (`SASPAY_CUSTOMER_EMAIL`).

## Affichage intégré
`checkout.saspay.me` et `app.saspay.me` interdisent l’iframe (`X-Frame-Options: DENY`, relevé le 23/12/2026) : fenêtre séparée ou redirection. À confirmer sur une vraie session.
