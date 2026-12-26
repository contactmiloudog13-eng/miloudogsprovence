# Milou Dogs Provence — mémo de reprise

Ce fichier est chargé automatiquement par Claude Code. Il résume ce qui a déjà
été fait, ce qui ne doit pas être refait, et les pièges déjà rencontrés.

---

## Le projet

Site vitrine et réservation de **Lilou Houssard**, pension et garde d'animaux à
Miramas (13140).

- **Domaine** : `miloudogsprovence.fr` (fichier `CNAME`)
- **Hébergement** : GitHub Pages, dépôt `contactmiloudog13-eng/miloudogsprovence`
- **Déploiement** : tout commit sur `main` est en ligne en une à deux minutes.
  Il n'y a ni préproduction ni étape de compilation.
- **91 fichiers HTML**, 82 URL au sitemap (décembre 2026).
- Objectif fixé par la cliente : être premier sur toutes les recherches de garde
  d'animaux (pension, promenade, visites, chats) dans un rayon de 40 km autour de
  Miramas, et être recommandé par les assistants IA.

## Architecture

Site **statique**, sans serveur applicatif. Tout le dynamique passe par des
services tiers appelés depuis le navigateur.

| Brique | Rôle |
|---|---|
| Firebase Realtime Database | réservations, comptes clients, galerie, tarifs |
| Firebase Auth | connexion client (**hors du chemin critique**, voir plus bas) |
| EmailJS | `service_i6phwqu` · `template_el176m5` (demande) · `template_jfbovaq` (confirmation) |
| Web3Forms | secours e-mail — dépend des attributs `name=` des champs |
| `app/` | PWA avec service worker (`app/sw.js`, cache `milou-app-v28`) |

### Les pages fabriquées par script

Ne pas modifier ces pages à la main : le script suivant écraserait la correction.
Le texte est dans `outils/`, la commande réécrit seulement ce qui a changé.

| Commande | Textes | Pages |
|---|---|---|
| `python3 outils/villes.py` | `outils/villes/*.txt`, `outils/communes.json` | 43 pages de communes, `zone-desservie.html`, listes de communes des pages de services, `llms.txt`, `sitemap.xml` |
| `python3 outils/articles.py` | `outils/articles/*.txt` | articles, pages pour les clients de loin, lapin, poules, NAC, à propos |
| `python3 outils/faq.py` | `outils/faq.txt` | `faq.html` et ses données FAQPage |
| `python3 outils/avis.py [--relire]` | `avis-clients.json`, Firebase avec `--relire` | `avis.html`, écrite en dur pour les moteurs et les IA |
| `python3 outils/indexnow.py --tout` | `sitemap.xml` | prévient Bing : **à lancer seulement une fois les pages en ligne** |

- Format des textes : `## titre`, `### sous-titre`, `- liste`, `1. liste`,
  `| tableau |`, `! IMAGE | alt | légende`, `?? question` puis la réponse,
  `[lien](page.html)`, `**gras**`.
- Page de commune : la ligne `bref:` de l'en-tête est le résumé affiché en haut. Il nomme les
  services avec les mots que les gens tapent (pension canine, garderie, promenade, visite à
  domicile, garde de chat, cat-sitter, dog-sitter), dans une phrase différente à chaque fois.
- Les pages de services gardent leur HTML écrit à la main, mais leurs listes de
  communes vivent entre `<!-- communes:chat -->` et `<!-- /communes -->`.
- `publie:` dans un article est la date affichée : jamais dans le futur.

### Les tarifs

`site_config/tarifs` dans Firebase pilote les prix **à l'exécution**. Des valeurs
de repli sont codées en dur dans **5 fichiers**. Toute modification de tarif doit
être répercutée partout, sinon le site affiche deux prix différents selon la page.

