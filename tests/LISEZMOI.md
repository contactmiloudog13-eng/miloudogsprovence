# Suite de tests — Milou Dogs Provence

Tests automatisés écrits pendant les sessions d'audit. Ils pilotent un vrai
Chromium et vérifient le site tel qu'un client le voit, pas le code source.

## Mise en route

```bash
cd tests
npm init -y
npm i playwright-core axe-core lighthouse
npx playwright install chromium      # ou : export CHROME=/chemin/vers/chrome
```

Tous les scripts lisent la variable d'environnement `CHROME` pour trouver le
navigateur ; sans elle ils utilisent le chemin du conteneur d'origine.

## Le serveur local

Les tests attaquent `http://localhost:8899`. GitHub Pages compresse les fichiers
texte en gzip ; un `python3 -m http.server` ordinaire ne le fait pas, ce qui
fausse toute mesure de vitesse. D'où `serveur.py`, qui reproduit ce comportement :

```bash
python3 tests/serveur.py &              # sert la racine du dépôt sur le port 8899
python3 tests/serveur.py /autre/dossier 8898 &   # une autre version, pour comparer
```

## Les scripts

### Parcours et non-régression

| Script | Ce qu'il vérifie |
|---|---|
| `test.js` | Page d'accueil, tarifs, FAQ, liens, contenu éditorial |
| `test-resa.js` | Formulaire de réservation : étapes, calculs, validation |
| `test-etapes.js` | L'ordre du formulaire : séjour et prix, coordonnées, envoi ; client déjà venu, client connecté |
| `test-adresse.js` | Neuf façons de donner son adresse (visite, transport), services en panne compris |
| `test-envoi.js` | Ce qu'une demande envoie, comparé à `envoi-reference.json` ; `--ecrire` enregistre une nouvelle référence |
| `test-pannes.js` | Base ou e-mail en panne, pour le site, le Forfait Évasion et l'application : rien ne se perd, aucun faux « envoyé », aucune fiche client écrasée ; `envois` ou `fiches` pour une seule partie |
| `test-espace.js` | L'espace client **avec un compte** : réservations, annulation, avis, animaux, profil ; puis les six écrans de l'application, leur accessibilité, et ce qui s'affiche sans réseau |
| `test-code.js` | Sans navigateur, en une seconde : chaque script se lit, aucun code dans une balise `<script src>`, aucun fichier manquant |
| `test-visite.js` | Visite à domicile, seule ou combinée avec une pension |
| `test-mobile.js` | Affichage mobile, débordements, zones tactiles |
| `test-carnet.js` | Espace client et carnet |
| `test-seo.js` | Balises, JSON-LD, sitemap |
| `menu.js` | Menu du haut : 21 largeurs × 3 états (visiteur, cliente, Firebase absent) |
| `nav.js` | Menu « Mon espace » |
| `test-robot.js` | 36 questions de clients posées au robot du site |

### Prix et textes

| Script | Ce qu'il vérifie |
|---|---|
| `test-simulateur.js` | Le simulateur de l'accueil et le formulaire donnent le même prix (84 cas) |
| `test-prix-articles.js` | Les prix écrits dans les pages sont ceux du formulaire (36 prix) |
| `test-prix-app.js` | L'application et le site donnent le même prix (51 gardes) |
| `similarite.py` | Ressemblance entre les pages, deux à deux : **14 % au plus** |
| `matrice.js` | **112 combinaisons** du formulaire, balayées systématiquement |

`matrice.js` est le plus utile après toute modification de `reservation.html` :
il croise 4 nombres de chiens × 4 compositions d'espèces × 7 services, remplit
tout ce que le formulaire affiche, et contrôle la validation, le prix, et les
champs transmis à l'administration. `node tests/matrice.js 0`, `1`, `2` et `3`
lancés en parallèle vont quatre fois plus vite.

`envoi-reference.json` ne doit jamais contenir l'adresse exacte : le dépôt est
public. `test-envoi.js` la remplace par « (confidentielle) ».

`faux-firebase.js` est une base en mémoire pour les tests : elle garde ce qu'on lui
écrit et refuse ce que les vraies règles refusent (fonction `droit()`). Un test qui
accepte tout ne voit pas les fonctions que la vraie base bloque.

### Qualité mesurée comme Lighthouse

| Script | Ce qu'il mesure |
|---|---|
| `a11y.js` | Accessibilité avec **axe-core**, le moteur exact de Lighthouse |
| `a11y-etapes.js` | La même chose à chaque étape du formulaire, options ouvertes, à 3 largeurs |
| `a11y-ouvert.js` | Ce qui n'apparaît qu'au clic ou en faisant défiler : menu, robot, questions, photo en grand, barre du bas ; `--defile page…` pour contrôler vite beaucoup de pages |
| `contraste-pixels.py` | Le contraste mesuré sur les pixels : axe s'abstient dès qu'un texte est posé sur un dégradé ou une photo |
| `seo-bp.js` | Les contrôles SEO et « bonnes pratiques » de Lighthouse |
| `lh.js` | FCP / LCP / CLS avec le bridage réseau **exact** de Lighthouse |
| `mobile-vs-bureau.js` | Le même code sous les deux profils, chiffres à l'appui |
| `contraste.js` | Contraste des couleurs |
| `visuel.js` | Rendu |

Usage : `node tests/a11y.js index.html reservation.html faq.html …`

`PORT=8898 node tests/lh.js index.html` mesure la version servie sur un autre port.
Sur 89 pages, lancer trois paquets en parallèle : chaque script tient alors sous
deux minutes.

## Pièges connus du harnais

Trois comportements du site ressemblent à des bugs quand on teste, mais sont
voulus. Ils sont documentés ici pour ne pas être « corrigés » par erreur.

1. **L'étape 2 est sautée** pour un client connecté dont on connaît le téléphone et
   l'animal. S'il a plus d'animaux que demandé, elle s'affiche pour qu'il choisisse.
2. **Sans chien**, le bloc « quel service » est masqué et la visite à domicile
   est activée d'office. Les services réservés au chien sont alors sans objet.
3. **`toggleAnimal(k, on)` exige son second argument.** Appelée sans lui, elle
   **retire** l'animal au lieu de l'ajouter.

## Le bridage de Lighthouse

Pour mesurer la vitesse honnêtement, il faut ces réglages — pas du « bon Wi-Fi ».

|  | Mobile | Bureau |
|---|---|---|
| Débit descendant | 1,6 Mb/s | 10 Mb/s |
| Latence | 150 ms | 40 ms |
| Processeur | ÷ 4 | normal |
| Écran | 412 × 823 @ 1,75 | 1350 × 940 @ 1 |

Seuils à tenir : FCP ≤ 1,8 s · LCP ≤ 2,5 s · CLS ≤ 0,1.
