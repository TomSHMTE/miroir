// Mirodoku : recettes de niveaux, partagées par la fabrique (scripts/make-levels.js)
// et par le jeu lui-même, qui continue l'aventure sans fin après le dernier niveau.
import { generate, rng } from './puzzle.js';

export const PER = 50, FIRST = 1001; // premier niveau fabriqué sur le téléphone
export const lerp = (a, b, t) => a + (b - a) * t;
export const pick = (arr, t) => arr[Math.min(arr.length - 1, Math.floor(t * arr.length))];

// Formes [lignes, colonnes] : [miroir couché, miroir debout].
export const S = {
  debut: [[[3, 3], [3, 4], [3, 4], [4, 4], [4, 4], [4, 5], [4, 5], [5, 5]], [[3, 3], [4, 3], [5, 3], [5, 3], [6, 3], [7, 3], [8, 3]]],
  court: [[[4, 4], [4, 5], [5, 5]], [[5, 3], [6, 3], [7, 3], [8, 3]]],
  moyen: [[[4, 5], [5, 5], [5, 6]], [[6, 3], [7, 3], [8, 3], [9, 3]]],
  long: [[[5, 5], [5, 6], [5, 6]], [[8, 3], [9, 3], [9, 3]]],
  grand: [[[6, 7], [6, 7], [7, 7], [7, 8]], [[10, 4], [11, 4], [12, 4], [11, 5]]],
};
export const both = i => i % 2 === 0, flips = i => (i >> 1) % 2;

// Tire plusieurs grilles et garde celle dont la dureté est la plus proche du but.
// Rien ne dépend du temps écoulé : même graine, même grille, sur tous les téléphones.
export function best(rand, [n, m], co, opt, aim, tries, seen) {
  let top = null;
  for (let k = 0; k < tries; k++) {
    const p = generate(n, m, rand, { ...opt, co });
    if (!p) continue;
    const key = seen && JSON.stringify([co, p.sol, p.blocked, p.rows, p.cols]);
    if (seen?.has(key)) continue;
    const gap = Math.abs(p.steps - aim);
    if (!top || gap < top.gap || (gap === top.gap && p.difficulty > top.p.difficulty)) top = { gap, p, key };
    if (top.gap < 0.5 && k > tries / 3) break;
  }
  if (!top) throw new Error(`Aucune grille ${n}x${m}`);
  seen?.add(top.key);
  return top.p;
}

export const tier = d => d < 25 ? 'Facile' : d < 45 ? 'Moyen' : d < 80 ? 'Difficile' : d < 130 ? 'Très difficile' : 'Expert';
const some = a => a && a.some(x => x);
export const pack = p => ({
  co: p.co ? 1 : 0, n: p.n, m: p.m, rows: p.rows, cols: p.cols,
  ...(some(p.rowK) || some(p.colK) ? { rowK: p.rowK, colK: p.colK } : {}), ...(some(p.shift) ? { shift: p.shift } : {}),
  blocked: p.blocked, stars: p.stars, numbers: p.numbers, sol: p.sol, steps: p.steps, difficulty: p.difficulty,
});

// ---------- La suite sans fin ----------
// Chaque chapitre a son caractère, et la dureté monte encore doucement pendant
// 20 chapitres avant de se stabiliser. Un niveau sur 10 est un grand miroir, et
// le premier de chaque série de 5 est plus calme, pour souffler.
const MOODS = [
  { txt: 'Beaucoup de lanternes.', opt: { numberRate: 1, hide: 4, starRate: 0.08 } },
  { txt: 'Beaucoup de chiffres cachés.', opt: { numberRate: 0.9, hide: 6, starRate: 0.12 } },
  { txt: 'Le ciel se remplit d\'étoiles.', opt: { numberRate: 0.8, hide: 4, starRate: 0.4 } },
  { txt: 'Peu de lanternes, beaucoup d\'obstacles.', opt: { numberRate: 0.5, hide: 5, starRate: 0.1 } },
];
export const VERSION = 1; // à augmenter si une recette change : les grilles gardées sont refaites
export function about(id) {
  const c = Math.floor((id - FIRST) / PER);
  return { id, world: `Horizon ${c + 1}`, txt: MOODS[c % MOODS.length].txt, ...(id % 10 === 0 ? { big: 1 } : {}) };
}
export function endless(id) {
  const c = Math.floor((id - FIRST) / PER), i = (id - 1) % PER, t = i / (PER - 1), up = Math.min(1, c / 20);
  const { world, big } = about(id), { opt } = MOODS[c % MOODS.length], rand = rng(Math.imul(id, 0x9E3779B1));
  const co = big ? (id / 10) % 2 === 1 : both(i);
  const shape = pick((big ? S.grand : S.long)[co ? 0 : 1], rand());
  const aim = big ? lerp(12, 20, (up + t) / 2) : lerp(lerp(8, 10, up), lerp(11, 14, up), t) * (i % 5 ? 1 : 0.5);
  const p = best(rand, shape, co, big ? { ...opt, numberRate: 1, hide: 5 } : opt, aim, big ? 16 : 45);
  return { id, world, tier: tier(p.difficulty), flip: big ? (id / 20 >> 0) % 2 : flips(i), ...(big ? { big: 1 } : {}), ...pack(p) };
}
