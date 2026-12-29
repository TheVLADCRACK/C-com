# Référentiel de Développement, Design, UX/UI, Performance, Sécurité & Conformité

Ce document consolide toutes les règles, obligations légales, directives d'architecture, bonnes pratiques UI/UX, exigences de cybersécurité et protocoles d'audit de performance web.

---

## 1. Workflow d'audit de performance web (31 règles + 2 règles opérationnelles)

Lorsqu'une revue de performance et de gouvernance est demandée sur un projet :
1. Passer en revue chacune des **33 règles** ci-dessous, une par une.
2. Pour chaque règle :
   - Indiquer si elle est **déjà appliquée**, **absente**, ou **sans objet** pour le projet (avec le ou les fichiers concernés).
   - Si elle est **absente**, expliquer **en une seule phrase** ce que cela coûte à l'utilisateur.
3. Classer ensuite les règles **absentes** de la **plus rentable à la moins rentable**.
4. **Attendre la validation explicite** avant de modifier quoi que ce soit.
5. Corriger ensuite uniquement les règles validées, **une par une**, en vérifiant que l'application fonctionne toujours après chaque changement.

### Les 33 règles de performance et de gouvernance

1. **Écrans de chargement en squelette** : à la place des spinners, pour que la page ait l'air prête tout de suite.
2. **Images en WebP ou AVIF** : 2 à 3 fois plus légères que le JPG ou le PNG, avec des tailles adaptées à l'écran.
3. **Pas d'appels API en double** : un seul appel par donnée, partagé entre les composants (cache de requêtes).
4. **Debounce sur la recherche et l'autocomplétion** : on attend la fin de la frappe avant d'appeler le serveur.
5. **Résultats d'API paginés** : jamais toute la table d'un coup.
6. **Fichiers statiques sur un CDN** : images, JS et CSS servis au plus près de l'utilisateur.
7. **Tâches lentes en file de jobs** : mails, exports, IA : en arrière-plan, la page répond tout de suite.
8. **Requêtes N+1 corrigées** : une requête pour la liste, pas une par ligne.
9. **Compression Brotli ou gzip** : sur le HTML, le JS, le CSS et le JSON.
10. **Cache Redis sur les données chaudes** : ce qui est lu souvent et change peu.
11. **Dépendances inutiles supprimées** : moins de JavaScript à télécharger.
12. **Timeouts sur les API externes** : une API lente ne doit jamais bloquer ta page.
13. **Réponses de l'IA en streaming** : affichées token par token.
14. **Interface optimiste** : l'écran se met à jour avant la réponse du serveur, et revient en arrière en cas d'erreur.
15. **Lazy load des images sous l'écran** : chargées seulement quand on y arrive.
16. **Requêtes indépendantes en parallèle** : jamais l'une après l'autre si elles ne dépendent pas l'une de l'autre.
17. **Index en base pour les requêtes fréquentes** : sur les colonnes des filtres et des tris.
18. **Traces OpenTelemetry sur le backend** : pour voir quelle requête est lente.
19. **Serveurs près de la base** : même région pour l'app et la base.
20. **Rendu côté serveur ou au build** : la page arrive déjà remplie.
21. **Scripts tiers chargés après la page** : analytics, chat, pixels : en différé.
22. **JavaScript découpé par page** : chaque page charge seulement son code.
23. **Longues listes virtualisées** : seules les lignes visibles sont rendues.
24. **Seulement les colonnes utiles** : jamais de `SELECT *`.
25. **Pool de connexions à la base** : on réutilise les connexions au lieu d'en ouvrir une par requête.
26. **Pas de re-renders inutiles** : mémoïsation et état placé au bon endroit.
27. **Cache navigateur sur les fichiers statiques** : en-têtes `Cache-Control` longs sur les fichiers versionnés.
28. **Load balancing sur plusieurs instances** : le trafic réparti quand une seule ne suffit plus.
29. **Polices auto-hébergées, peu de graisses** : deux graisses maximum, en WOFF2.
30. **Monitoring de la vitesse réelle** : les Core Web Vitals de tes vrais utilisateurs.
31. **Tests sur téléphone lent et réseau lent** : throttling CPU et 3G dans les outils du navigateur.
32. **Zéro commit/publication automatique et zéro citation** : ne jamais faire de commit ou de publication (c'est à l'utilisateur de le faire) et ne jamais se citer dans le code comme dans le copywriting.
33. **Accord préalable obligatoire** : toujours demander l'accord avant de toucher à des fonctionnalités critiques ou même d'installer quoi que ce soit.

