# Mirodoku

Puzzle mobile à niveaux : on colorie d'un côté du miroir, le reflet apparaît de l'autre.

- `www/` : le jeu (HTML et JavaScript), en ligne sur https://tomshmte.github.io/miroir/ et bientôt emballé en appli Android avec Capacitor.
- `src/puzzle.js` : le moteur (solveur logique, contrôle d'unicité, générateur).
- `scripts/make-levels.js` : fabrique `www/levels.json` (`npm run levels`).

## Deux versions à tester

- **Lac** (`?v=couche`) : miroir couché, on joue en haut, le reflet tombe dans l'eau. Grilles larges et basses.
- **Miroir** (`?v=debout`) : miroir debout, on joue à gauche, le reflet est dans une vitre. Grilles étroites (4 colonnes au plus) et hautes.

Chaque version a son pack : `www/levels-couche.json` et `www/levels-debout.json` (`node scripts/make-levels.js couche|debout`).

## Chapitres (1000 niveaux, 50 par chapitre)

1. **Reflet** : le principe.
2. **Envers** : on joue de l'autre côté du miroir.
3. **Lanternes** : une case dont le chiffre compte les reflets coloriés autour d'elle.
4. **Brume** : des chiffres cachés (`?`).
5. **Étoiles** : des cases que le reflet doit couvrir.
6. à 20. Tout se mélange, avec une difficulté qui monte en dents de scie.

Le reflet est tassé (60 %) : on ne le touche jamais, seule la grille de jeu a besoin de grandes cases.
