# Miroir

Puzzle mobile à niveaux : on colorie d'un côté du miroir, le reflet apparaît de l'autre.

- `www/` : le jeu (HTML et JavaScript), en ligne sur https://tomshmte.github.io/miroir/ et bientôt emballé en appli Android avec Capacitor.
- `src/puzzle.js` : le moteur (solveur logique, contrôle d'unicité, générateur).
- `scripts/make-levels.js` : fabrique `www/levels.json` (`npm run levels`).

## Mondes

1. **Reflet** (facile) : miroir vertical, on joue à gauche.
2. **Envers** (moyen) : on joue à droite, chiffres et reflet à gauche. Arrivée des lanternes et des chiffres cachés.
3. **Lac** (difficile) : miroir horizontal, on joue en haut. Étoiles.
4. **Abysse** (très difficile) : les trois dispositions, beaucoup de chiffres cachés.

Lanterne : case grise dont le chiffre dit combien de reflets coloriés la touchent, diagonales comprises.
Étoile : case que le reflet doit couvrir. `?` : chiffre caché.