---

## 2. Règles de design, UI & interfaces d'applications

### Règles UI / mise en page (20 points)
* Paragraphes à gauche
* Texte = ½ du bouton
* Texte courant en regular
* Gris teinté de bleu
* « Supprimer » à l'écart
* Titres : line-height serré
* Plusieurs petites ombres
* Labels en casse de phrase
* Texte teinté sur couleur
* Alignés sur la baseline
* Label au-dessus du champ
* Même teinte (hue)
* Padding : côtés > haut
* Un bouton qui dit l'action
* Plus d'espace au-dessus
* Dark mode adouci
* Chiffres à droite
* Espace selon le plus petit
* Un CTA par empty state
* Un CTA bien plus gros

### Règles d'animation, UX & interfaces d'applications (10 points)
* Une pulsation pour confirmer
* Agrandir au lieu de remplacer
* Changer d'icône avec un flou
* Un effet élastique au bout
* Révéler avec un masque
* Un seul point focal
* Fréquent = moins d'animation
* La loi de Fitts
* La loi de Hick
* Le seuil de Doherty

### Directives UI/UX & système de design
* Respecter strictement le système de design défini dans `DESIGN.md` : typographie, couleurs, composants, espacements, états et modes clair/sombre.
* Maintenir une cohérence visuelle sur l'ensemble de l'application.
* Ne pas créer inutilement de nouveaux composants lorsqu'un composant existant répond déjà au besoin.
* Soigner les états de chargement, les erreurs, les confirmations, les formulaires et les interactions.
* Garantir une expérience fluide, intuitive et cohérente sur ordinateur, tablette et mobile.
* Respecter les bonnes pratiques d'accessibilité : HTML sémantique, contrastes, navigation clavier et attributs ARIA pertinents.
* Pour les travaux UI/UX et frontend, privilégier lorsqu'ils sont disponibles et pertinents : `ui-ux-pro-max`, `apple-design`, `frontend-ui-engineering`, `taste-skill`, `browser-testing-with-devtools` (en vérifiant toujours leur disponibilité, origine et pertinence).

---

## 3. Obligations légales pour un site web (18 points)

1. Bandeau cookies
2. Tracking analytics
3. Données maximale
4. Remboursement
5. Politique cookies
6. Zéro faux avis
7. Intégrations tierces
8. Site accessible
9. Consentement formulaires
10. Confidentialité
11. CGV / CGU
12. Texte alternatif
13. Contrastes couleurs
14. Formulaires clavier
15. Boutons clairs
16. Mentions légales
17. Droits des images
18. Lois locales

---

## 4. Cybersécurité en développement

### Failles critiques à éviter absolument
* Clé dans l'historique Git (critique)
* Prix modifiable côté client (critique)
* Faille XSS dans le formulaire (haute)
* CORS ouvert à tous (moyenne)

