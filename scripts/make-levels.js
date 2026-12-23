// Fabrique les niveaux : node scripts/make-levels.js
//   www/levels.json         1000 niveaux, 20 chapitres de 50, miroirs couché et debout mêlés
//   www/levels-essais.json  grilles d'essai des mécaniques difficiles (?essais)
// Les formes sont choisies pour que chaque case à toucher fasse au moins 48 px
// sur un téléphone courant. Exception voulue : les « grands miroirs », un niveau
// sur 10 à partir du 510.
import { writeFileSync } from 'node:fs';
import { generate, rng, solveLogically, countSolutions, popcount } from '../src/puzzle.js';

const PER = 50, BIG_FROM = 510;
const lerp = (a, b, t) => a + (b - a) * t;
const pick = (arr, t) => arr[Math.min(arr.length - 1, Math.floor(t * arr.length))];

// Formes [lignes, colonnes] : [miroir couché, miroir debout].
const S = {
  debut: [[[3, 3], [3, 4], [3, 4], [4, 4], [4, 4], [4, 5], [4, 5], [5, 5]], [[3, 3], [4, 3], [5, 3], [5, 3], [6, 3], [7, 3], [8, 3]]],
  court: [[[4, 4], [4, 5], [5, 5]], [[5, 3], [6, 3], [7, 3], [8, 3]]],
  moyen: [[[4, 5], [5, 5], [5, 6]], [[6, 3], [7, 3], [8, 3], [9, 3]]],
  long: [[[5, 5], [5, 6], [5, 6]], [[8, 3], [9, 3], [9, 3]]],
  grand: [[[6, 7], [6, 7], [7, 7], [7, 8]], [[10, 4], [11, 4], [12, 4], [11, 5]]],
};
// Chaque chapitre : formes, sens (co) et côté (flip) du niveau i, options, et le
// nombre de raisonnements « et si » visé au début puis à la fin.
const both = i => i % 2 === 0, flips = i => (i >> 1) % 2;
const INTRO = [
  { name: 'Reflet', shape: S.debut, co: () => true, flip: () => 0, opt: () => ({}), aim: [0, 0] },
  { name: 'Vitre', shape: S.debut, co: i => i < 20 ? false : both(i), flip: () => 0, opt: () => ({}), aim: [0, 0] },
  { name: 'Envers', shape: S.court, co: both, flip: i => i < 16 ? 1 : flips(i), opt: () => ({}), aim: [0, 0] },
  { name: 'Lanternes', shape: S.court, co: both, flip: flips, opt: t => ({ numberRate: lerp(0.4, 0.9, t) }), aim: [0, 3] },
  { name: 'Brume', shape: S.moyen, co: both, flip: flips, opt: t => ({ numberRate: 0.7, hide: Math.round(lerp(1, 3, t)) }), aim: [1, 4] },
  { name: 'Étoiles', shape: S.moyen, co: both, flip: flips, opt: t => ({ numberRate: 0.7, starRate: lerp(0.15, 0.3, t), hide: Math.round(lerp(1, 3, t)) }), aim: [1, 5] },
];
const NAMES = ['Source', 'Rivière', 'Cascade', 'Lagune', 'Marée', 'Glacier', 'Aurore', 'Orage', 'Fjord', 'Banquise', 'Récif', 'Tempête', 'Grand large', 'Abysse'];
const CHAPTERS = [...INTRO, ...NAMES.map((name, b) => {
  const B = b / (NAMES.length - 1);
  return { name, shape: B < 0.4 ? S.moyen : S.long, co: both, flip: flips,
    opt: t => ({ numberRate: lerp(0.7, 1, B), hide: Math.round(lerp(2, 5, B * 0.7 + t * 0.3)), starRate: 0.12 }),
    aim: [lerp(2, 8, B), lerp(6, 13, B)] };
})];

const seen = new Set();
// Tire plusieurs grilles et garde celle dont la dureté est la plus proche du but.
function best(rand, [n, m], co, opt, aim, tries) {
  let top = null;
  for (let k = 0; k < tries; k++) {
    const p = generate(n, m, rand, { ...opt, co });
    if (!p) continue;
    const key = JSON.stringify([co, p.sol, p.blocked, p.rows, p.cols]);
    if (seen.has(key)) continue;
    const gap = Math.abs(p.steps - aim);
    if (!top || gap < top.gap || (gap === top.gap && p.difficulty > top.p.difficulty)) top = { gap, p, key };
    if (top.gap < 0.5 && k > tries / 3) break;
  }
  if (!top) throw new Error(`Aucune grille ${n}x${m}`);
  seen.add(top.key);
  return top.p;
}

