// Fabrique le pack de niveaux : node scripts/make-levels.js
// Écrit www/levels.json, monde par monde, du plus facile au plus dur.
import { writeFileSync } from 'node:fs';
import { generate, rng, solveLogically, countSolutions } from '../src/puzzle.js';

// Mondes : nom, difficulté affichée, disposition, paliers [lignes, colonnes, niveaux], options.
//   classique : on joue à gauche, le reflet est à droite.
//   envers    : on joue à droite, le reflet et les chiffres sont à gauche.
//   portrait  : on joue en haut, le reflet est en bas (miroir horizontal).
//   mixte     : alterne les trois.
const WORLDS = [
  { name: 'Reflet', tier: 'Facile', mode: 'classique', bands: [[3, 3, 8], [4, 3, 8], [4, 4, 10], [5, 4, 12], [5, 5, 12], [6, 5, 10]], opt: {} },
  { name: 'Envers', tier: 'Moyen', mode: 'envers', bands: [[5, 5, 10], [6, 5, 10], [6, 6, 10]], opt: { numberRate: 0.4, hide: 1 } },
  { name: 'Lac', tier: 'Difficile', mode: 'portrait', bands: [[6, 6, 15], [7, 6, 15]], opt: { numberRate: 0.7, hide: 2, starRate: 0.1, minSteps: 1 } },
  { name: 'Abysse', tier: 'Très difficile', mode: 'mixte', bands: [[6, 6, 15], [7, 7, 15]], opt: { numberRate: 1, hide: 4, starRate: 0.1, minSteps: 3 } },
];
const TRIES = 8; // candidats tirés par niveau gardé

const rand = rng(20261221);
const levels = [];
const seen = new Set();
for (const w of WORLDS) {
  const mine = [];
  for (const [n, m, count] of w.bands) {
    const pool = [];
    let guard = 0;
    while (pool.length < count * TRIES && guard++ < count * TRIES * 20) {
      const p = generate(n, m, rand, w.opt);
      if (!p) continue;
      const key = p.sol.join(',') + '|' + p.blocked.join(',') + '|' + p.rows.join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      pool.push(p);
    }
    if (pool.length < count) throw new Error(`Pas assez de grilles ${n}x${m} pour ${w.name}`);
    pool.sort((a, b) => a.difficulty - b.difficulty);
    for (let i = 0; i < count; i++) mine.push(pool[Math.floor((i + 0.5) * pool.length / count)]);
  }
  const modes = ['classique', 'envers', 'portrait'];
  mine.forEach((p, i) => levels.push({ ...p, world: w.name, tier: w.tier, mode: w.mode === 'mixte' ? modes[i % 3] : w.mode }));
}

// Contrôle final : chaque niveau a une solution unique, trouvable sans deviner.
for (const p of levels) {
  if (countSolutions(p, 2) !== 1 || !solveLogically(p).solved) throw new Error('Niveau invalide');
}

const out = levels.map((p, i) => ({
  id: i + 1, world: p.world, tier: p.tier, mode: p.mode, n: p.n, m: p.m,
  rows: p.rows, cols: p.cols, blocked: p.blocked, stars: p.stars, numbers: p.numbers,
  sol: p.sol, steps: p.steps, rounds: p.rounds, difficulty: p.difficulty,
}));
writeFileSync(new URL('../www/levels.json', import.meta.url), '[\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');

for (const w of WORLDS) {
  const l = out.filter(o => o.world === w.name);
  const hidden = l.reduce((a, o) => a + [...o.rows, ...o.cols].filter(v => v == null).length, 0);
  const lant = l.reduce((a, o) => a + o.numbers.length, 0);
  const stars = l.reduce((a, o) => a + o.stars.reduce((s, x) => s + x.toString(2).split('1').length - 1, 0), 0);
  console.log(`${w.name} (${w.tier}) : niveaux ${l[0].id} à ${l.at(-1).id}, difficulté ${Math.min(...l.map(o => o.difficulty))} à ${Math.max(...l.map(o => o.difficulty))}, « et si » jusqu'à ${Math.max(...l.map(o => o.steps))}, ${lant} lanternes, ${stars} étoiles, ${hidden} chiffres cachés`);
}
