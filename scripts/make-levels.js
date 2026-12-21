// Fabrique le pack de niveaux : node scripts/make-levels.js
// Écrit www/levels.json, du plus facile au plus dur.
import { writeFileSync } from 'node:fs';
import { generate, rng, solveLogically, countSolutions } from '../src/puzzle.js';

// Paliers : [lignes, colonnes, nombre de niveaux, candidats tirés par niveau]
const BANDS = [
  [3, 3, 10, 6],
  [4, 3, 10, 6],
  [4, 4, 15, 8],
  [5, 4, 20, 8],
  [5, 5, 25, 10],
  [6, 5, 25, 10],
  [6, 6, 25, 12],
  [7, 6, 20, 12],
];

const rand = rng(20261221);
const levels = [];
const seen = new Set();
for (const [n, m, count, tries] of BANDS) {
  const pool = [];
  while (pool.length < count * tries) {
    const p = generate(n, m, rand);
    if (!p) continue;
    const key = p.sol.join(',') + '|' + p.blocked.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    pool.push(p);
  }
  pool.sort((a, b) => a.difficulty - b.difficulty);
  // Prend des niveaux répartis sur toute la plage de difficulté du palier.
  for (let i = 0; i < count; i++) levels.push(pool[Math.floor((i + 0.5) * pool.length / count)]);
}

// Contrôle final : chaque niveau a une solution unique, trouvable sans deviner.
for (const p of levels) {
  if (countSolutions(p, 2) !== 1 || !solveLogically(p).solved) throw new Error('Niveau invalide');
}

const out = levels.map((p, i) => ({ id: i + 1, n: p.n, m: p.m, rows: p.rows, cols: p.cols, blocked: p.blocked, sol: p.sol, steps: p.steps, rounds: p.rounds, difficulty: p.difficulty }));
writeFileSync(new URL('../www/levels.json', import.meta.url), '[\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');

const byBand = BANDS.map(([n, m]) => {
  const l = out.filter(o => o.n === n && o.m === m);
  return `${n}x${m} : ${l.length} niveaux, difficulté ${l[0].difficulty} à ${l.at(-1).difficulty}, chaîne de ${Math.min(...l.map(o => o.rounds))} à ${Math.max(...l.map(o => o.rounds))} vagues`;
});
console.log(out.length + ' niveaux écrits\n' + byBand.join('\n'));