### 14 vulnérabilités / vecteurs d'attaque fréquents à contrer
1. `/admin` (accès/routes non protégés)
2. ID dans l'URL (IDOR / accès direct non autorisé)
3. Clé d'API (exposition côté client ou dépôt)
4. Prix modifié (manipulation côté client)
5. Quantité -1 (validation métier absente)
6. Faux paiement (absence de vérification serveur / webhook / idempotence)
7. Code promo ×100 (validation / cumul / limites absents)
8. Rôle admin (élévation de privilèges / contrôle RBAC manquant)
9. Code connexion (authentification / vérification fragile)
10. IA piégée (prompt injection / entrées non filtrées vers l'IA)
11. Script pseudo (exécution / injection de scripts)
12. Faux fichier (validation type/contenu/taille de fichier absente)
13. `.env` dans Git (fuite de secrets dans le dépôt)
14. Injection SQL (concaténation de requêtes au lieu de requêtes paramétrées)

### Check-list sécurité (27 points)
* Historique Git nettoyé
* Clé fuitée changée
* Zéro clé dans le code
* Variables d'environnement
* Prix vérifiés serveur
* Paiements revérifiés
* Formulaires contrôlés
* Zéro faille XSS
* Requêtes paramétrées
* Fichiers : type et taille
* Lien qui expire
* Vraie connexion
* Mots de passe hachés
* Routes admin fermées
* Cookies sécurisés
* Protection CSRF
* Tout en HTTPS
* En-têtes de sécurité
* CORS limité
* Requêtes plafonnées
* Mode debug coupé
* Dépendances à jour
* Paquets inutiles retirés
* Fichiers exposés retirés
* Journal des activités
* Attaque simulée
* Rapport des failles

### Sécurité & secrets, validation des entrées, fiabilité, base de données, abus & erreurs

- **Zéro secret dans le code** : aucune clé API, token, mot de passe ou identifiant sensible codé en dur ; utiliser des variables d'environnement et un gestionnaire de secrets adapté.
- Protéger les fichiers `.env`, configurations sensibles, sources serveur, sauvegardes et fichiers internes contre tout accès public ou téléchargement non autorisé.
- Ne jamais exposer les informations confidentielles dans le frontend, les réponses API, les logs ou les messages d'erreur ; ne jamais exposer de stack trace, secret ou détail sensible en production.
- Appliquer le principe du moindre privilège à tous les accès (utilisateurs, administrateurs, services, processus, connexions BDD).
- Vérifier les permissions sur chaque ressource et opération sensible côté serveur ; appliquer une isolation stricte des données entre utilisateurs.
- Ne jamais considérer une protection ou validation frontend comme une véritable sécurité ou autorisation serveur.
- Sécuriser sessions, cookies, tokens, authentification et récupération de compte ; prévenir CSRF, XSS, injections, usurpations de session et accès non autorisés.
- Valider, filtrer et normaliser systématiquement chaque entrée (type, format, longueur, règles métier) et limiter la taille des données reçues.
- Utiliser exclusivement des requêtes SQL paramétrées ou un ORM/Query Builder sécurisé ; jamais de concaténation directe d'entrées utilisateur.
- Valider les fichiers téléchargés (type réel, extension, taille, contenu, autorisations) et contrôler les URLs (redirections malveillantes, SSRF).
- Prévenir les doubles soumissions (désactivation temporaire des boutons, gestion des états de chargement) et implémenter l'idempotence côté serveur pour les opérations critiques (paiements, commandes, créations/modifications sensibles) avec gestion des transactions et échecs partiels.
- Respecter schémas, contraintes, relations, règles métier et migrations de la BDD ; hacher les mots de passe avec un algorithme adaptatif reconnu (`Argon2id`, `bcrypt`, `scrypt`) — jamais en clair ni chiffrement réversible simple ; sauvegardes fiables et restauration testée.
- Rate limiting, protection anti-spam/force brute/énumération/DDoS (CDN, WAF, filtrage), limites de taille/temps de traitement et surveillance des anomalies.
- Ne jamais laisser un `catch` vide : intercepter et journaliser les erreurs avec criticité adaptée, afficher des messages compréhensibles côté utilisateur, journaliser les opérations sensibles (auth, modifications critiques, paiements, permissions) avec identifiant, horodatage et contexte, sans loguer mots de passe/tokens/données perso inutiles, avec rotation et conservation adaptées.

#### Authentification et accès
- Mettre en place une vraie authentification.
- Verrouiller les routes admin.
- Sécuriser les cookies de session.
- Faire expirer les liens de réinitialisation de mot de passe.

#### Données, requêtes et entrées
- Sécuriser la base de données.
- Utiliser des requêtes paramétrées.
- Valider les formulaires côté serveur.
- Protéger contre le XSS.
- Ajouter une protection CSRF.
- Vérifier les prix et les paiements.
- Limiter les types et la taille des fichiers à l'upload.

#### Secrets et configuration réseau
- Cacher les clés API.
- Vérifier les variables d'environnement.
- Forcer le HTTPS.
- Ajouter du rate limiting.
- Restreindre la configuration CORS.
- Ajouter des en-têtes de sécurité.
- Désactiver le mode debug en production.

#### Dépendances et historique
- Mettre à jour les dépendances vulnérables.
- Supprimer les paquets inutilisés.
- Chercher les fichiers exposés.
- Fouiller l'historique Git à la recherche d'identifiants qui ont fuité.
- Révoquer et remplacer les clés compromises.

#### Audit et suivi
- Journaliser et surveiller les activités suspectes.
- Faire un audit de sécurité complet.
- Tester les protections.
- Fournir un rapport avec les failles et les correctifs.
- Produire une checklist de sécurité complète avant le lancement.

---

## 5. Règles de développement, architecture, CI/CD, tests & sobriété

* **Règle fondamentale** : ne jamais modifier, supprimer ou remplacer une fonctionnalité existante sans avoir préalablement compris son fonctionnement et évalué les conséquences.
* **Analyse préalable** : lire `CLAUDE.md` puis `docs/` utile à la tâche (créer `CLAUDE.md` s'il n'existe pas, ou l'améliorer en conservant l'existant). Analyser architecture, technologies, dépendances, configurations, fonctionnalités existantes et dépendances entre modules avant toute intervention. Utiliser le mode agentique et les skills pertinents sans les appliquer artificiellement. Vérifier les documentations officielles si nécessaire et ne jamais supposer qu'une protection/configuration/fonctionnalité existe sans vérification.
* **Qualité du code & architecture** : code clair, propre, structuré, maintenable ; principes SOLID et responsabilité unique ; séparation composants graphiques, logique métier, services et accès données ; typage strict (en TypeScript, éviter `any` et encadrer `unknown` avant usage). Éviter duplications inutiles, fonctions trop complexes et dépendances excessives ; supprimer code mort, imports inutilisés et ressources obsolètes après vérification ; réutiliser l'existant (`packages/core`, `packages/ui`, composants/fonctions existants) ; ne jamais réécrire une partie fonctionnelle par simple préférence personnelle.
* **Infrastructure & CI/CD** : maintenir les fichiers de verrouillage (`package-lock.json` ou équivalent) ; ne jamais installer une bibliothèque/extension dont l'origine, la maintenance ou la fiabilité ne sont pas vérifiées ; privilégier dépôts officiels et sources reconnues, vérifier versions, vulnérabilités, dépendances transitives et configurations de sécurité ; maintenir `.github/workflows/ci.yml` si GitHub Actions est utilisé ; séparer dev, test et production ; protéger SSH, comptes admin, ports et services exposés.
* **Tâches automatisées & arrière-plan** : surveiller tâches planifiées, workers, files d'attente et processus automatisés ; vérifier identité, permissions et ressources ; empêcher l'exécution multiple involontaire d'une tâche critique ; gérer échecs, retries contrôlés, traçabilité, boucles/tâches infinies et processus bloqués.
* **Tests & non-régression** : tester les fonctionnalités sensibles après chaque modification ; tests unitaires et d'intégration sur mécanismes critiques (auth, permissions, calculs, paiements, transactions, traitement données) ; tester cas limites, erreurs, entrées malveillantes, non-régression et parcours essentiels ; ne jamais déclarer une fonctionnalité opérationnelle sans l'avoir réellement testée ; signaler clairement les tests non exécutés ou restant à vérifier.
* **Accessibilité & SEO (pages publiques / sites / landing pages)** : conformité RGPD et protection des données personnelles ; étude de mots-clés et architecture cohérente avec l'intention de recherche ; optimisation contenus, titres, descriptions, balises meta, Open Graph et maillage interne ; hiérarchie des titres et HTML sémantique ; optimisation images, performances et Core Web Vitals ; éviter contenus dupliqués, pages inutiles et SEO artificiel ; privilégier lisibilité, navigation et conversion.
* **Mobile & PWA** : compatibilité mobile/desktop et navigateurs/appareils cibles ; gestion notifications, permissions et préférences ; cache, mode hors ligne, service worker, mises à jour et sécurité des données locales/API sans fuite de données privées.
* **Rigueur finale** : comprendre l'existant, évaluer les risques, préserver données/fonctionnalités, éviter changements superflus, tester, signaler problèmes/limites/vérifications restantes, utiliser les skills adaptés, poser des questions et attendre les réponses quand nécessaire. Ne jamais inventer une fonctionnalité, configuration, protection ou résultat de test, ni affirmer une garantie de sécurité sans preuve vérifiable.
* **Économie de tokens & exécution ciblée** : utiliser le skill de réduction de consommation de tokens ; lecture ciblée (recherche, extraits), sans relire un fichier déjà lu ni réafficher un fichier entier ; modifier par petits remplacements (jamais de réécriture complète de fichier) ; réponses courtes et structurées sans récapitulatif ou résumé inutile ; pas de code « au cas où » ni d'abstraction prématurée.