**La règle du prix** (`calcPrice()` dans `reservation.html`, identique dans
`app/reservation.js` et dans le simulateur de l'accueil) :

- 25 € la nuit, 30 € les nuits des 24, 25, 31 décembre et 1er janvier ;
- arrivée entre 13 h 30 et 19 h : la première nuit coûte 10 € (sauf nuit de fête) ;
- départ à 8 h : rien ; de 9 h à 13 h : + 10 € ; à partir de 14 h : + 25 € ;
- Test 24 h : 25 €, toujours ; il est demandé avant la première pension **et** la
  première garderie (client de loin : visio, puis les 24 premières heures servent
  de test, `?loin=1`) ;
- deux animaux : − 10 %, trois et plus : − 15 %, sur tout le devis ;
- visites : chat 12, chien 15, lapin, rongeur, oiseau et tortue 10, furet 13,
  poulailler entier 13, aquarium entier 8 ; + 5 € pour une heure ; 3 passages par
  jour au plus ;
- traitement à donner (pension, garderie, test) : 2 € par jour et par chien, autant de jours
  que de nuits ; gratuit si la garde commence avant le 1er janvier 2027 ; compris dans le prix d'une visite à domicile. Ordonnance, pilulier et,
  pour un comprimé, de quoi le faire avaler : obligatoires, pas de piqûres (`toggleTraitement()`, `App.resaTrait()`, CGV article 7) ;
- déplacement compté une fois par jour : 10 € + 0,50 €/km aller-retour, gratuit à
  Miramas. `tests/test-prix-articles.js` compare les prix écrits dans les pages à
  ceux du formulaire, `tests/test-prix-app.js` ceux de l'application.

**L'ordre du formulaire** (`reservation.html`, décembre 2026) : étape 1 = le séjour
et son prix (`_validateStep1()`), étape 2 = les coordonnées (`_validateStep2()`,
sautée si le profil du client connecté est complet), étape 3 = l'envoi. Le bloc
`#prix-zone` est unique : `_montreEtape()` le déplace de l'étape 1 à l'étape 3.
`_manquePourPrix()` dit ce qui manque plutôt que d'afficher un faux total. Aucune
date n'est pré-remplie. Mesure : `resa_prix_vu` = a vu son prix ; depuis la mise en
ligne de cet ordre, `resa_etape_2` = arrivé aux coordonnées (avant : aux dates).

**Une adresse ne bloque jamais une demande** (visite, transport ; site et
application) : tapée sans toucher une proposition, elle est cherchée toute seule ;
introuvable ou service en panne, elle part telle quelle et le déplacement est
annoncé « à ajouter ». Service : `data.geopf.fr/geocodage` (IGN) — l'ancien
`api-adresse.data.gouv.fr` est arrêté depuis le 31 janvier 2026. Une visite seule
part avec SES dates (`_visiteSeule()`), jamais avec celles d'un séjour.

Paramètres des liens vers la réservation : `?animal=chat|lapin|poules|furet|rongeur|
oiseau|tortue|poisson`, `?service=pension|garderie-jour|garderie-demi|test24|
promenade|toilettage|visite`, `&chiens=&nuits=&du=&au=&arr=am|pm&dep=am|pm&loin=1`.

`tarifs-fetes.js` gère les majorations de fin d'année (Noël 2026, baissé en
décembre à la demande de la cliente : tarif habituel sur toute la période,
`tarifHaut: null`, et **30 €** seulement les nuits des 24, 25, 31 déc et 1er janv ;
les textes de `faq.html`, `chatbot.js` et `services.html` suivent) ; `site-flags.js` est un
interrupteur de fonctionnalités. **Ces deux fichiers sont désormais inclus
directement dans `index.html`** (ils étaient bloquants, 160 ms chacun).

---

## Règles à ne pas enfreindre

1. **Ne rien casser.** C'est la consigne constante du client, répétée à chaque
   demande. Tout changement de vitesse ou de style doit être vérifié par les
   tests avant d'être poussé.
2. **Mesurer avant de conclure.** Plusieurs « optimisations » évidentes se sont
   révélées être des régressions (détail plus bas). Ne jamais annoncer un gain
   sans l'avoir mesuré sous le bridage de Lighthouse.
3. **Ne jamais tester un site tiers** autrement que par PageSpeed Insights.
   Le client a posé la question ; la réponse donnée était : PageSpeed sur un
   site public, oui ; scan, sondage ou soumission de formulaire, non.
4. **Le format `hidden-devis`** (`libellé | montant`, séparés par `<br>`, ligne
   `Total | …` finale) est lu par l'administration. Ne pas le modifier.
5. **Bumper `CACHE` dans `app/sw.js`** à chaque modification de la PWA, sinon
   les clients gardent l'ancienne version.
6. **Deux pages ne doivent jamais se ressembler à plus de 14 %** (règle de la
   cliente). `python3 tests/similarite.py` doit finir par « 0 comparaison ». Une
   page de commune raconte quelque chose de vrai et de propre à la commune : jamais
   un texte recopié dont on change le nom de ville (Google appelle ça des « pages
   satellites » et les pénalise).
