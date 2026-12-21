// Miroir : moteur de grilles.
// Une grille a n lignes et m colonnes du côté gauche (où l'on joue).
// Le reflet de la case (r, c) tombe à droite, dans la colonne miroir m-1-c.
// Indices : nombre de cases à colorier par ligne (rows) et par colonne (cols),
// cases hachurées à droite (blocked) où le reflet ne doit pas tomber,
// et cases étoilées (stars) où le reflet doit tomber.
// cases « lanterne » (numbers) : hachurées, avec un chiffre qui dit combien de
// reflets coloriés les touchent, diagonales comprises.
// Un chiffre peut être caché (null) : la ligne ou colonne n'a alors pas de compte.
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
  for (let r = 0; r < p.n; r++) if (p.rows[r] != null) out.push({ cells: [...Array(p.m).keys()].map(c => r * p.m + c), k: p.rows[r] });
  for (let c = 0; c < p.m; c++) if (p.cols[c] != null) out.push({ cells: [...Array(p.n).keys()].map(r => r * p.m + c), k: p.cols[c] });
  for (const { r, c, k } of p.numbers ?? []) {
    const cells = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if ((dr || dc) && rr >= 0 && rr < p.n && cc >= 0 && cc < p.m) cells.push(rr * p.m + cc);
    }
    out.push({ cells, k });
  }
  return out;
}

function initialGrid(p) {
  const g = new Uint8Array(p.n * p.m);
  for (let r = 0; r < p.n; r++) for (let c = 0; c < p.m; c++) {
    if ((p.blocked[r] >> c) & 1) g[r * p.m + c] = EMPTY;
    if (((p.stars?.[r] ?? 0) >> c) & 1) g[r * p.m + c] = FILLED;
  }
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
    const st = p.stars?.[r] ?? 0;
    for (let x = 0; x < 1 << p.m; x++) if ((p.rows[r] == null || popcount(x) === p.rows[r]) && !(x & p.blocked[r]) && (x & st) === st) o.push(x);
    opts.push(o);
  }
  const cs = new Array(p.m).fill(0), pick = new Array(p.n).fill(0);
  const nums = p.numbers ?? [];
  const numOk = () => nums.every(({ r, c, k }) => {
    let v = 0;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if ((dr || dc) && rr >= 0 && rr < p.n && cc >= 0 && cc < p.m && ((pick[rr] >> cc) & 1)) v++;
    }
    return v === k;
  });
  let cnt = 0;
  (function go(r) {
    if (cnt >= limit) return;
    if (r === p.n) { if (cs.every((v, c) => p.cols[c] == null || v === p.cols[c]) && numOk()) cnt++; return; }
    const left = p.n - r - 1;
    for (const x of opts[r]) {
      let ok = true;
      for (let c = 0; c < p.m; c++) { if (p.cols[c] == null) continue; const v = cs[c] + ((x >> c) & 1); if (v > p.cols[c] || v + left < p.cols[c]) { ok = false; break; } }
      if (!ok) continue;
      for (let c = 0; c < p.m; c++) cs[c] += (x >> c) & 1;
      pick[r] = x;
      go(r + 1);
      for (let c = 0; c < p.m; c++) cs[c] -= (x >> c) & 1;
      if (cnt >= limit) return;
    }
  })(0);
  return cnt;
}

// Fabrique une grille n x m à solution unique, résoluble sans deviner.
// density : part des cases coloriées dans la solution.
export function generate(n, m, rand, opt = {}) {
  const { density = 0.45, starRate = 0, numberRate = 0, hide = 0, minSteps = 0 } = opt;
  for (let attempt = 0; attempt < 200; attempt++) {
    const sol = [];
    for (let r = 0; r < n; r++) { let x = 0; for (let c = 0; c < m; c++) if (rand() < density) x |= 1 << c; sol.push(x); }
    const rows = sol.map(popcount);
    const cols = [...Array(m).keys()].map(c => sol.filter(x => (x >> c) & 1).length);
    // Pas de ligne ni de colonne vide ou pleine : elles se résolvent toutes seules.
    if (rows.some(k => k === 0 || k === m) || cols.some(k => k === 0 || k === n)) continue;
    const p = { n, m, rows, cols, blocked: new Array(n).fill(0), stars: new Array(n).fill(0), numbers: [], sol };
    const around = (r, c) => { let k = 0; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if ((dr || dc) && rr >= 0 && rr < n && cc >= 0 && cc < m && ((sol[rr] >> cc) & 1)) k++; } return k; };
    // Ajoute des cases hachurées (jamais sur la solution) jusqu'à ce que la grille
    // se résolve par logique pure.
    // Aides possibles : hachurer une case vide de la solution, ou étoiler une
    // case coloriée (seulement si starRate > 0).
    const cand = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) {
      const on = (sol[r] >> c) & 1;
      if (!on) cand.push([r, c, rand() < numberRate ? 'numbers' : 'blocked']);
      else if (rand() < starRate) cand.push([r, c, 'stars']);
    }
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    // Cache d'abord des chiffres au hasard : les aides ajoutées ensuite devront
    // compenser, ce qui oblige à raisonner « et si… ».
    if (hide) {
      const clues = [...rows.map((_, i) => ['rows', i]), ...cols.map((_, i) => ['cols', i])];
      for (let i = clues.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [clues[i], clues[j]] = [clues[j], clues[i]]; }
      for (const [k, i] of clues.slice(0, hide)) p[k][i] = null;
    }
    let res = solveLogically(p);
    while (!res.solved && cand.length) {
      const [r, c, kind] = cand.pop();
      if (kind === 'numbers') { p.blocked[r] |= 1 << c; p.numbers.push({ r, c, k: around(r, c) }); }
      else p[kind][r] |= 1 << c;
      res = solveLogically(p);
    }
    if (!res.solved) continue;
    // Une lanterne inutile disparaît entièrement (chiffre et hachure).
    for (let i = p.numbers.length - 1; i >= 0; i--) {
      const [x] = p.numbers.splice(i, 1);
      p.blocked[x.r] &= ~(1 << x.c);
      if (!solveLogically(p).solved) { p.numbers.splice(i, 0, x); p.blocked[x.r] |= 1 << x.c; }
    }
    const isNum = (r, c) => p.numbers.some(x => x.r === r && x.c === c);
    for (const kind of ['blocked', 'stars']) for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) {
      if (!((p[kind][r] >> c) & 1) || (kind === 'blocked' && isNum(r, c))) continue;
      p[kind][r] &= ~(1 << c);
      if (!solveLogically(p).solved) p[kind][r] |= 1 << c;
    }
    res = solveLogically(p);
    if (!res.solved || countSolutions(p, 2) !== 1) continue;
    if (res.steps < minSteps) continue;
    const nb = p.blocked.reduce((a, x) => a + popcount(x), 0) + p.stars.reduce((a, x) => a + popcount(x), 0) - p.numbers.length;
    const nh = [...p.rows, ...p.cols].filter(v => v == null).length;
    // Note de difficulté : taille, longueur de la chaîne de déductions,
    // peu de cases déductibles au départ, peu d'aides, réflexions avancées.
    const { rounds: r0, first } = chainDepth(p);
    const rounds = isFinite(r0) ? r0 : res.steps + 2;
    const cells = n * m;
    const difficulty = Math.round(cells * 0.4 + rounds * 3 + (cells - nb) * 0.3 - first * 0.3 + res.steps * 4 + nh * 2);
    return { ...p, steps: res.steps, rounds, difficulty };
  }
  return null;
}
