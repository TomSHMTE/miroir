// Mirodoku : moteur de grilles.
// Une grille a n lignes et m colonnes. On joue d'un côté du miroir ; chaque case
// coloriée apparaît en reflet de l'autre côté.
//
// Du côté où l'on joue :
//   sol[r]            solution, un masque de bits par ligne (bit c = colonne c)
//   rows[r], cols[c]  nombre de cases à colorier (null : chiffre caché)
//   rowK[r], colK[c]  0 : rien de plus ; 1 : cases collées (un seul bloc) ;
//                     2 : cases séparées (jamais deux côte à côte)
// Du côté du reflet (mêmes coordonnées, avant retournement à l'écran) :
//   blocked[r]        cases où le reflet ne doit pas tomber (masque)
//   stars[r]          cases que le reflet doit couvrir (masque)
//   numbers           lanternes { r, c, k } : k reflets autour, diagonales comprises
// Le courant (shift) décale le reflet de certaines rangées d'une case, dans le
// sens du miroir ; ce qui sort d'un bord revient par l'autre.
//   co = true  : miroir couché, une valeur par ligne  (décalage gauche-droite)
//   co = false : miroir debout, une valeur par colonne (décalage haut-bas)

const UNKNOWN = 0, FILLED = 1, EMPTY = 2;
const range = n => [...Array(n).keys()];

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

const mod = (a, n) => ((a % n) + n) % n;
// Case de jeu dont le reflet tombe en (r, c).
export function playOf(p, r, c) {
  if (!p.shift) return [r, c];
  return p.co ? [r, mod(c - p.shift[r], p.m)] : [mod(r - p.shift[c], p.n), c];
}

const joined = x => { if (!x) return true; x /= x & -x; return (x & (x + 1)) === 0; };
const split = x => (x & (x << 1)) === 0;
export const kindOk = (x, kind) => kind === 1 ? joined(x) : kind === 2 ? split(x) : true;
const PATTERNS = new Map();
function patterns(len, k, kind) {
  const key = len * 1000 + k * 10 + kind;
  if (!PATTERNS.has(key)) PATTERNS.set(key, range(1 << len).filter(x => popcount(x) === k && kindOk(x, kind)));
  return PATTERNS.get(key);
}

// Toutes les contraintes : un groupe de cases de jeu qui en contient exactement k.
function lines(p) {
  const { n, m } = p, out = [];
  for (let r = 0; r < n; r++) if (p.rows[r] != null) out.push({ cells: range(m).map(c => r * m + c), k: p.rows[r], kind: p.rowK?.[r] ?? 0 });
  for (let c = 0; c < m; c++) if (p.cols[c] != null) out.push({ cells: range(n).map(r => r * m + c), k: p.cols[c], kind: p.colK?.[c] ?? 0 });
  for (const { r, c, k } of p.numbers) {
    const cells = [];
    for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) {
      if ((y === r && x === c) || y < 0 || y >= n || x < 0 || x >= m) continue;
      const [a, b] = playOf(p, y, x); cells.push(a * m + b);
    }
    out.push({ cells, k, kind: 0 });
  }
  return out;
}

function initialGrid(p) {
  const g = new Uint8Array(p.n * p.m);
  for (let r = 0; r < p.n; r++) for (let c = 0; c < p.m; c++) {
    const on = (p.stars[r] >> c) & 1, off = (p.blocked[r] >> c) & 1;
    if (on || off) { const [a, b] = playOf(p, r, c); g[a * p.m + b] = on ? FILLED : EMPTY; }
  }
  return g;
}

// Ce qu'une contrainte permet de déduire tout de suite.
// Renvoie null si elle est violée, sinon la liste [case, valeur].
function deduce(line, g) {
  const { cells, k, kind } = line;
  let filled = 0, unknown = 0;
  for (const i of cells) { if (g[i] === FILLED) filled++; else if (g[i] === UNKNOWN) unknown++; }
  if (filled > k || filled + unknown < k) return null;
  if (!kind) {
    if (!unknown) return [];
    const v = filled === k ? EMPTY : filled + unknown === k ? FILLED : 0;
    return v ? cells.filter(i => g[i] === UNKNOWN).map(i => [i, v]) : [];
  }
  let on = 0, off = 0;
  cells.forEach((i, j) => { if (g[i] === FILLED) on |= 1 << j; else if (g[i] === EMPTY) off |= 1 << j; });
  let all = -1, any = 0, ok = false;
  for (const x of patterns(cells.length, k, kind)) if ((x & on) === on && !(x & off)) { all &= x; any |= x; ok = true; }
  if (!ok) return null;
  const out = [];
  cells.forEach((i, j) => { if (g[i] === UNKNOWN) { if ((all >> j) & 1) out.push([i, FILLED]); else if (!((any >> j) & 1)) out.push([i, EMPTY]); } });
  return out;
}

// Déductions directes, répétées jusqu'à ce que plus rien ne bouge.
// Renvoie false si la grille est contradictoire.
function propagate(g, L) {
  for (let changed = true; changed;) {
    changed = false;
    for (const line of L) {
      const d = deduce(line, g);
      if (!d) return false;
      for (const [i, v] of d) { g[i] = v; changed = true; }
    }
  }
  return true;
}