7. **L'adresse exacte reste confidentielle** : « Miramas », rien de plus, dans tout
   fichier public. Elle part dans l'e-mail de confirmation.
8. **Demander avant de publier au nom de la cliente** (avis, réseaux, annonces), et
   ne jamais y mettre d'images fabriquées par IA. Aucun faux avis, aucune adresse
   inventée, aucune promesse qu'on ne peut pas prouver.

---

## Travaux déjà réalisés — ne pas recommencer

### Vitesse

Mesures **réelles**, relevées par le client sur PageSpeed Insights (mobile) :

| | Avant | Après |
|---|---|---|
| FCP | 3,1 s | **1,5 s** |
| LCP | 9,3 s | **3,6 s** |
| CLS | 0,208 | **0,02** |
| Speed Index | 3,1 s | **1,5 s** |
| TBT | — | 20 ms |

Ce qui a produit ces gains, dans l'ordre d'importance :

- **Le hero n'attend plus Firebase.** `.hero-bg` était maintenu à `opacity:0`
  jusqu'à une réponse de la base. C'était la cause du LCP à 9,3 s.
  Il est désormais `opacity:1!important` d'entrée.
- **Le bloc `<style>` mobile a été déplacé en fin de `<body>` vers le `<head>`.**
  C'était la cause unique du CLS à 0,208 : la page se dessinait, puis se
  réorganisait quand la règle arrivait.
- **Firebase Auth sorti du chemin critique** (`firebase-auth.js`). Il déclenchait
  une iframe de 93 Ko depuis une quatrième origine et un appel `getProjectConfig`
  de 944 ms. Il est maintenant lancé en `requestIdleCallback`, et le prénom est
  lu depuis `localStorage` (`mdpDejaConnecte`) pour éviter tout accès réseau.
- **Polices auto-hébergées et sous-ensemblées** dans `polices/` — Lato 300/400/700
  et Playfair Display 400/400i/700, en latin et latin-ext. Plus aucun appel à
  Google Fonts. ~113 Ko retirés du chemin critique.
- **Images redimensionnées** : mosaïque en `-800` sur ordinateur, `-500` sur
  mobile ; `.ap1`–`.ap4` en `-500` ; fond Évasion en `IMG_1073-fond-mob.webp`.
- **`content-visibility:auto`** sur `.mosaic-grid`, `.about-photo-grid`,
  `.video-wrap` — diffère le rendu *et* le chargement des images hors écran.

### Le bug de la page blanche

Signalé par le client comme « le site charge dans le vide » chez certains
visiteurs. Deux causes, toutes deux corrigées :

- `effects-extra.js` mettait `document.body.style.opacity = '0'` et n'attendait
  que `window.load` pour le rétablir. **Une seule ressource bloquée laissait la
  page blanche indéfiniment.** Il y a maintenant trois filets : `DOMContentLoaded`,
  `load`, et un `setTimeout` de 1 500 ms.
- `app/app.css` avait un `@import` bloquant — même classe de panne.

Tous les accès à Firebase sont désormais protégés par
`if (typeof firebase === 'undefined' || !firebase.database) { … }`, avec un
rappel d'erreur. Le site fonctionne intégralement sans Firebase.

- **Polices de secours aux mêmes dimensions** (`style.css`, décembre 2026) :
  « Lato secours », « Playfair secours » et leurs versions Android reprennent la
  largeur des vraies polices. CLS des pages intérieures : 0,14 → 0,000. Les piles
  s'écrivent `'Lato','Lato secours','Lato Android',sans-serif`.
- **Playfair Display** : un seul fichier variable pour 400 et 700 (il était
  téléchargé deux fois).
- `presentation.mp4` : 29 Mo → 7 Mo, et le passage couché remis droit.

### Accessibilité, SEO, bonnes pratiques

- **0 violation axe-core sur 89 pages** (le moteur exact de Lighthouse).
- **0 problème** aux contrôles SEO et bonnes pratiques sur 89 pages.
- **82 titres uniques sur 82 pages indexables** — plus aucun doublon.
- Liens `javascript:void(0)` convertis en `<button>` avec `aria-expanded`
  (bandeau cookies, menu « Plus ▾ » dans `chatbot.js`).
- Contraste : `--lavande` passé de `#7b6fa0` à `#706497`.

### SEO « autres animaux »

15 pages créées de zéro, 800 à 1 000 mots uniques chacune, avec JSON-LD
(LocalBusiness + Service + FAQPage + BreadcrumbList) :

