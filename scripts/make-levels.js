// Fabrique un pack de niveaux : node scripts/make-levels.js debout|couche
// Écrit www/levels-<version>.json : 1000 niveaux en chapitres de 50.
//   debout : miroir vertical, grilles étroites et hautes (peu de colonnes).
//   couche : miroir couché (lac), grilles larges et basses (peu de lignes).
// Les 6 premiers chapitres apportent chacun une nouveauté ;
// ensuite tout se mélange, avec une difficulté qui monte doucement.
import { writeFileSync } from 'node:fs';
import { generate, rng, solveLogically, countSolutions } from '../src/puzzle.js';

const VERSION = process.argv[2] === 'debout' ? 'debout' : 'couche';
const PER = 50;     // niveaux par chapitre
const CANDS = 3;    // grilles tirées par niveau, on garde celle qui suit la courbe
const lerp = (a, b, t) => a + (b - a) * t;
const pick = (arr, t) => arr[Math.min(arr.length - 1, Math.floor(t * arr.length))];

// Formes de grilles [lignes, colonnes]. On les écrit pour la version « debout »
// (étroites et hautes) ; la version « couché » prend les mêmes, retournées.
// En « debout », la largeur du téléphone limite tout : au plus 4 colonnes, et
// on gagne en hauteur ce qu'on perd en largeur.
const shape = ([n, m]) => VERSION === 'debout' ? (m >= 5 ? [Math.min(n + 1, 10), 4] : [n, m]) : [m, n];
const SIDE = { debout: ['classique', 'envers'], couche: ['portrait', 'portrait-envers'] }[VERSION];
// Côté où l'on joue : 0 = côté normal, 1 = de l'autre côté.
const sideFor = (pattern, i) => SIDE[pattern === 'normal' ? 0 : pattern === 'envers' ? 1 : i % 2];

const INTRO = [
  { name: 'Reflet', size: t => pick([[3, 3], [4, 3], [5, 3], [5, 4], [5, 4], [6, 4], [6, 4], [7, 4], [7, 4], [7, 5]], t), side: () => 'normal', opt: () => ({}) },
  { name: 'Envers', size: t => pick([[4, 3], [5, 4], [6, 4], [7, 4], [7, 5]], t), side: i => i < 15 ? 'envers' : 'mix', opt: () => ({}) },
  { name: 'Lanternes', size: t => pick([[4, 4], [5, 4], [6, 4], [7, 4], [7, 5]], t), side: () => 'mix', opt: t => ({ numberRate: lerp(0.35, 0.8, t) }) },
  { name: 'Brume', size: t => pick([[5, 4], [6, 4], [7, 4], [7, 5], [8, 5]], t), side: () => 'mix', opt: t => ({ numberRate: 0.6, hide: Math.round(lerp(1, 3, t)) }) },
  { name: 'Étoiles', size: t => pick([[5, 4], [6, 4], [7, 5], [8, 5]], t), side: () => 'mix', opt: t => ({ numberRate: 0.6, starRate: lerp(0.15, 0.3, t), hide: Math.round(lerp(0, 2, t)) }) },
];
const MIX_NAMES = ['Source', 'Rivière', 'Cascade', 'Lagune', 'Marée', 'Glacier', 'Aurore', 'Orage', 'Fjord', 'Mirage', 'Banquise', 'Récif', 'Tempête', 'Grand large', 'Abysse'];
const MIX = MIX_NAMES.map((name, b) => {
  const B = b / (MIX_NAMES.length - 1);
  return {
    name,
    size: t => pick(B < 0.3 ? [[6, 4], [7, 4], [7, 5], [8, 4]] : B < 0.7 ? [[7, 4], [7, 5], [8, 5], [8, 5]] : [[7, 5], [8, 5], [9, 5], [9, 5]], t),
    side: () => 'mix',
    opt: t => ({
      numberRate: lerp(0.45, 1, B * 0.7 + t * 0.3),
      hide: Math.round(lerp(1, 5, B * 0.7 + t * 0.3)),
      starRate: 0.12,
      minSteps: Math.round(lerp(0, 3, B * 0.8 + t * 0.2)),
    }),
  };
});
const CHAPTERS = [...INTRO, ...MIX];

const rand = rng(VERSION === 'debout' ? 20261223 : 20261224);
const seen = new Set();
const levels = [];
const t0 = Date.now();
for (const ch of CHAPTERS) {
  for (let i = 0; i < PER; i++) {
    // Courbe en dents de scie : chaque chapitre repart un peu plus bas qu'il n'a fini.
    const t = i / (PER - 1);
    const [n, m] = shape(ch.size(t));
    const opt = ch.opt(t);
    const cands = [];
    let guard = 0;
    while (cands.length < CANDS && guard++ < 60) {
      const p = generate(n, m, rand, opt);
      if (!p) continue;
      const key = p.sol.join(',') + '|' + p.blocked.join(',') + '|' + p.rows.join(',');
      if (seen.has(key)) continue;
      seen.add(key);
      cands.push(p);
    }
    if (!cands.length) throw new Error(`Aucune grille ${n}x${m} pour ${ch.name} ${i + 1}`);
    cands.sort((a, b) => a.difficulty - b.difficulty);
    const p = cands[Math.round(t * (cands.length - 1))];
    levels.push({ ...p, world: ch.name, mode: sideFor(ch.side(i), i) });
  }
  process.stdout.write(`${ch.name} ✓ (${levels.length} niveaux, ${Math.round((Date.now() - t0) / 1000)} s)\n`);
}

// Contrôle final : solution unique, trouvable sans deviner.
for (const p of levels) if (countSolutions(p, 2) !== 1 || !solveLogically(p).solved) throw new Error('Niveau invalide');

// Étiquette de difficulté d'après la note, pour tout le pack.
const tier = d => d < 25 ? 'Facile' : d < 45 ? 'Moyen' : d < 80 ? 'Difficile' : d < 130 ? 'Très difficile' : 'Expert';
const out = levels.map((p, i) => ({
  id: i + 1, world: p.world, tier: tier(p.difficulty), mode: p.mode, n: p.n, m: p.m,
  rows: p.rows, cols: p.cols, blocked: p.blocked, stars: p.stars, numbers: p.numbers,
  sol: p.sol, difficulty: p.difficulty,
}));
writeFileSync(new URL(`../www/levels-${VERSION}.json`, import.meta.url), '[\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');
const count = {}; for (const o of out) count[o.tier] = (count[o.tier] || 0) + 1;
console.log(out.length + ' niveaux écrits. ' + Object.entries(count).map(([k, v]) => `${k} : ${v}`).join(', '));
