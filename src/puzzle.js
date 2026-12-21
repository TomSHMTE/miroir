// Miroir : moteur de grilles.
// Une grille a n lignes et m colonnes du côté gauche (où l'on joue).
// Le reflet de la case (r, c) tombe à droite, dans la colonne miroir m-1-c.
// Indices : nombre de cases à colorier par ligne (rows) et par colonne (cols),
// et cases hachurées à droite (blocked) où le reflet ne doit pas tomber.
// Tout est stocké en masques de bits par ligne, bit c = colonne gauche c.

const UNKNOWN = 0, FILLED = 1, EMPTY = 2;

export const popcount = x => { let k = 0; while (x) { k += x & 1; x >>>= 1; } return k; };

// Générateur pseudo-aléatoire reproductible (mulberry32).
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Les contraintes d'une grille : chaque ligne et chaque colonne est un groupe
// de cases qui doit contenir exactement k cases coloriées.
function lines(p) {
  const out = [];
  for (let r = 0; r < p.n; r++) out.push({ cells: [...Array(p.m).keys()].map(c => r * p.m + c), k: p.rows[r] });
  for (let c = 0; c < p.m; c++) out.push({ cells: [...Array(p.n).keys()].map(r => r * p.m + c), k: p.cols[c] });
  return out;
}

function initialGrid(p) {
  const g = new Uint8Array(p.n * p.m);
  for (let r = 0; r < p.n; r++) for (let c = 0; c < p.m; c++) if ((p.blocked[r] >> c) & 1) g[r * p.m + c] = EMPTY;
  return g;
}

// Déduction simple, répétée jusqu'à ce que plus rien ne bouge :
// si une ligne a déjà toutes ses cases coloriées, le reste est vide ;
// si elle a juste assez de cases inconnues, elles sont toutes coloriées.
// Renvoie false si la grille est contradictoire.
function propagate(g, L) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const { cells, k } of L) {
      let filled = 0, unknown = 0;
      for (const i of cells) { if (g[i] === FILLED) filled++; else if (g[i] === UNKNOWN) unknown++; }
      if (filled > k || filled + unknown < k) return false;
      if (!unknown) continue;
      if (filled === k) { for (const i of cells) if (g[i] === UNKNOWN) g[i] = EMPTY; changed = true; }
      else if (filled + unknown === k) { for (const i of cells) if (g[i] === UNKNOWN) g[i] = FILLED; changed = true; }
    }
  }
  return true;
}

function lineCases(g, L) {
  for (const { cells, k } of L) {
    const unk = cells.filter(i => g[i] === UNKNOWN);
    const need = k - cells.filter(i => g[i] === FILLED).length;
    if (!unk.length || unk.length > 8) continue;
    let common = null;
    for (let x = 0; x < 1 << unk.length; x++) {
      if (popcount(x) !== need) continue;
      const h = g.slice();
      unk.forEach((i, j) => { h[i] = (x >> j) & 1 ? FILLED : EMPTY; });
      if (!propagate(h, L)) continue;
      if (!common) common = h; else for (let i = 0; i < h.length; i++) if (common[i] !== h[i]) common[i] = UNKNOWN;
    }
    if (!common) return false;
    let gained = false;
    for (let i = 0; i < g.length; i++) if (g[i] === UNKNOWN && common[i] !== UNKNOWN) { g[i] = common[i]; gained = true; }
    if (gained) return 2;
  }
  return false;
}

// Longueur de la chaîne de déductions : combien de « vagues » il faut, si à
// chaque vague on ne joue que ce qui est déjà déductible au début de la vague.
// Plus la chaîne est longue, plus le joueur doit enchaîner les raisonnements.
export function chainDepth(p) {
  const L = lines(p);
  const g = initialGrid(p);
  let rounds = 0, first = 0;
  while (g.includes(UNKNOWN)) {
    const snap = g.slice();
    let moved = 0;
    for (const { cells, k } of L) {
      let filled = 0, unknown = 0;
      for (const i of cells) { if (snap[i] === FILLED) filled++; else if (snap[i] === UNKNOWN) unknown++; }
      if (!unknown) continue;
      const v = filled === k ? EMPTY : filled + unknown === k ? FILLED : 0;
      if (v) for (const i of cells) if (snap[i] === UNKNOWN && g[i] === UNKNOWN) { g[i] = v; moved++; }
    }
    if (!moved) return { rounds: Infinity, first };
    if (!rounds) first = moved;
    rounds++;
  }
  return { rounds, first };
}