- 1 page pilier : `garde-chat-domicile.html`
- 8 pages ville : Miramas, Istres, Salon, Martigues, Fos, Berre, Port-de-Bouc,
  Saint-Chamas
- 3 pages espèce : lapin/rongeur, poules, NAC
- 3 articles de fond

Une section `#autres-animaux` a été ajoutée à `index.html`.

### Réservation — bugs corrigés

- **1 chien + 3 chats en visite à domicile était refusé.** Le test portait sur
  « aucun chien », ce qui est faux : un chien peut être visité chez lui plutôt
  que mis en pension. Corrigé dans la validation du séjour en filtrant sur
  `dataset.visite !== '1'`.
- **Réservation acceptée sans adresse de visite** quand un chien partait en
  pension et que les chats étaient visités. Corrigé.
- **Les animaux autres que les chiens ne partaient pas dans l'e-mail.** Nouveau
  champ `hidden-animaux`, rempli au format `1 chien, 3 chats, 1 lapin`.
- `DEPL_MIRAMAS` remis de 10 à 0.

**112 combinaisons** (4 nombres de chiens × 4 compositions d'espèces × 7 services)
sont balayées par `tests/matrice.js` — toutes au vert.

### Comptes, fiches clients et envois (décembre 2026)

Du 5 août à décembre 2026, l'espace client affichait « Chargement… » à la place des
réservations : deux fonctions avaient été écrites **dans** une balise
`<script src="…">`, dont le contenu n'est jamais lu. Aucun test n'ouvrait cette page
avec un compte. Depuis :

- **`tests/test-code.js`** relit toutes les pages en une seconde ; `test-espace.js`
  ouvre l'espace client et l'application avec un compte ; `test-pannes.js` coupe la
  base, l'e-mail ou les deux. Ils tournent sur `tests/faux-firebase.js`, une base en
  mémoire qui applique **les mêmes droits que la vraie** (`droit()`) : à tenir à jour
  si les règles changent dans Firebase.
- **Une fiche `clients/<téléphone>` ne s'écrit jamais avec `set()`, toujours avec
  `update()`** : `set()` effaçait les chiens, les notes et la preuve des CGV. La clé
  vient de `mdpTelKey()` (06.12…, +33 6 12… → la même).
- Les animaux d'un compte sont dans `users/{uid}/chiens/{id}`, écrits avec `update()`,
  jamais `set()` : le site et l'application n'ont pas les mêmes champs et s'effaçaient
  l'un l'autre. L'ancien `users/{uid}/chien` n'est plus lu qu'en secours.
- **Jamais « demande envoyée » sans confirmation** de la base ou de l'e-mail. Sinon :
  message WhatsApp déjà écrit, téléphone, bouton pour réessayer (`_demandePasPartie`,
  `evPasPartie`, `pasPartie`). Firebase ne répond jamais sans réseau : toute attente
  passe par `mdpBorne()` (12 s).
- La gérance n'est prévenue que par **Web3Forms** (`mdpMail()`), EmailJS n'écrit qu'au
  client. Site, Forfait Évasion, application et annulations passent tous par là.
- Une attente réseau de l'application passe par `App.borne()`. Une date d'avis s'écrit
  avec `mdpDateAvis()` (« juin 2026 »), jamais « il y a 5 semaines », qui ne bouge plus.
  Deux avis écrits par des proches ne sont affichés ni sur le site ni dans l'application.
- Un visiteur ne peut lire ni les comptes ni les fiches : pas de contrôle du code
  parrain à l'écran, la gérance le vérifie.

### SEO multi-services (octobre 2026)

Problème du client : des demandes pour la pension, presque aucune pour chats,
promenades, visites. Causes trouvées : fiche Google en catégorie unique
« Pension pour chiens » ; accueil, menu et données structurées 100 % pension ;
aucune page promenade / garderie / toilettage ; pages chien et chat d'une même
ville sans aucun lien entre elles.

- **3 pages créées** : `promenade-chien.html`, `garderie-chien.html`,
  `toilettage-chien.html` (le toilettage est **ouvert** : confirmé par la
  cliente, le « bientôt disponible » a été retiré de Services et du chatbot).
- `garde-animaux-domicile-miramas.html` réécrite en page pilier « pet sitter ».
- Pas de page « pension » séparée : **l'accueil reste la page pension** (elle
  apporte les demandes actuelles), une seconde page la cannibaliserait.