// Pour une contrainte, essaie toutes les façons de placer ses cases restantes :
// ce qui est vrai dans tous les cas possibles est forcément vrai.
function lineCases(g, L) {
  for (const { cells, k } of L) {
    const unk = cells.filter(i => g[i] === UNKNOWN), need = k - cells.filter(i => g[i] === FILLED).length;
    if (!unk.length || unk.length > 8) continue;
    let common = null;
    for (const x of patterns(unk.length, need, 0)) {
      const h = g.slice();
      unk.forEach((i, j) => { h[i] = (x >> j) & 1 ? FILLED : EMPTY; });
      if (!propagate(h, L)) continue;
      if (!common) common = h; else for (let i = 0; i < h.length; i++) if (common[i] !== h[i]) common[i] = UNKNOWN;
    }
    if (!common) return false;
    let gained = false;
    for (let i = 0; i < g.length; i++) if (g[i] === UNKNOWN && common[i] !== UNKNOWN) { g[i] = common[i]; gained = true; }
    if (gained) return true;
  }
  return false;
}

// Longueur de la chaîne de déductions directes, et nombre de cases offertes au départ.
function chainDepth(p) {
  const L = lines(p), g = initialGrid(p);
  let rounds = 0, first = 0;
  while (g.includes(UNKNOWN)) {
    const snap = g.slice(); let moved = 0;
    for (const line of L) for (const [i, v] of deduce(line, snap) ?? []) if (g[i] === UNKNOWN) { g[i] = v; moved++; }
    if (!moved) return { rounds: Infinity, first };
    if (!rounds) first = moved;
    rounds++;
  }
  return { rounds, first };
}

// Solveur « humain » : déductions directes, puis, quand ça bloque, une hypothèse
// sur une case. Si elle mène à une contradiction, la case prend l'autre valeur.
// steps = nombre de fois où il a fallu ce raisonnement « et si… ».
export function solveLogically(p) {
  const L = lines(p), g = initialGrid(p);
  if (!propagate(g, L)) return { solved: false, steps: 0, grid: g };
  let steps = 0;
  while (g.includes(UNKNOWN)) {
    let progress = false;
    for (let i = 0; i < g.length && !progress; i++) {
      if (g[i] !== UNKNOWN) continue;
      for (const guess of [FILLED, EMPTY]) {
        const h = g.slice(); h[i] = guess;
        if (!propagate(h, L)) { g[i] = guess === FILLED ? EMPTY : FILLED; progress = true; break; }
      }
    }
    if (!progress) progress = lineCases(g, L);
    if (!progress || !propagate(g, L)) return { solved: false, steps, grid: g };
    steps++;
  }
  return { solved: true, steps, grid: g };
}

// Compte les solutions (au plus limit) ligne par ligne, sans utiliser le solveur :
// contrôle indépendant de l'unicité. Renvoie null au-delà de max essais.
export function countSolutions(p, limit = 2, max = Infinity) {
  const { n, m } = p;
  const no = new Array(n).fill(0), yes = new Array(n).fill(0);
  for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) {
    const [a, b] = playOf(p, r, c);
    if ((p.blocked[r] >> c) & 1) no[a] |= 1 << b;
    if ((p.stars[r] >> c) & 1) yes[a] |= 1 << b;
  }
  const opts = range(n).map(r => range(1 << m).filter(x => (p.rows[r] == null || popcount(x) === p.rows[r]) && !(x & no[r]) && (x & yes[r]) === yes[r] && kindOk(x, p.rows[r] == null ? 0 : p.rowK?.[r])));
  // Chaque lanterne est vérifiée dès que toutes ses cases sont connues.
  const lamps = range(n).map(() => []);
  for (const l of lines({ ...p, rows: [], cols: [] })) {
    const cells = l.cells.map(i => [Math.floor(i / m), i % m]);
    lamps[Math.max(...cells.map(x => x[0]))].push({ cells, k: l.k });
  }
  const cs = new Array(m).fill(0), pick = new Array(n).fill(0);
  let cnt = 0, tries = 0;
  (function go(r) {
    if (cnt >= limit || tries > max) return;
    if (r === n) {
      for (let c = 0; c < m; c++) if (p.cols[c] != null && !kindOk(pick.reduce((a, x, y) => a | ((x >> c) & 1) << y, 0), p.colK?.[c])) return;
      cnt++; return;
    }
    const left = n - r - 1;
    for (const x of opts[r]) {
      if (++tries > max) return;
      let ok = true;
      for (let c = 0; c < m && ok; c++) if (p.cols[c] != null) { const v = cs[c] + ((x >> c) & 1); if (v > p.cols[c] || v + left < p.cols[c]) ok = false; }
      if (!ok) continue;
      pick[r] = x;
      if (!lamps[r].every(l => { let v = 0; for (const [a, b] of l.cells) v += (pick[a] >> b) & 1; return v === l.k; })) continue;
      for (let c = 0; c < m; c++) cs[c] += (x >> c) & 1;
      go(r + 1);
      for (let c = 0; c < m; c++) cs[c] -= (x >> c) & 1;
      if (cnt >= limit) return;
    }
  })(0);
  return tries > max && cnt < limit ? null : cnt;
}

