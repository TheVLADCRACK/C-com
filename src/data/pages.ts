/**
 * Pages d'information d'une nouvelle boutique (Markdown), écrites pour une vente au Cameroun : francs CFA, paiement à la
 * livraison, loi n° 2024/017. À relire par le commerçant, modifiables dans Pages › Réglages.
 */
export const starterPages = (name: string): { slug: string; title: string; body: string }[] => [
  {
    slug: "livraison", title: "Livraison",
    body: `## Comment ça se passe

1. Vous passez commande sur le site, sans créer de compte.
2. Nous vous appelons pour confirmer la commande et l'adresse.
3. Le livreur vous contacte avant de passer.
4. Vous vérifiez le colis à la réception.

## Frais et délais

Les frais exacts sont toujours affichés avant la validation de votre commande.

{{DELIVERY_TABLE}}

Si votre quartier n'est pas proposé, indiquez-le avec un point de repère.`,
  },
  {
    slug: "retours", title: "Retours et échanges",
    body: `## À la livraison

Ouvrez votre colis devant le livreur. Si le produit est abîmé, incomplet ou ne correspond pas à votre commande, vous pouvez le refuser.

## Après la livraison

Vous disposez de **7 jours** après la réception pour nous signaler un produit défectueux. Après vérification, nous l'échangeons ou nous vous remboursons, si le produit est complet et si le défaut ne vient pas d'une chute ou d'une mauvaise utilisation.

Écrivez-nous depuis la page [Contact](/contact) avec votre numéro de commande : nous organisons la récupération du produit.`,
  },
  {
    slug: "faq", title: "Questions fréquentes",
    body: `## Faut-il créer un compte pour commander ?

Non. Votre nom, votre numéro de téléphone, votre ville et votre quartier suffisent.

## Comment payer ?

Les moyens de paiement disponibles sont affichés au moment de commander. Nous ne vous demanderons jamais votre code Mobile Money.

## Comment suivre ma commande ?

Sur la page [Suivi de commande](/suivi-commande), avec votre numéro de commande et votre téléphone.

## Quand serai-je livré ?

Les délais et les frais de chaque ville sont sur la page [Livraison](/livraison).

## Puis-je annuler ma commande ?

Oui, tant qu'elle n'est pas partie en livraison. Contactez-nous avec votre numéro de commande.

## Et si le produit a un défaut ?

Voir [Retours et échanges](/retours).`,
  },
  {
    slug: "cgv", title: "Conditions de vente",
    body: `Les présentes conditions s'appliquent à toute commande passée sur la boutique en ligne ${name}.

## 1. Commande

La commande est enregistrée lorsque vous cliquez sur « Confirmer la commande ». Un numéro vous est attribué. ${name} vous contacte pour la confirmer avant l'expédition ; une commande qui ne peut pas être confirmée peut être annulée.

## 2. Prix

Les prix sont indiqués en francs CFA (XAF), toutes taxes comprises. Les frais de livraison sont affichés avant la validation. Le prix applicable est celui affiché au moment de la commande.

## 3. Disponibilité

Les produits sont proposés dans la limite des stocks disponibles.

## 4. Paiement

Le paiement s'effectue par l'un des moyens proposés au moment de la commande.

## 5. Livraison

Les délais indiqués sont des délais habituels. En cas de retard, ${name} vous informe par téléphone. Le client vérifie le colis à la réception.

## 6. Retours

Les conditions sont décrites sur la page [Retours et échanges](/retours).

## 7. Données personnelles

Leur traitement est décrit dans la [Politique de confidentialité](/confidentialite).

## 8. Droit applicable

Les présentes conditions sont soumises au droit camerounais.`,
  },
  {
    slug: "mentions-legales", title: "Mentions légales",
    body: `## Éditeur

${name}, boutique en ligne basée au Cameroun. Contact : depuis la page [Contact](/contact).

## Hébergement

Le site est hébergé par Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis. Les données sont stockées par Neon, en Europe (Francfort).

## Propriété intellectuelle

Le nom ${name}, son logo et les contenus du site sont protégés. Les marques tierces citées appartiennent à leurs propriétaires respectifs.`,
  },
  {
    slug: "confidentialite", title: "Confidentialité",
    body: `${name} traite vos données personnelles dans le respect de la loi n° 2024/017 du 23 décembre 2024 relative à la protection des données à caractère personnel au Cameroun.

## Données collectées

- Pour une commande : prénom, nom, téléphone, WhatsApp et email (facultatifs), ville, quartier et point de repère.
- Pour un message : nom, téléphone et message.
- Données techniques : une empreinte non réversible de votre adresse IP, pour limiter les abus.

## Utilisation

Ces données servent à traiter et livrer votre commande, à vous contacter à son sujet et à répondre à vos messages. Elles ne sont pas vendues. Aucun message publicitaire sans votre accord.

## Vos droits

Vous pouvez demander l'accès, la rectification ou la suppression de vos données depuis la page [Contact](/contact). Les données nécessaires à la comptabilité sont conservées le temps légal.

## Cookies

Le site utilise les cookies nécessaires à son fonctionnement. Les outils de mesure publicitaire ne sont activés qu'avec votre accord.`,
  },
];
