# Mirodoku

Puzzle mobile à niveaux : on colorie d'un côté du miroir, le reflet apparaît de l'autre.

- `www/` : le jeu (HTML et JavaScript), en ligne sur https://tomshmte.github.io/miroir/ et bientôt emballé en appli Android avec Capacitor.
- `src/puzzle.js` : le moteur (solveur logique, contrôle d'unicité, générateur).
- `scripts/make-levels.js` : fabrique `www/levels.json` (`npm run levels`).

## Chapitres (1000 niveaux, 50 par chapitre)

1. **Reflet** : le principe, miroir vertical.
2. **Envers** : on joue à droite.
3. **Lac** : miroir horizontal, on joue en haut.
4. **Lanternes** : une case dont le chiffre compte les reflets coloriés autour d'elle.
5. **Brume** : des chiffres cachés (`?`).
6. **Étoiles** : des cases que le reflet doit couvrir.
7. à 20. Tout se mélange (y compris « sous le lac » : on joue en bas), avec une difficulté qui monte en dents de scie.

Les grilles de 6 colonnes et plus passent en hauteur pour garder des cases assez grandes sur téléphone.
