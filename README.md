# Mirodoku

Puzzle mobile à niveaux : on colorie d'un côté du miroir, le reflet apparaît de l'autre.

- `www/` : le jeu (HTML et JavaScript), en ligne sur https://tomshmte.github.io/miroir/ et bientôt emballé en appli Android avec Capacitor.
- `src/puzzle.js` : le moteur (solveur logique, contrôle d'unicité, générateur).
- `scripts/make-levels.js` : fabrique les 4 packs `www/levels-<disposition>.json` (`npm run levels`).

## Versions à tester

Écran de choix : https://tomshmte.github.io/miroir/?choix (4 dispositions × 7 ambiances).
Lien direct : `?style=<ambiance>&vue=<disposition>`. Les anciens liens `?v=couche` et `?v=debout` marchent toujours.

- Dispositions : `couche-egal`, `couche-fin`, `debout-egal`, `debout-fin`. « égal » : reflet de la même taille que le jeu ; « fin » : reflet à 56 %.
- Ambiances : `canal`, `lac`, `etang`, `bois`, `encre`, `couleurs`, `contraste` (`www/themes.css` et `THEMES` dans `www/game.js`).

Règle d'affichage : les cases prennent toute la place disponible, avec au moins 48 px par case à toucher sur un téléphone de 411 px de large. Les formes de grilles sont choisies pour ça dans `scripts/make-levels.js`.

## Chapitres (1000 niveaux, 50 par chapitre)

1. **Reflet** : le principe.
2. **Envers** : on joue de l'autre côté du miroir.
3. **Lanternes** : une case dont le chiffre compte les reflets coloriés autour d'elle.
4. **Brume** : des chiffres cachés (`?`).
5. **Étoiles** : des cases que le reflet doit couvrir.
6. à 20. Tout se mélange, avec une difficulté qui monte en dents de scie.
