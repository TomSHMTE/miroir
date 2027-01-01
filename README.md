# Mirodoku

Puzzle mobile à niveaux : on colorie d'un côté du miroir, le reflet apparaît de l'autre.

- `www/` : le jeu (HTML et JavaScript), en ligne sur https://tomshmte.github.io/miroir/ et emballé en appli Android avec Capacitor.
- `www/puzzle.js` : le moteur (solveur logique, contrôle d'unicité, générateur).
- `www/infini.js` : les recettes de niveaux, et la suite sans fin après le niveau 1000. `www/fabrique.js` la fait tourner en arrière-plan.
- `scripts/check-endless.js` : contrôle la suite sans fin (logique, solution unique, doublons).
- `scripts/make-levels.js` : fabrique l'aventure `www/levels.json` et les essais `www/levels-essais.json` (`npm run levels`).

## Appli Android

- `npm run app` prépare la version publique dans `dist/` (`scripts/build-app.js` retire les écrans d'essai et « Débloquer tous les niveaux ») puis met à jour `android/`.
- `.github/workflows/android.yml` compile à chaque changement, joue sur un téléphone Android simulé (`scripts/test-android.mjs`) et dépose les fichiers sur la branche `sorties-android` : appli d'essai, paquet à signer, captures.
- Identifiant : `io.github.tomshmte.miroir`, définitif après le premier envoi. Le nom affiché, lui, peut changer (`capacitor.config.json`, `strings.xml`).
- Le jeu ne demande que la vibration, pas internet. À remettre dans `AndroidManifest.xml` le jour des pubs, avec `www/confidentialite.html` et les formulaires de la Play Console.
- La clé de signature ne va jamais dans ce dépôt.
- Icône : `store/icone.svg`. Bannières : `store/banniere-fr.png` et `-en.png`. Captures : `store/captures-fr/` et `-en/`, refaites par `store/captures.mjs`. Licences : `licences/LISEZMOI.md`.

## Langues

Le jeu suit la langue du téléphone (français ou anglais, l'anglais servant pour toutes les autres). Le joueur peut la changer dans les réglages du jeu ou dans ceux d'Android. Tous les textes sont dans `www/textes.js`. Pour tester : `?langue=en`.

## Écrans cachés

- https://tomshmte.github.io/miroir/?essais : mécaniques difficiles à valider (grand miroir, courant, collées/séparées, tout à la fois).
- https://tomshmte.github.io/miroir/?choix : la boutique des 7 ambiances ; `?style=canal` (ou `etang`, `bois`, `encre`, `couleurs`, `contraste`) en ouvre une directement. Code : `www/themes.css` et `THEMES` dans `www/game.js`.

## Affichage

Le style neutre `lac` est la référence : on règle d'abord la lisibilité là. Les chiffres de présence sont nus, uniquement dans le reflet : le long du miroir et sur le bord. Ils pâlissent quand le compte est bon. Chaque pack pourra avoir les siens (variables `--clue`, `--clueOk`, `--clueHid`).

Le reflet a la même taille que le jeu. Le miroir est couché ou debout selon le niveau (`co`). Sur un téléphone de 411 × 740, une case normale fait au moins 48 px. Les grands miroirs (`big`) descendent à 33 px de large : sous 44 px, le crayon passe en visée (la case se colorie quand on lève le doigt).

## Chapitres (1000 niveaux, 50 par chapitre)

1. **Reflet** : le principe, miroir couché.
2. **Vitre** : le miroir se redresse.
3. **Envers** : on joue de l'autre côté du miroir.
4. **Lanternes** : une case dont le chiffre compte les reflets coloriés autour d'elle.
5. **Brume** : des chiffres cachés (`?`).
6. **Étoiles** : des cases que le reflet doit couvrir.
7. à 20. Tout se mélange, avec une difficulté qui monte en dents de scie. À partir du niveau 510, un grand miroir tous les 10 niveaux.

La difficulté se mesure en « et si » (`steps`) : le nombre de fois où il faut imaginer un coup et voir s'il coince.

## Après le niveau 1000

Le téléphone fabrique les grilles lui-même, sans connexion. Le numéro du niveau sert de graine : tout le monde a la même grille. Cinq grilles sont préparées d'avance. Si une recette change dans `www/infini.js`, augmenter `VERSION` et relancer `node scripts/check-endless.js`.

## Mise en page et animations

Toutes les mesures (marge d'écran, espaces, arrondis, tailles de texte) sont en haut de `www/style.css`, dans `:root` : on s'en sert partout, on n'en invente pas d'autres. L'épaisseur des boutons et des cases est dessinée à l'intérieur de leur boîte, et `fit()` pose les cases sur des pixels entiers.

L'eau, la vitre et les étincelles sont dessinées par `www/effets.js` (canvas, 30 images par seconde, dessin allégé tout seul si le téléphone peine, arrêt complet hors du jeu et de l'accueil). Le jeu les appelle dans la partie « Les moments » de `www/game.js`. Une ligne ou une colonne réussie est fêtée une seule fois, jamais si son chiffre est caché : cela donnerait sa valeur. Si le téléphone demande moins d'animations, tout reste immobile.

## Étoiles et ambiances

Chaque niveau rapporte sa meilleure réussite (`starSum()`, gardée dans `mirodoku-fait`) : rejouer ne rapporte que si on fait mieux. Les étoiles dépensées sont comptées à part (`mirodoku-ambiances`), et les compteurs montrent ce qu'il reste (`purse()`).

La boutique (écran `#style`) débloque les ambiances avec ces étoiles. Les prix sont dans `THEMES` (`cost`), en haut de `www/game.js` : Lac au matin et Contraste fort sont offerts (le second sert à bien voir, il doit le rester), Jardin d'eau coûte 150 étoiles (environ 55 niveaux) et Fenêtres du soir 450 de plus (environ 220 niveaux). Les trois autres ont `cost: null` : affichées « Bientôt », elles sont réservées aux packs payants et au classement. Une ambiance se compose d'une ligne dans `THEMES`, d'un bloc dans `www/themes.css`, d'un paysage `w-xxx` dans `www/index.html` et de ses mots dans `www/textes.js`.

Dans l'appli Android, `Fond.java` peint la fenêtre derrière le jeu aux couleurs de l'écran, pour les téléphones où le jeu s'arrête aux barres du système.

## Aides et pubs

Stock commun à tous les niveaux (`AIDS` et `bag` dans `www/game.js`) : Astuce (3 au départ), Bouée au niveau 20, Vague au 60, Éclaircie au 210. À chaque déblocage : une démo et une utilisation offerte. Première réussite d'un niveau multiple de 10 : une Astuce ; multiple de 20 : en plus, une autre aide, à tour de rôle.

Effet mesuré sur les niveaux normaux 501 à 1000 (« et si » restants, 7,9 au départ) : Astuce 6,4 ; Vague 3,7 ; Éclaircie 3,6.

Pubs : une contre une aide vide (ou une Bouée à la dernière vie), et une entre deux grilles quand le joueur a joué `AD_GAP` secondes depuis la dernière (300), jamais avant le niveau 15 ni en pleine partie. `ADS = false` tant qu'AdMob n'est pas branché : simulées dans la version web, offertes dans l'appli d'essai.

## Mécaniques à l'essai

- **Courant** (`shift`) : le reflet d'une rangée glisse d'une case, avec retour de l'autre côté.
- **Collées, séparées** (`rowK`, `colK`) : 1 = toutes les cases de la rangée se touchent, 2 = aucune ne se touche.