- Accueil : titre élargi, ligne de services dans le H1, accès chats dans le
  hero (visible aussi sur mobile), 8 cartes de services liées, section
  `#autres-animaux` remontée (ajoutée aussi au script de réordonnancement).
- Menu : « Parrainage » remplacé par « Chats & NAC » (le menu ordinateur est
  plein) ; Parrainage reste en pied de page. Sur mobile, « Chats & NAC » est
  dans les entrées principales (`chatbot.js`).
- Bloc « Nos services » dans **tous** les pieds de page (`div.pied-services` —
  surtout pas un `<nav>`, que `style.css` fixe en haut de l'écran).
- JSON-LD : entité unique `@id` `https://miloudogsprovence.fr/#entreprise`,
  lien vers la fiche Google (`hasMap`, CID 15388702352928937936), catalogue
  complet des services. **`streetAddress` retirée partout** : l'adresse est
  confidentielle (communiquée à la confirmation) et la fiche Google est en zone
  desservie. Elle reste dans l'e-mail EmailJS de `reservation.html`.
- Nombre d'avis : **99** (dit par la cliente et saisi dans l'administration le 25 décembre 2026 ; Firebase le
  réécrit à l'exécution, les pages l'ont aussi en dur : changer les deux).
- Pages ville chien (8 communes) : section promenade / visites / chat de la
  ville ; pages ville chat : lien retour vers le chien de la même ville.
- `preview-design.html` passé en `noindex`.

### Refonte de décembre 2026

Audit complet, puis correction de tout ce qu'il avait trouvé.

- **Réservation débloquée** : clients de loin (visio + premières 24 h), compte
  demandé après l'envoi et non pendant, prix du simulateur, du formulaire et de
  l'application identiques.
- **Pages de communes** : 43 pages, chacune avec ses faits, ses prix réels trajet
  compris et ses communes voisines. Les visites à domicile ne sont pas annoncées
  à Vitrolles, Aix, Arles, Avignon, Marseille, Éguilles, Cavaillon, dans les
  Alpilles et sur la Côte Bleue (trop loin).
- **Clients de loin** : aéroport, croisières, Village des Marques, sud de la
  France, vacances en Provence, page en anglais. Transport annoncé jusqu'à 60 km
  environ : au-delà de 65 km, la loi demande une autorisation.