const tier = d => d < 25 ? 'Facile' : d < 45 ? 'Moyen' : d < 80 ? 'Difficile' : d < 130 ? 'Très difficile' : 'Expert';
const some = a => a && a.some(x => x);
const pack = p => ({
  co: p.co ? 1 : 0, n: p.n, m: p.m, rows: p.rows, cols: p.cols,
  ...(some(p.rowK) || some(p.colK) ? { rowK: p.rowK, colK: p.colK } : {}), ...(some(p.shift) ? { shift: p.shift } : {}),
  blocked: p.blocked, stars: p.stars, numbers: p.numbers, sol: p.sol, steps: p.steps, difficulty: p.difficulty,
});
let checked = 0, skipped = 0;
function check(p) {
  if (!solveLogically(p).solved) throw new Error('Grille non résoluble');
  const c = countSolutions(p, 2, 4e7);
  if (c === null) { skipped++; return; }
  if (c !== 1) throw new Error('Solution non unique');
  checked++;
}
const save = (name, list) => writeFileSync(new URL(`../www/${name}`, import.meta.url), '[\n' + list.map(o => JSON.stringify(o)).join(',\n') + '\n]\n');

// ---------- Essais ----------
{
  const rand = rng(77), H = { numberRate: 1, hide: 4, starRate: 0.12 }, out = [];
  const SHORT = { 'Collées, séparées': 'Collées', 'Tout à la fois': 'Le boss' };
  const add = (group, shapes) => shapes.forEach(([n, m, co, opt, aim, need = () => true], i) => {
    let p; do p = best(rand, [n, m], co, opt, aim, 40); while (!need(p));
    check(p); out.push({ id: out.length + 1, group, title: `${SHORT[group] ?? group} ${i + 1}`, world: 'Essai', tier: tier(p.difficulty), flip: 0, ...(n * m >= 40 ? { big: 1 } : {}), ...pack(p) });
  });
  const nk = p => [...p.rowK, ...p.colK].filter(x => x).length;
  add('Grand miroir', [[6, 7, true, H, 8], [10, 4, false, H, 8], [7, 8, true, { ...H, hide: 5 }, 14], [11, 5, false, { ...H, hide: 5 }, 14]]);
  add('Le courant', [[4, 5, true, { numberRate: 0.8, hide: 1, currents: 1 }, 1], [7, 3, false, { numberRate: 0.8, hide: 1, currents: 1 }, 1], [5, 6, true, { ...H, currents: 2 }, 6], [9, 3, false, { ...H, currents: 1 }, 6]]);
  add('Collées, séparées', [[4, 5, true, { numberRate: 0.6, hide: 1, kinds: 5 }, 1, p => nk(p) >= 2], [7, 3, false, { numberRate: 0.6, hide: 1, kinds: 5 }, 1, p => nk(p) >= 2], [5, 6, true, { ...H, kinds: 7 }, 8, p => nk(p) >= 3], [9, 3, false, { ...H, kinds: 7 }, 6, p => nk(p) >= 3]]);
  add('Tout à la fois', [[7, 7, true, { ...H, kinds: 7, currents: 2 }, 14, p => nk(p) >= 2], [11, 4, false, { ...H, kinds: 7, currents: 1 }, 12, p => nk(p) >= 2]]);
  save('levels-essais.json', out);
  console.log('Essais : ' + out.map(o => `${o.title} ${o.n}x${o.m} « et si » ${o.steps}`).join(' ; '));
}

// ---------- L'aventure ----------
const rand = rng(20261223), levels = [], t0 = Date.now();
for (const ch of CHAPTERS) {
  for (let i = 0; i < PER; i++) {
    const t = i / (PER - 1), id = levels.length + 1, big = id >= BIG_FROM && id % 10 === 0;
    const co = big ? (id / 10) % 2 === 1 : ch.co(i), T = (id - BIG_FROM) / (1000 - BIG_FROM);
    const shape = pick((big ? S.grand : ch.shape)[co ? 0 : 1], big ? T : t);
    const p = big ? best(rand, shape, co, { numberRate: 1, hide: 5, starRate: 0.12 }, lerp(8, 20, T), 40)
      : best(rand, shape, co, ch.opt(t), lerp(ch.aim[0], ch.aim[1], t), ch.aim[1] ? 45 : 4);
    check(p);
    levels.push({ id, world: ch.name, tier: tier(p.difficulty), flip: big ? (id / 20 >> 0) % 2 : ch.flip(i), ...(big ? { big: 1 } : {}), ...pack(p) });
  }
  console.log(`${ch.name} ✓ (${levels.length} niveaux, ${Math.round((Date.now() - t0) / 1000)} s)`);
}
save('levels.json', levels);
const count = {}; for (const o of levels) count[o.tier] = (count[o.tier] || 0) + 1;
console.log(`${levels.length} niveaux écrits. ` + Object.entries(count).map(([k, v]) => `${k} : ${v}`).join(', '));
console.log(`Unicité contrôlée par recherche exhaustive : ${checked}, trop longue pour ${skipped}.`);
for (let b = 0; b < 20; b++) { const l = levels.slice(b * 50, b * 50 + 50), n = l.filter(x => !x.big), g = l.filter(x => x.big), a = (v, k) => (v.reduce((s, x) => s + x[k], 0) / v.length).toFixed(1);
  console.log(l[0].world.padEnd(12), `début ${a(n.slice(0, 10), 'steps')} fin ${a(n.slice(-10), 'steps')} « et si »`, g.length ? `| grands ${a(g, 'steps')} (${[...new Set(g.map(x => x.n + 'x' + x.m))].join(', ')})` : ''); }