const shuffle = (a, rand) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Fabrique une grille à solution unique, trouvable sans deviner.
//   density    part de cases coloriées
//   numberRate part des aides qui sont des lanternes ; starRate : des étoiles
//   hide       nombre de chiffres cachés ; minSteps : raisonnements « et si » exigés
//   kinds      nombre de chiffres « collés » ou « séparés » ; currents : rangées avec courant
export function generate(n, m, rand, opt = {}) {
  const { density = 0.45, starRate = 0, numberRate = 0, hide = 0, minSteps = 0, kinds = 0, currents = 0, co = true, attempts = 200 } = opt;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const sol = range(n).map(() => range(m).reduce((x, c) => rand() < density ? x | 1 << c : x, 0));
    const colMask = range(m).map(c => sol.reduce((a, x, r) => a | ((x >> c) & 1) << r, 0));
    const rows = sol.map(popcount), cols = colMask.map(popcount);
    // Pas de ligne ni de colonne vide ou pleine : elles se résolvent toutes seules.
    if (rows.some(k => k === 0 || k === m) || cols.some(k => k === 0 || k === n)) continue;
    const p = { n, m, co, rows, cols, blocked: new Array(n).fill(0), stars: new Array(n).fill(0), numbers: [], sol };
    if (currents) {
      p.shift = new Array(co ? n : m).fill(0);
      for (const i of shuffle(range(co ? n : m), rand).slice(0, currents)) p.shift[i] = rand() < 0.5 ? 1 : -1;
    }
    const on = (r, c) => { const [a, b] = playOf(p, r, c); return (sol[a] >> b) & 1; };
    const around = (r, c) => { let k = 0; for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if ((y !== r || x !== c) && y >= 0 && y < n && x >= 0 && x < m) k += on(y, x); return k; };
    const clues = shuffle([...rows.map((_, i) => ['rows', i]), ...cols.map((_, i) => ['cols', i])], rand);
    // Cache d'abord des chiffres : les aides ajoutées ensuite devront compenser.
    for (const [k, i] of clues.slice(0, hide)) p[k][i] = null;
    if (kinds) {
      p.rowK = new Array(n).fill(0); p.colK = new Array(m).fill(0);
      let left = kinds;
      for (const [k, i] of clues.slice(hide)) {
        const x = k === 'rows' ? sol[i] : colMask[i], c = p[k][i];
        const kind = c < 2 ? 0 : joined(x) ? 1 : split(x) ? 2 : 0;
        if (kind && left-- > 0) p[k === 'rows' ? 'rowK' : 'colK'][i] = kind;
      }
    }
    // Aides possibles côté reflet, ajoutées jusqu'à ce que la logique suffise.
    const cand = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) {
      if (!on(r, c)) cand.push([r, c, rand() < numberRate ? 'numbers' : 'blocked']);
      else if (rand() < starRate) cand.push([r, c, 'stars']);
    }
    shuffle(cand, rand);
    const ok = () => solveLogically(p).solved;
    let solved = ok();
    while (!solved && cand.length) {
      const [r, c, kind] = cand.pop();
      if (kind === 'numbers') { p.blocked[r] |= 1 << c; p.numbers.push({ r, c, k: around(r, c) }); } else p[kind][r] |= 1 << c;
      solved = ok();
    }
    if (!solved) continue;
    // Retire tout ce qui ne sert à rien : moins d'aide, plus de réflexion.
    for (let i = p.numbers.length - 1; i >= 0; i--) {
      const [x] = p.numbers.splice(i, 1); p.blocked[x.r] &= ~(1 << x.c);
      if (!ok()) { p.numbers.splice(i, 0, x); p.blocked[x.r] |= 1 << x.c; }
    }
    const isNum = (r, c) => p.numbers.some(x => x.r === r && x.c === c);
    for (const kind of ['blocked', 'stars']) for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) {
      if (!((p[kind][r] >> c) & 1) || (kind === 'blocked' && isNum(r, c))) continue;
      p[kind][r] &= ~(1 << c);
      if (!ok()) p[kind][r] |= 1 << c;
    }
    for (const k of ['rowK', 'colK']) p[k]?.forEach((v, i) => { if (v) { p[k][i] = 0; if (!ok()) p[k][i] = v; } });
    const res = solveLogically(p);
    if (!res.solved || res.steps < minSteps) continue;
    const nl = p.numbers.length, nb = p.blocked.reduce((a, x) => a + popcount(x), 0) + p.stars.reduce((a, x) => a + popcount(x), 0) - nl;
    const nh = [...p.rows, ...p.cols].filter(v => v == null).length, cells = n * m;
    const { rounds: r0, first } = chainDepth(p), rounds = isFinite(r0) ? r0 : res.steps + 2;
    const difficulty = Math.round(cells * 0.4 + rounds * 3 + (cells - nb) * 0.3 - first * 0.3 + res.steps * 4 + nh * 2);
    return { ...p, steps: res.steps, rounds, difficulty };
  }
  return null;
}