- **Lisible sans JavaScript** : avis, galerie et questions écrits en dur (les
  robots des IA n'exécutent pas le JavaScript). `llms.txt` à la racine.
- **Promesses vérifiables seulement** : ACACED annoncée **pour les chiens** ;
  « CHPPiL » (et non CHLPPi) ; « 5 ans d'expérience », « n° 1 de la région » et la
  comparaison avec « le chenil » retirés ; CGV `v6-2026` ; mentions légales
  complétées ; pas de bandeau cookies (mesure d'audience exemptée, carte Google
  au clic seulement).
- **Un `<nav>` sans `aria-label` est le menu, fixe en haut** ; tout autre `<nav>` doit en
  avoir un, sinon il recouvre le logo et le menu (c'est arrivé à la page en anglais).
- **Barre du bas** (`#mdp-cta-bar`, `chatbot.js`) : absente si la page a la sienne
  (`.ev-barre` du Forfait Évasion), en anglais sur une page `lang="en"`.
- **Couleurs des textes** : à vérifier avec `tests/contraste-pixels.py`, axe ne voit rien
  sur un dégradé. Blanc sur fond foncé : 0,7 d'opacité au moins.
- **Menu** : bouton jusqu'à 1023 px, une seule ligne au-delà (`tests/menu.js`).
- **Robot** (`chatbot.js`) : un mot-clé compte s'il commence un mot, et il pèse sa
  longueur. Toute nouvelle réponse se teste avec `tests/test-robot.js`. Ses liens sont
  posés tout seuls (`miloudogsprovence.fr/page.html`, le numéro, « page Réservation »),
  et chaque réponse finit par « Voir mon prix » et « Demander sur WhatsApp ».
- `firebase-auth.js` réécrit à l'exécution les « N avis » écrits **en chiffres**
  avec le nombre de l'administration : écrire les autres nombres en lettres.
- Photos venues de Wikimedia Commons : garder le crédit `.v-credit` (licence).

---

## Régressions déjà commises — ne pas les refaire

Ce sont de vraies erreurs, mesurées puis annulées. Elles paraissent toutes
raisonnables sur le papier.

1. **`fetchpriority="high"` sur le préchargement du hero.** Faisait passer 108 Ko
   d'image *devant* le CSS bloquant. FCP : 3,1 s → **5,5 s**. Retiré.
2. **Première tentative d'auto-hébergement des polices.** CLS mesuré à 0,208 →
   **0,364** sur 8 exécutions. Annulée entièrement, puis refaite avec succès une
   fois la vraie cause du CLS (le bloc `<style>` mal placé) corrigée.
3. **Sous-ensemble de polices trop agressif.** Avait supprimé `²` (2 000 m²), `©`,
   `›` (fil d'Ariane), `ᵉʳ`. Refait avec le latin-1 complet ; les 135 caractères
   réellement présents sur le site sont couverts.
4. **Mesures faites à 9 Mb/s** alors que Lighthouse teste à **1,6 Mb/s, 150 ms,
   processeur ÷4**. Les chiffres annoncés étaient optimistes de plusieurs
   secondes. Utiliser `tests/lh.js`, qui applique le bon bridage.
5. **Changements de niveau de titre (`<h4>` → `<h2>`)** qui orphelinent les
   sélecteurs CSS. `.fp-col h4{…}` a dû être élargi en `.fp-col h2,.fp-col h3,
   .fp-col h4{…}`. Toujours vérifier les styles calculés dans le navigateur.

---

## État actuel et limites connues

**Notes PageSpeed** — le client observe une **variabilité forte : 98 un essai,
60 le suivant**. Ce point n'est **pas élucidé**. Hypothèse avancée mais non
vérifiée : cache froid du CDN GitHub Pages. C'est le sujet technique en cours.

- Accessibilité, bonnes pratiques et SEO ne dépendent **pas** de l'hébergement :
  ils sont directement actionnables.
- La performance mesurée en local ne peut pas coïncider avec GitHub Pages
  (en-têtes de cache, CDN réel, Firebase réel).
- **En-têtes de cache (628 Kio)** : limite de GitHub Pages. Il faudrait mettre
  Cloudflare devant le domaine pour les corriger. Décision du client à prendre.

**Lighthouse 13.4.1** est la version utilisée par PageSpeed (confirmé sur les
captures du client). L'installer en local permet de reproduire ses notes.

---

## Ce qui reste à faire

- **Élucider la variabilité 98 → 60** sur PageSpeed.
- Côté cliente, hors du site : fiche Google (catégories et services), Bing Places,
  annuaires (chien.com, Aladom, Justacoté, PagesJaunes…), avis récents, lien depuis
  Milou Compagnie. C'est ce qui pèse le plus sur les recherches locales et les IA.
- Dans l'administration : remise à 10 et 15 %, déplacement à 5 € conseillé.
- `preview-design.html` : ancienne maquette avec de vieux prix, en `noindex`. À
  supprimer si la cliente est d'accord.

Un plan validé mais **non implémenté** existe pour présenter le devis de
réservation au format de la facture (postes datés, sous-total, remise chiffrée
en euros). Il se trouve dans l'historique de plan, pas dans le dépôt.

---

## Tests

Voir `tests/LISEZMOI.md`. En résumé :

```bash
python3 tests/serveur.py &          # sert le dépôt sur :8899, avec gzip
node tests/matrice.js               # 112 combinaisons de réservation (0, 1, 2 ou 3 : une partie)
node tests/test-etapes.js           # ordre des étapes, client connu, client connecté
node tests/test-adresse.js          # 9 façons de donner son adresse
node tests/test-envoi.js            # ce que reçoivent l'administration et les e-mails
node tests/test-code.js             # le code de toutes les pages, en une seconde
node tests/test-espace.js           # espace client et application, avec un compte
node tests/test-pannes.js           # base ou e-mail en panne (envois | fiches : une partie)
node tests/a11y-etapes.js           # accessibilité de chaque étape du formulaire
node tests/a11y.js index.html …     # accessibilité (axe-core)
node tests/a11y-ouvert.js           # menu, robot, questions, barre du bas : une fois ouverts
python3 tests/contraste-pixels.py index.html …   # textes trop pâles, mesurés sur l'écran
node tests/lh.js index.html …       # vitesse, bridage Lighthouse exact
python3 tests/similarite.py         # ressemblance entre pages (14 % au plus)
node tests/test-prix-articles.js    # prix des pages = prix du formulaire
node tests/menu.js                  # menu à 21 largeurs
```

Le serveur de test **compresse en gzip** comme GitHub Pages ; un
`python3 -m http.server` ordinaire fausse toute mesure de vitesse.
