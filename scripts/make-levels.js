// Fabrique un pack de niveaux : node scripts/make-levels.js <disposition>
// Écrit www/levels-<disposition>.json : 1000 niveaux en chapitres de 50.
//   couche-egal : miroir couché, reflet de la même taille que le jeu.
//   couche-fin  : miroir couché, reflet plus fin.
//   debout-egal : miroir debout, reflet de la même taille que le jeu.
//   debout-fin  : miroir debout, reflet plus fin.
// Les formes de grilles sont choisies pour que chaque case à toucher fasse au
// moins 48 px sur un téléphone courant (la taille conseillée par Google).
import { writeFileSync } from 'node:fs';
import { generate, rng, solveLogically, countSolutions } from '../src/puzzle.js';

const LAYOUT = process.argv[2] ?? 'couche-egal';
// Formes [lignes, colonnes], de la plus petite à la plus grande.
const SHAPES = {
  'couche-egal': { debut: [[3, 3], [3, 4], [3, 4], [4, 4], [4, 4], [4, 5], [4, 5], [4, 5], [5, 5], [5, 5]], court: [[4, 4], [4, 5], [5, 5], [5, 5]], moyen: [[4, 5], [5, 5], [5, 5], [5, 6]], long: [[5, 5], [5, 6], [5, 6]] },
  'couche-fin': { debut: [[3, 3], [3, 4], [4, 4], [4, 4], [4, 5], [4, 5], [5, 5], [5, 5], [5, 6], [5, 6]], court: [[4, 4], [5, 5], [5, 5], [5, 6]], moyen: [[5, 5], [5, 6], [5, 6], [6, 6]], long: [[5, 6], [6, 6], [6, 6]] },
  'debout-egal': { debut: [[3, 3], [4, 3], [4, 3], [5, 3], [5, 3], [6, 3], [6, 3], [7, 3], [7, 3], [8, 3]], court: [[5, 3], [6, 3], [7, 3], [8, 3]], moyen: [[6, 3], [7, 3], [8, 3], [9, 3]], long: [[8, 3], [9, 3], [9, 3]] },
  'debout-fin': { debut: [[3, 3], [4, 3], [4, 3], [4, 4], [5, 4], [5, 4], [6, 4], [6, 4], [7, 4], [7, 4]], court: [[5, 4], [6, 4], [7, 4], [7, 4]], moyen: [[6, 4], [7, 4], [8, 4], [8, 4]], long: [[7, 4], [8, 4], [9, 4]] },
}[LAYOUT];
if (!SHAPES) throw new Error('Disposition inconnue : ' + LAYOUT);
const PER = 50;     // niveaux par chapitre
const CANDS = 3;    // grilles tirées par niveau, on garde celle qui suit la courbe
const lerp = (a, b, t) => a + (b - a) * t;
const pick = (arr, t) => arr[Math.min(arr.length - 1, Math.floor(t * arr.length))];

// Côté où l'on joue : 0 = côté normal, 1 = de l'autre côté du miroir.
const sideFor = (pattern, i) => pattern === 'normal' ? 0 : pattern === 'envers' ? 1 : i % 2;

const INTRO = [
  { name: 'Reflet', size: t => pick(SHAPES.debut, t), side: () => 'normal', opt: () => ({}) },
  { name: 'Envers', size: t => pick(SHAPES.court, t), side: i => i < 15 ? 'envers' : 'mix', opt: () => ({}) },
  { name: 'Lanternes', size: t => pick(SHAPES.court, t), side: () => 'mix', opt: t => ({ numberRate: lerp(0.35, 0.8, t) }) },
  { name: 'Brume', size: t => pick(SHAPES.moyen, t), side: () => 'mix', opt: t => ({ numberRate: 0.6, hide: Math.round(lerp(1, 3, t)) }) },
  { name: 'Étoiles', size: t => pick(SHAPES.moyen, t), side: () => 'mix', opt: t => ({ numberRate: 0.6, starRate: lerp(0.15, 0.3, t), hide: Math.round(lerp(0, 2, t)) }) },
];
const MIX_NAMES = ['Source', 'Rivière', 'Cascade', 'Lagune', 'Marée', 'Glacier', 'Aurore', 'Orage', 'Fjord', 'Mirage', 'Banquise', 'Récif', 'Tempête', 'Grand large', 'Abysse'];
const MIX = MIX_NAMES.map((name, b) => {
  const B = b / (MIX_NAMES.length - 1);
  return {
    name,
    size: t => pick(B < 0.5 ? SHAPES.moyen : SHAPES.long, t),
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

const rand = rng(20261223 + Object.keys({ 'couche-egal': 0, 'couche-fin': 1, 'debout-egal': 2, 'debout-fin': 3 }).indexOf(LAYOUT));
const seen = new Set();
const levels = [];
const t0 = Date.now();
for (const ch of CHAPTERS) {
  for (let i = 0; i < PER; i++) {
    // Courbe en dents de scie : chaque chapitre repart un peu plus bas qu'il n'a fini.
    const t = i / (PER - 1);
    const [n, m] = ch.size(t);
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
    levels.push({ ...p, world: ch.name, flip: sideFor(ch.side(i), i) });
  }
  process.stdout.write(`${ch.name} ✓ (${levels.length} niveaux, ${Math.round((Date.now() - t0) / 1000)} s)\n`);
}

// Contrôle final : solution unique, trouvable sans deviner.
for (const p of levels) if (countSolutions(p, 2) !== 1 || !solveLogically(p).solved) throw new Error('Niveau invalide');

// Étiquette de difficulté d'après la note, pour tout le pack.
const tier = d => d < 25 ? 'Facile' : d < 45 ? 'Moyen' : d < 80 ? 'Difficile' : d < 130 ? 'Très difficile' : 'Expert';
const out = levels.map((p, i) => ({
  id: i + 1, world: p.world, tier: tier(p.difficulty), flip: p.flip, n: p.n, m: p.m,
  rows: p.rows, cols: p.cols, blocked: p.blocked, stars: p.stars, numbers: p.numbers,
  sol: p.sol, difficulty: p.difficulty,
}));
writeFileSync(new URL(`../www/levels-${LAYOUT}.json`, import.meta.url), '[\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');
const count = {}; for (const o of out) count[o.tier] = (count[o.tier] || 0) + 1;
console.log(out.length + ' niveaux écrits. ' + Object.entries(count).map(([k, v]) => `${k} : ${v}`).join(', '));