// Solveur « humain » : déduction simple, puis, si elle bloque, on essaie une
// hypothèse sur une case (un coup d'avance). Si l'hypothèse mène à une
// contradiction, la case prend l'autre valeur. Pas de devinette plus profonde.
// Renvoie { solved, steps, grid } : steps = nombre de fois où il a fallu
// réfléchir un coup d'avance, ce qui sert à noter la difficulté.
export function solveLogically(p) {
  const L = lines(p);
  const g = initialGrid(p);
  if (!propagate(g, L)) return { solved: false, steps: 0, grid: g };
  let steps = 0;
  for (;;) {
    if (!g.includes(UNKNOWN)) return { solved: true, steps, grid: g };
    let progress = false;
    for (let i = 0; i < g.length && !progress; i++) {
      if (g[i] !== UNKNOWN) continue;
      for (const guess of [FILLED, EMPTY]) {
        const h = g.slice(); h[i] = guess;
        if (!propagate(h, L)) {
          g[i] = guess === FILLED ? EMPTY : FILLED;
          if (!propagate(g, L)) return { solved: false, steps, grid: g };
          steps++; progress = true; break;
        }
      }
    }
    // Technique plus fine : pour une ligne ou colonne, on essaie chaque façon
    // de placer ses cases restantes. Ce qui est vrai dans tous les cas possibles
    // est forcément vrai.
    if (!progress) progress = lineCases(g, L);
    if (progress) { if (!propagate(g, L)) return { solved: false, steps, grid: g }; if (progress === 2) steps++; }
    if (!progress) return { solved: false, steps, grid: g };
  }
}

// Compte les solutions (au plus limit) par recherche exhaustive :
// sert de contrôle indépendant de l'unicité.
export function countSolutions(p, limit = 2) {
  const opts = [];
  for (let r = 0; r < p.n; r++) {
    const o = [];
    for (let x = 0; x < 1 << p.m; x++) if (popcount(x) === p.rows[r] && !(x & p.blocked[r])) o.push(x);
    opts.push(o);
  }
  const cs = new Array(p.m).fill(0);
  let cnt = 0;
  (function go(r) {
    if (cnt >= limit) return;
    if (r === p.n) { if (cs.every((v, c) => v === p.cols[c])) cnt++; return; }
    const left = p.n - r - 1;
    for (const x of opts[r]) {
      let ok = true;
      for (let c = 0; c < p.m; c++) { const v = cs[c] + ((x >> c) & 1); if (v > p.cols[c] || v + left < p.cols[c]) { ok = false; break; } }
      if (!ok) continue;
      for (let c = 0; c < p.m; c++) cs[c] += (x >> c) & 1;
      go(r + 1);
      for (let c = 0; c < p.m; c++) cs[c] -= (x >> c) & 1;
      if (cnt >= limit) return;
    }
  })(0);
  return cnt;
}

// Fabrique une grille n x m à solution unique, résoluble sans deviner.
// density : part des cases coloriées dans la solution.
export function generate(n, m, rand, density = 0.45) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const sol = [];
    for (let r = 0; r < n; r++) { let x = 0; for (let c = 0; c < m; c++) if (rand() < density) x |= 1 << c; sol.push(x); }
    const rows = sol.map(popcount);
    const cols = [...Array(m).keys()].map(c => sol.filter(x => (x >> c) & 1).length);
    // Pas de ligne ni de colonne vide ou pleine : elles se résolvent toutes seules.
    if (rows.some(k => k === 0 || k === m) || cols.some(k => k === 0 || k === n)) continue;
    const p = { n, m, rows, cols, blocked: new Array(n).fill(0), sol };
    // Ajoute des cases hachurées (jamais sur la solution) jusqu'à ce que la grille
    // se résolve par logique pure.
    const cand = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) if (!((sol[r] >> c) & 1)) cand.push([r, c]);
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    let res = solveLogically(p);
    while (!res.solved && cand.length) {
      const [r, c] = cand.pop();
      p.blocked[r] |= 1 << c;
      res = solveLogically(p);
    }
    if (!res.solved) continue;
    // Retire les cases hachurées inutiles : moins d'aide, plus de réflexion.
    for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) {
      if (!((p.blocked[r] >> c) & 1)) continue;
      p.blocked[r] &= ~(1 << c);
      if (!solveLogically(p).solved) p.blocked[r] |= 1 << c;
    }
    res = solveLogically(p);
    if (!res.solved || countSolutions(p, 2) !== 1) continue;
    const nb = p.blocked.reduce((a, x) => a + popcount(x), 0);
    // Note de difficulté : taille, longueur de la chaîne de déductions,
    // peu de cases déductibles au départ, peu d'aides, réflexions avancées.
    const { rounds, first } = chainDepth(p);
    if (!isFinite(rounds)) continue;
    const cells = n * m;
    const difficulty = Math.round(cells * 0.4 + rounds * 3 + (cells - nb) * 0.3 - first * 0.3 + res.steps * 4);
    return { ...p, steps: res.steps, rounds, difficulty };
  }
  return null;
}
