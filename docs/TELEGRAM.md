# Alertes Telegram

L'état de la plateforme est envoyé sur Telegram : comptes, groupes et canaux, autant que l'on veut. **Les commandes des boutiques n'y sont jamais envoyées.**

## Mise en service

1. Dans Telegram, ouvrir @BotFather, envoyer `/newbot`, copier le jeton. Prendre un bot **réservé à C-com** : un bot déjà relié à une autre application (webhook) ne peut pas servir.
2. Le mettre dans `TELEGRAM_BOT_TOKEN`, chez l'hébergeur, puis redéployer.
3. Console, Alertes Telegram : un clic sur **Mon compte**, **Un groupe** ou **Un canal**. Telegram s'ouvre, on valide, la conversation apparaît seule.

Canal : connecter d'abord son propre compte. Les canaux ajoutés par une personne déjà connue sont acceptés directement ; sinon, la console demande de confirmer, car n'importe qui peut ajouter un bot à son canal.

## Ce qui est envoyé

| Sujet | Quand |
|---|---|
| Prestataire de paiement | Au deuxième échec de suite, puis à son retour |
| Client qui n'a pas pu payer | Tous les prestataires ont échoué (une fois par heure, par pays et moyen) |
| Payée deux fois, montant inattendu, signature refusée | Tout de suite (signature : une fois par 6 h) |
| Connexion de l'équipe, images | Au deuxième contrôle raté, puis au retour |
| Base de données | Au premier échec confirmé, puis au retour (rappel toutes les 30 min) |
| Tâches de fond | À leur reprise, après plus d'une heure de silence |
| Erreurs | À la 1re, 10e, 100e, 1 000e fois, et au retour d'une erreur classée ; 10 par heure au plus |
| Accès | Nouvelle inscription, invitation, droits modifiés, essais suspects |
| Plateforme | Boutique créée, mise en ligne ou retirée, réglage d'un prestataire |

Les pannes sont repérées par `/api/cron`, à appeler toutes les 5 minutes. Si le serveur entier est arrêté, rien ne part : surveiller `/api/health` depuis l'extérieur.

## Limites

- La copie des conversations qui sert quand la base est en panne est en mémoire : elle manque si le serveur vient de redémarrer.
- Aucun message n'a encore été envoyé par le vrai Telegram : essais faits avec un Telegram simulé.

Code : `src/lib/telegram.ts` (textes, reconnaissance), `src/server/telegram.ts` (envoi), `src/server/health.ts` (contrôles).
