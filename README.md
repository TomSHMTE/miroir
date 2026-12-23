# Mirodoku

Puzzle mobile à niveaux : on colorie d'un côté du miroir, le reflet apparaît de l'autre.

- `www/` : le jeu (HTML et JavaScript), en ligne sur https://tomshmte.github.io/miroir/ et bientôt emballé en appli Android avec Capacitor.
- `src/puzzle.js` : le moteur (solveur logique, contrôle d'unicité, générateur).
- `scripts/make-levels.js` : fabrique l'aventure `www/levels.json` et les essais `www/levels-essais.json` (`npm run levels`).

## Écrans cachés

- https://tomshmte.github.io/miroir/?essais : mécaniques difficiles à valider (grand miroir, courant, collées/séparées, tout à la fois).
- https://tomshmte.github.io/miroir/?choix : les 7 ambiances. `lac` est le style de base, les autres (`canal`, `etang`, `bois`, `encre`, `couleurs`, `contraste`) serviront de packs. Code : `www/themes.css` et `THEMES` dans `www/game.js`.

## Affichage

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

## Mécaniques à l'essai

- **Courant** (`shift`) : le reflet d'une rangée glisse d'une case, avec retour de l'autre côté.
- **Collées, séparées** (`rowK`, `colK`) : 1 = toutes les cases de la rangée se touchent, 2 = aucune ne se touche.
