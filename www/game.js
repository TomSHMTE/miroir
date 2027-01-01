// Mirodoku — le jeu.
'use strict';
{
const $ = id => document.getElementById(id);
const bit = (x, c) => (x >> c) & 1;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const range = n => [...Array(n).keys()];
const use = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

// ---------- Ambiances ----------
// cost : prix en étoiles, 0 = offerte (« contraste » l'est toujours : elle sert à bien voir),
// null = pas encore disponible (packs payants et récompense du classement, prévus après la sortie).
// on / ref : dessin de la case et de son reflet (sinon, fait en CSS).
// no : ce qui empêche le reflet [miroir couché, miroir debout]. Noms et verbes : www/textes.js.
// mat : matière du reflet (eau si le miroir est couché, vitre s'il est debout ; « vitre » : toujours une vitre).
// etin : étincelles, sur la terre puis dans le reflet.
const EAU = ['a-wob', 'a-sharp'];
const THEMES = {
  lac: { cost: 0, mat: 'eau', flot: '112,190,250', ref: EAU, no: ['a-rock', 'a-crack'], lamp: 'a-lamp', etin: [['#f3a81c', '#ff7d58', '#ffc94d'], ['#ffe28a', '#ffffff', '#ffb199']] },
  etang: { cost: 150, mat: 'eau', flot: '120,225,215', on: ['a-flower'], ref: ['a-flower', 'a-flower'], no: ['a-pad', 'a-crack'], lamp: 'a-lamp', etin: [['#e7447f', '#f3a81c', '#f985ae'], ['#ffc0d6', '#ffffff', '#ffe08a']] },
  canal: { cost: 450, mat: 'eau', flot: '120,140,245', ref: EAU, no: ['a-boat', 'a-crack'], lamp: 'a-lamp', etin: [['#ffd66b', '#fff0b9', '#ff9d7a'], ['#ffd66b', '#ffffff', '#a9bbff']] },
  bois: { cost: null, mat: 'vitre', no: ['a-plate', 'a-plate'], lamp: 'a-disc', etin: [['#0f6b4c', '#fff3cf', '#c3322b'], ['#f3c95f', '#fff1d8', '#7fe0ba']] },
  encre: { cost: null, on: ['a-blob0', 'a-blob1', 'a-blob2'], ref: 'on', no: ['a-tape', 'a-tape'], lamp: 'a-disc', etin: [['#2746c7', '#ef5a3c', '#f2b01e'], ['#2746c7', '#ef5a3c', '#f2b01e']] },
  couleurs: { cost: null, no: ['a-no', 'a-no'], lamp: 'a-disc', etin: [['#ec5f4c', '#f0a00c', '#3fa567', '#2a8fce', '#7d5bd0'], ['#ff8a78', '#ffc94d', '#7fe0a0', '#7cc8ff', '#ffffff']] },
  contraste: { cost: 0, no: ['a-no', 'a-no'], lamp: 'a-disc', etin: [['#ffe600', '#ffffff'], ['#ffe600', '#ffffff']] },
};
// ---------- Réglages et sauvegarde ----------
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const SET = 'mirodoku-reglages';
const V = 3;
let set = { theme: 'lac', seen: {}, auto: false, vib: true, all: false, inf: false, rich: false, ads: true, both: false, ...store.get(SET) };
if (set.v !== V) set = { ...set, v: V, theme: 'lac', seen: {} }; // retour au style de base
// Dans l'appli publiée, pas d'écrans de test ni de niveaux débloqués (voir scripts/build-app.js).
const APP = !!document.documentElement.dataset.app, native = window.Capacitor?.Plugins;
if (APP) set.all = set.inf = set.rich = set.ads = false;
const query = new URLSearchParams(APP ? '' : location.search);
// Ambiances débloquées, et étoiles déjà dépensées.
const shop = { own: {}, spent: 0, v: 2, ...store.get('mirodoku-ambiances') };
if (store.get('mirodoku-ambiances') && !store.get('mirodoku-ambiances').v) Object.assign(shop, { own: {}, spent: 0, v: 2 }); // premiers essais : étoiles rendues
const owned = k => THEMES[k].cost === 0 || !!shop.own[k];
if (!THEMES[set.theme] || !owned(set.theme)) set.theme = 'lac';
if (THEMES[query.get('style')]) { set.theme = query.get('style'); shop.own[set.theme] = 1; } // adresse de test
const keep = () => store.set(SET, set);
keep();
const done = store.get('mirodoku-fait') || {}; // étoiles gagnées par niveau
const saveDone = () => store.set('mirodoku-fait', done);
// Étoiles gagnées : la meilleure réussite de chaque niveau. Les rejouer ne compte que si on fait mieux.
const starSum = () => Object.values(done).reduce((a, b) => a + b, 0);
// Étoiles à dépenser : c'est ce que montrent tous les compteurs.
const purse = () => set.rich ? 999 : Math.max(0, starSum() - shop.spent);
const toBuy = () => Object.keys(THEMES).filter(k => !owned(k) && THEMES[k].cost).map(k => THEMES[k].cost); // prix de ce qui reste à acheter
const sumHtml = n => `${use('i-star')}<b>${n.toLocaleString(lang)}</b>`;
function drawSum() {
  const n = purse();
  $('moodPip').hidden = !toBuy().some(c => c <= n);
  document.querySelectorAll('[data-sum]').forEach(e => { e.hidden = !starSum() && !n; e.innerHTML = sumHtml(n); e.setAttribute('aria-label', tx.stars(n)); });
}
const buzz = ms => { if (set.vib) try { navigator.vibrate?.(ms); } catch (e) {} };
const T = () => THEMES[set.theme];

// ---------- Langue : celle du téléphone, sauf choix dans les réglages ; l'anglais à défaut ----------
let tx, lang;
const W = () => tx.themes[set.theme]; // les mots de l'ambiance
const world = l => tx.worlds[l.world] || l.world, tier = l => tx.tiers[l.tier] || l.tier;
function applyLang() {
  const wish = [query.get('langue'), set.lang, ...(navigator.languages || [navigator.language])].map(x => String(x || '').slice(0, 2).toLowerCase());
  lang = wish.find(x => TEXTES[x]) || 'en'; tx = TEXTES[lang];
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = tx[e.dataset.t]; });
  document.querySelectorAll('[data-ta]').forEach(e => { e.setAttribute('aria-label', tx[e.dataset.ta]); });
  $('toolName').textContent = W().verb;
  homeLabel();
}

let LEVELS = [], TESTS = [], loading = null;
const fetchJson = f => fetch(f).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
function loadPack() {
  loading = fetchJson('levels.json').then(l => { LEVELS = l; homeLabel(); })
    .catch(() => { $('playBtn').textContent = tx.noNet; });
  return loading;
}

// ---------- La suite sans fin (www/infini.js) ----------
// Après le dernier niveau du pack, le téléphone fabrique les grilles lui-même. Le
// numéro du niveau sert de graine : tout le monde a la même grille, sans connexion.
const AHEAD = 5, INF = 'mirodoku-infini';
let ENDLESS = null, about = null, worker = null; // ENDLESS : grilles déjà faites, par numéro
const asked = new Map();
async function readyEndless() {
  if (ENDLESS) return;
  const mod = await import('./infini.js');
  about = mod.about;
  const kept = store.get(INF);
  ENDLESS = kept?.v === mod.VERSION ? kept.levels : {};
  readyEndless.v = mod.VERSION;
  try {
    worker = new Worker('fabrique.js', { type: 'module' });
    worker.onmessage = ({ data: { id, level } }) => { asked.get(id)?.(level); };
    worker.onerror = () => { worker = null; for (const [id, ok] of asked) ok(mod.endless(id)); };
  } catch (e) { worker = null; }
  readyEndless.make = mod.endless;
}
async function endlessLevel(id) {
  await readyEndless();
  if (ENDLESS[id]) return ENDLESS[id];
  const l = await new Promise(ok => {
    const before = asked.get(id);
    asked.set(id, x => { before?.(x); ok(x); });
    if (!worker) setTimeout(() => asked.get(id)(readyEndless.make(id)), 30); else if (!before) worker.postMessage(id);
  }) ?? readyEndless.make(id);
  asked.delete(id);
  ENDLESS[id] = l;
  // On ne garde que les grilles utiles : celles autour du niveau en cours.
  const ids = Object.keys(ENDLESS).map(Number).sort((a, b) => Math.abs(a - id) - Math.abs(b - id));
  for (const x of ids.slice(3 * AHEAD)) delete ENDLESS[x];
  store.set(INF, { v: readyEndless.v, levels: ENDLESS });
  return l;
}
// Prépare en douce les grilles suivantes, pour ne jamais attendre.
async function prepare(id) {
  for (let k = Math.max(id + 1, LEVELS.length + 1); k <= id + AHEAD; k++) await endlessLevel(k);
}
const levelAt = i => LEVELS[i] || ENDLESS?.[i + 1];

// ---------- Plateau : même fabrication pour le jeu et pour les aperçus ----------
// Emplacement (ligne, colonne) de chaque élément. Les chiffres d'un sens sont
// posés sur la ligne du miroir, pour laisser toute la place aux cases.
function pos(l, kind, r, c) {
  const { n, m, flip, co } = l;
  if (co) {
    const refRow = flip ? n - r : 2 * n + 1 - r, playRow = flip ? n + 2 + r : 1 + r;
    if (kind === 'p') return [playRow, c + 1];
    if (kind === 'q') return [refRow, c + 1];
    if (kind === 'row') return [refRow, m + 1];
    if (kind === 'row2') return [playRow, m + 1];
    return [n + 1, c + 1];
  }
  const refCol = flip ? m - c : 2 * m + 1 - c, playCol = flip ? m + 2 + c : 1 + c;
  if (kind === 'p') return [r + 2, playCol];
  if (kind === 'q') return [r + 2, refCol];
  if (kind === 'row') return [r + 2, m + 1];
  if (kind === 'col2') return [1, playCol];
  return [1, refCol];
}

// Le courant décale le reflet de certaines rangées d'une case (voir www/puzzle.js).
const mod = (a, n) => ((a % n) + n) % n;
const playOf = (l, r, c) => !l.shift ? [r, c] : l.co ? [r, mod(c - l.shift[r], l.m)] : [mod(r - l.shift[c], l.n), c];
const reflOf = (l, r, c) => !l.shift ? [r, c] : l.co ? [r, mod(c + l.shift[r], l.m)] : [mod(r + l.shift[c], l.n), c];

function build(bd, l, theme, { mini = false, both = false } = {}) {
  const { n, m, co } = l, t = THEMES[theme], side = co ? 0 : 1;
  const at = (k, r, c) => { const [a, b] = pos(l, k, r, c); return `grid-area:${a}/${b}`; };
  const hue = (r, c) => `--h:var(--h${(co ? r : c) % 9})`;
  const art = (r, c) => t.on ? use(t.on[(r * 2 + c) % t.on.length]) : '';
  const refArt = (r, c) => t.ref === 'on' ? art(r, c) : t.ref ? use(t.ref[side]) : '';
  const tag = mini ? 'span' : 'button';
  const clue = (k, cls, kind, r, c) => {
    const row = kind.startsWith('row'), join = k == null ? 0 : (row ? l.rowK?.[r] : l.colK?.[c]) || 0;
    return `<div class="k ${kind.slice(0, 3)} ${cls} ${k == null ? 'hid' : ''} ${join ? 'kd' : ''}" data-k="${kind.slice(0, 3)}${row ? r : c}" style="${at(kind, r, c)};${hue(r, c)}"><span>${k == null ? '?' : k}</span>${join ? `<u class="${join === 1 ? 'glued' : 'apart'}"></u>` : ''}</div>`;
  };
  let h = '';
  l.shift?.forEach((d, i) => {
    if (!d) return;
    const [a, b] = pos(l, 'q', co ? i : l.flip ? 0 : 0, co ? 0 : i);
    h += `<div class="flow ${d > 0 ? 'fwd' : 'bwd'}" style="grid-area:${co ? `${a}/1/auto/span ${m}` : `2/${b}/span ${n}`}" aria-hidden="true"></div>`;
  });
  for (let c = 0; c < m; c++) {
    h += clue(l.cols[c], co ? 'onbank' : '', 'col', 0, c);
    if (both && !co) h += clue(l.cols[c], 'onland', 'col2', 0, c);
  }
  for (let r = 0; r < n; r++) {
    h += clue(l.rows[r], co ? '' : 'onbank', 'row', r, 0);
    if (both && co) h += clue(l.rows[r], 'onland', 'row2', r, 0);
    for (let c = 0; c < m; c++) {
      h += `<${tag} class="c p" data-r="${r}" data-c="${c}" style="${at('p', r, c)};${hue(r, c)}"><i>${art(r, c)}</i>${use('i-x', 'x')}</${tag}>`;
      const lamp = l.numbers.find(x => x.r === r && x.c === c), no = bit(l.blocked[r], c) && !lamp, star = bit(l.stars[r], c);
      const d = l.shift?.[co ? r : c] || 0, slide = d ? (co ? `--dx:${-100 * d}%;` : `--dy:${-100 * d}%;`) : '';
      h += `<div class="c q ${lamp ? 'lamp' : no ? 'no' : ''} ${d ? 'cur' : ''}" style="${slide}${at('q', r, c)};${hue(r, c)};--n:${(r * 3 + c * 5) % 7}" aria-hidden="true">` +
        (lamp ? use(t.lamp) + `<b>${lamp.k}</b>` : no ? use(t.no[side] + (t.no[side] === 'a-crack' ? ['', 1, 2][(r * 2 + c) % 3] : ''), 'no') : `<i>${refArt(r, c)}</i>${star ? use('i-star', 'st') : ''}`) + '</div>';
    }
  }
  bd.className = `bd t-${theme} ${co ? 'co' : 'de'} ${l.flip ? 'fl' : ''}`;
  bd.innerHTML = h;
  bd.P = [...bd.querySelectorAll(':scope>.p')];
  bd.Q = [...bd.querySelectorAll(':scope>.q')];
  bd.K = [...bd.querySelectorAll(':scope>.k')];
  if (l.demo) for (const [cls, on, key] of [['dr', (r, c) => r === l.demo[0], 'row' + l.demo[0]], ['dc', (r, c) => c === l.demo[1], 'col' + l.demo[1]]]) {
    bd.P.forEach((e, i) => { if (on(Math.floor(i / m), i % m)) e.classList.add(cls); });
    bd.K.forEach(e => { if (e.dataset.k === key) e.classList.add(cls); });
  }
}

// Reflets coloriés autour d'une case, du côté du reflet.
const lit = (l, st, r, c) => { if (r < 0 || c < 0 || r >= l.n || c >= l.m) return 0; const [a, b] = playOf(l, r, c); return st[a][b] === 1 ? 1 : 0; };
const around = (l, st, r, c) => {
  let k = 0;
  for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if (y !== r || x !== c) k += lit(l, st, y, x);
  return k;
};
// Met à jour l'affichage d'après l'état : 0 vide, 1 coloriée, 2 croix, 3 erreur.
function paint(bd, l, st) {
  const { n, m } = l;
  for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) {
    const s = st[r][c], p = bd.P[r * m + c], [a, b] = reflOf(l, r, c), q = bd.Q[a * m + b];
    p.classList.toggle('on', s === 1); p.classList.toggle('xx', s === 2); p.classList.toggle('bad', s === 3);
    q.classList.toggle('on', s === 1); q.classList.toggle('xx', s >= 2);
    if (p.tagName === 'BUTTON') p.setAttribute('aria-label', tx.cell(r + 1, c + 1, s));
  }
  for (const { r, c, k } of l.numbers) bd.Q[r * m + c].classList.toggle('ok', around(l, st, r, c) === k);
  for (const e of bd.K) {
    const i = +e.dataset.k.slice(3), row = e.dataset.k.startsWith('row'), k = row ? l.rows[i] : l.cols[i];
    const v = row ? st[i].filter(x => x === 1).length : st.reduce((a, x) => a + (x[i] === 1), 0);
    e.classList.toggle('ok', k != null && v === k);
  }
}

// Calcule les plus grandes cases possibles dans W x H, puis place le plateau et
// le décor. Les cases peuvent s'étirer un peu pour occuper toute la place.
function fit(bd, sc, l, box, { K = 36, B = 10, M = B + 34, gap = 4, max = 104, ratio = 1.4, edge = 4 } = {}) {
  const { n, m, flip, co } = l;
  // B : le trait du miroir. M : ce trait, plus les chiffres posés juste derrière, côté reflet.
  if (l.rowK || l.colK) { K += 6; M += 8; } // place pour la marque sous le chiffre
  let w, h;
  if (co) { w = (box.w - K - gap * m) / m; h = (box.h - M - gap * 2 * n) / (2 * n); }
  else { w = (box.w - M - gap * 2 * m) / (2 * m); h = (box.h - K - gap * n) / n; }
  w = Math.min(w, h * ratio, max); h = Math.min(h, w * ratio, max);
  // Tout tombe sur des pixels entiers de l'écran : cases toutes égales, bords nets.
  const dot = devicePixelRatio || 1, down = v => Math.floor(v * dot + 0.01) / dot, near = v => Math.round(v * dot) / dot;
  w = down(w); h = down(h);
  const rep = (x, v) => `repeat(${x},${v.toFixed(4)}px)`;
  const a = co ? h : w, count = co ? n : m; // le long de l'axe qui traverse le miroir
  const axis = `${rep(count, a)} ${M}px ${rep(count, a)}`;
  bd.style.gap = gap + 'px';
  bd.style.gridTemplateColumns = co ? `${rep(m, w)} ${K}px` : axis;
  bd.style.gridTemplateRows = co ? axis : `${K}px ${rep(n, h)}`;
  const bw = co ? m * (w + gap) + K : m * 2 * (w + gap) + M, bh = co ? n * 2 * (h + gap) + M : n * (h + gap) + K;
  const x0 = near(box.x + (box.w - bw) / 2), y0 = near(box.y + (box.h - bh) / 2);
  bd.style.left = x0 - (box.ox || 0) + 'px'; bd.style.top = y0 - (box.oy || 0) + 'px';
  bd.style.width = bw + 'px'; bd.style.height = bh + 'px';
  bd.style.setProperty('--fl', Math.min(32, w * 0.76, h * 0.7).toFixed(1) + 'px');
  bd.style.setProperty('--B', B + 'px');
  if (edge < 4) bd.style.setProperty('--eh', edge + 'px'); else bd.style.removeProperty('--eh');
  bd.style.setProperty('--fc', Math.min(30, (M - B) * 0.92, K * 0.86, w * 0.74, h * 0.74).toFixed(1) + 'px');
  // Décor : le trait du miroir traverse tout l'écran, du côté où on joue.
  const cut = (co ? y0 : x0) + count * (a + gap) + (flip ? M - B : 0), [land, pool, bank] = sc.children;
  const first = flip ? pool : land, second = flip ? land : pool;
  const put = (e, s) => { e.style.inset = ''; Object.assign(e.style, { left: 0, right: 0, top: 0, bottom: 0, width: '', height: '' }, s); };
  if (co) { put(first, { bottom: 'auto', height: cut + 'px' }); put(second, { top: cut + B + 'px' }); put(bank, { top: cut + 'px', bottom: 'auto', height: B + 'px' }); }
  else { put(first, { right: 'auto', width: cut + 'px' }); put(second, { left: cut + B + 'px' }); put(bank, { left: cut + 'px', right: 'auto', width: B + 'px' }); }
  return { w, h };
}

// L'eau ou la vitre d'un décor (www/effets.js). La couleur de la lumière vient du thème : --wave.
function water(sc, theme, l, o = {}) {
  const mat = THEMES[theme].mat, rgb = mat && getComputedStyle(sc).getPropertyValue('--wave').match(/[\d.]+/g)?.slice(0, 3).join();
  return Effets.eau(sc.querySelector('.pool'), { rgb, tint: THEMES[theme].flot, glass: !l.co || mat === 'vitre', up: l.co && l.flip, ...o });
}

// ---------- Aperçus ----------
const SAMPLE = { co: 1, n: 3, m: 4, flip: 0, rows: [2, 3, 2], cols: [2, 1, 2, 2], blocked: [0b1001, 0, 0b0100], stars: [0, 0b1000, 0], numbers: [{ r: 0, c: 3, k: 2 }], st: [[2, 1, 1, 0], [1, 0, 0, 1], [1, 0, 0, 0]] };
function mini(el, theme, l = SAMPLE, still = false) {
  el.innerHTML = '<span class="sc"><span class="land"></span><span class="pool"></span><span class="bank"></span></span><span class="bd"></span>';
  const [sc, bd] = el.children;
  sc.className = `sc t-${theme} ${l.co ? 'co' : 'de'}`;
  build(bd, l, theme, { mini: true });
  paint(bd, l, l.st);
  const W = el.clientWidth || 170, H = el.clientHeight || 176;
  fit(bd, sc, l, { x: 8, y: 8, w: W - 16, h: H - 16 }, { K: 24, B: 6, M: 28, gap: 3, edge: 3, max: 46 });
  water(sc, theme, l, { small: true, still });
}
// Une case seule, pour les règles et la barre d'outils.
function swatch(kind) {
  const t = T(), side = !L || L.co ? 0 : 1, cls = `bd t-${set.theme} ${side ? 'de' : 'co'}`;
  const a = t.on ? use(t.on[0]) : '';
  if (kind === 'on') return `<span class="${cls}"><span class="c p on" style="--h:var(--h0)"><i>${a}</i></span></span>`;
  if (kind === 'x') return `<span class="${cls}"><span class="c p xx" style="--h:var(--h0)">${use('i-x', 'x')}</span></span>`;
  if (kind === 'no') return `<span class="${cls}"><span class="c q no" style="--h:var(--h0)">${use(t.no[side], 'no')}</span></span>`;
  if (kind === 'lamp') return `<span class="${cls}"><span class="c q lamp" style="--h:var(--h0)">${use(t.lamp)}<b>2</b></span></span>`;
  if (kind === 'star') return `<span class="${cls}"><span class="c q" style="--h:var(--h0)">${use('i-star', 'st')}</span></span>`;
  if (kind === 'cur') return `<span class="${cls}"><span class="flow fwd" style="position:absolute;inset:0"></span></span>`;
  const mark = kind === 'glued' || kind === 'apart';
  return `<span class="${cls}"><span class="k ${mark ? 'kd' : ''}" style="height:100%"><span>${mark ? 3 : kind}</span>${mark ? `<u class="${kind}"></u>` : ''}</span></span>`;
}

// ---------- Écrans ----------
const screens = ['home', 'style', 'tests', 'levels', 'game'];
function show(id) {
  if (id !== 'game') Effets.stop();
  for (const s of screens) $(s).hidden = s !== id;
  bars(id);
  if (id === 'levels') drawLevels();
  if (id === 'style') drawStyle();
  if (id === 'tests') drawTests();
  if (id === 'home') homeLabel();
  Effets.wake();
}
// Barres du téléphone, en haut et en bas : de la couleur de l'écran qu'elles touchent, avec des icônes qui ressortent.
function bars(id) {
  const css = getComputedStyle(document.documentElement), ends = v => { const m = css.getPropertyValue(v).match(/#[0-9a-f]{3,6}\b/gi).map(x => x.length < 7 ? '#' + [...x.slice(1)].map(y => y + y).join('') : x); return [m[0], m.at(-1)]; };
  const land = ends('--land'), deep = ends('--pool'), flat = ends(id === 'game' ? '--land1' : '--page');
  const [haut, bas] = id === 'home' ? [land[0], deep[1]] : id !== 'game' || !L.co ? flat : L.flip ? [deep[0], land[1]] : [land[0], deep[1]];
  document.querySelector('meta[name=theme-color]').content = haut;
  native?.Fond?.peindre({ haut, bas }).catch(() => {}); // android/…/Fond.java
}
// Bouton retour d'Android : ferme la fenêtre, puis remonte d'un écran, puis quitte.
function goBack() {
  if (wave) return endWave();
  if ($('sheet').hidden && !$('aids').hidden) { $('aids').hidden = true; return; }
  if (!$('sheet').hidden) { ($('sheetA').querySelector('[data-esc]') || $('sheetA').lastElementChild)?.click(); return; }
  const on = screens.find(s => !$(s).hidden);
  if (on === 'home') native?.App?.exitApp(); else $(on).querySelector('[data-back]').click();
}
native?.App?.addListener('backButton', goBack);
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => show(b.dataset.back === 'list' ? (testing ? 'tests' : 'levels') : b.dataset.back)));

function applyTheme() {
  document.documentElement.className = 't-' + set.theme;
  const v = `<svg class="view" aria-hidden="true"><use href="#w-${set.theme}"/></svg>`;
  $('homeWorld').className = 'world t-' + set.theme;
  const wet = T().mat === 'eau';
  // .amb : ce qui bouge dans le ciel, selon l'ambiance (étoiles, pétales…)
  $('homeWorld').innerHTML = `<div class="land">${range(8).map(i => `<i class="amb" style="--i:${i};--x:${5 + i * 37 % 89}%;--y:${5 + i * 23 % 52}%"></i>`).join('')}<h1 class="logo">Mirodoku</h1>${v}</div><div class="pool">${wet ? '' : v}</div>`;
  if (T().mat === 'vitre') water($('homeWorld'), set.theme, { co: 1 });
  if (wet) {
    // Le paysage reflété est dessiné dans l'eau : on lui passe les dessins de la page.
    const art = document.querySelector('body>svg').innerHTML;
    water($('homeWorld'), set.theme, { co: 1 }, { view: { height: () => $('homeWorld').querySelector('.view').getBoundingClientRect().height, svg: (w, h) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${art}<use href="#w-${set.theme}" width="${w}" height="${h}"/></svg>` } });
  }
  $('toolArt').innerHTML = swatch('on');
  $('toolName').textContent = W().verb;
}
function homeLabel() {
  drawSum();
  $('playBtn').textContent = $('tryBtn').textContent = LEVELS.length && Object.keys(done).length ? tx.playN(nextLevel() + 1) : tx.play;
}

// ---------- Boutique des ambiances : on débloque avec les étoiles ----------
function drawStyle() {
  const n = purse();
  $('cThemes').innerHTML = Object.entries(THEMES).map(([k, t]) => {
    const on = k === set.theme, mine = owned(k), soon = !mine && !t.cost, can = !mine && !soon && n >= t.cost;
    const state = on ? `<span class="st on">${use('i-check')}${tx.moodOn}</span>` : mine ? `<span class="st">${tx.moodPick}</span>` : soon ? `<span class="st"><em>${tx.soonT}</em></span>`
      : can ? `<span class="st can"><b>${use('i-star')}${t.cost}</b></span>` : `<span class="st far">${meter(n, t.cost)}<span>${use('i-star')}${n} / ${t.cost}</span></span>`;
    return `<button class="opt" data-theme="${k}" aria-pressed="${on}" aria-label="${esc(tx.themes[k].name)}, ${on ? tx.moodOn : mine ? tx.moodPick : soon ? tx.soonT : tx.stars(t.cost)}"><span class="mini"></span>${mine ? '' : `<span class="lk">${use('i-lock')}</span>`}<strong>${esc(tx.themes[k].name)}</strong>${state}</button>`;
  }).join('');
  document.querySelectorAll('#cThemes .opt[data-theme]').forEach(b => mini(b.querySelector('.mini'), b.dataset.theme, SAMPLE, true)); // fixes : sept plateaux animés pèseraient trop
  drawSum();
}
const meter = (n, max) => `<span class="meter"><i style="width:${Math.min(100, n / max * 100).toFixed(0)}%"></i></span>`;
function wear(k) {
  const box = $('style').querySelector('.scroll'), y = box.scrollTop;
  set.theme = k; keep(); applyTheme(); bars('style'); drawStyle(); box.scrollTop = y; buzz(10);
}
$('cThemes').addEventListener('click', e => {
  const k = e.target.closest('.opt')?.dataset.theme; if (!k || k === set.theme) return;
  if (owned(k)) return wear(k);
  const { cost } = THEMES[k], n = purse(), w = tx.themes[k];
  if (!cost) return sheet(w.name, `<p>${esc(w.txt)}</p><p class="tip">${tx.soon}</p>`, [[tx.close, 'soft']], el => mini(el, k));
  sheet(w.name, `<p>${esc(w.txt)}</p>` + (n >= cost ? '' : `<div class="goal">${meter(n, cost)}<b>${tx.moodMore(cost - n)}</b></div><p class="tip">${tx.moodHow}</p>`),
    n >= cost ? [[tx.moodBuy(cost), 'big', () => buy(k)], [tx.later, 'soft']] : [[tx.moodPlay, 'big', play], [tx.close, 'soft']], el => mini(el, k));
});
function buy(k) {
  if (owned(k) || !THEMES[k].cost || purse() < THEMES[k].cost) return;
  shop.own[k] = 1; if (!set.rich) shop.spent += THEMES[k].cost;
  store.set('mirodoku-ambiances', shop);
  wear(k); buzz([20, 40, 20]);
  const [x, y] = mid(document.querySelector(`#cThemes [data-theme="${k}"] .mini`));
  [[0, 0, 120], [-60, 46, 330], [58, -34, 520]].forEach(([a, b, wait]) => Effets.feu(x + a, y + b, { hues: THEMES[k].etin[0], r: 58, wait }));
}
$('tryBtn').onclick = () => play();

// ---------- Essais (?essais) : les mécaniques difficiles à valider ----------
const TEST_TXT = {
  'Grand miroir': 'Un damier presque deux fois plus grand, avec des cases plus petites.',
  'Le courant': 'L\'eau coule : certains reflets glissent d\'une case.',
  'Collées, séparées': 'Certains chiffres disent aussi si les cases se touchent.',
  'Tout à la fois': 'Grand miroir, courant et chiffres marqués. Pour les acharnés.',
};
async function drawTests() {
  if (!TESTS.length) try { TESTS = await fetchJson('levels-essais.json'); } catch (e) { $('testList').innerHTML = '<p>Les essais ne se chargent pas. Vérifie ta connexion, puis reviens ici.</p>'; return; }
  $('testList').innerHTML = [...new Set(TESTS.map(l => l.group))].map(g => `<div class="chap"><h3>${esc(g)}</h3><p>${esc(TEST_TXT[g])}</p><div class="dots four">` +
    TESTS.map((l, i) => l.group !== g ? '' : `<button class="dot" data-i="${i}">${l.title.split(' ').pop()}<em>${l.n} × ${l.m}</em></button>`).join('') + '</div></div>').join('');
}
$('testList').addEventListener('click', e => { const b = e.target.closest('.dot'); if (b) startLevel(+b.dataset.i, true); });

// ---------- Niveaux ----------
const isDone = i => !!done[i + 1];
const unlocked = i => set.all || i === 0 || isDone(i - 1);
function nextLevel() { let i = 0; while (isDone(i)) i++; return i; }

const CHAP = 50;
async function drawLevels() {
  await loading;
  if (!LEVELS.length) { $('chapters').innerHTML = `<p>${tx.noLevels}</p>`; return; }
  await readyEndless().catch(() => {});
  // Le pack, puis les chapitres sans fin : on montre toujours celui qui vient.
  drawSum();
  const cur = nextLevel(), last = Math.max(...Object.keys(done).map(Number), cur + 1);
  const total = about ? Math.max(LEVELS.length / CHAP + 1, Math.floor((last - 1) / CHAP) + 2) : LEVELS.length / CHAP;
  const info = i => LEVELS[i] || about(i + 1);
  const dots = k => range(CHAP).map(x => {
    const i = k * CHAP + x, id = i + 1, big = info(i).big;
    return unlocked(i)
      ? `<button class="dot ${i === cur ? 'cur' : ''} ${big ? 'grand' : ''}" data-i="${i}" aria-label="${tx.level(id)}${big ? ', ' + tx.big.toLowerCase() : ''}">${id}${done[id] ? `<i>${use('i-star').repeat(done[id])}</i>` : ''}</button>`
      : `<button class="dot lock ${big ? 'grand' : ''}" disabled aria-label="${tx.level(id)}, ${tx.locked}">${use('i-lock')}</button>`;
  }).join('');
  $('chapters').innerHTML = range(total).map(k => {
    const l = info(k * CHAP), got = range(CHAP).filter(x => isDone(k * CHAP + x)).length;
    const txt = l.mood != null ? `${tx.endless} ${tx.moods[l.mood]}` : tx.worldTxt[l.world] || tx.mixed;
    return `<details class="chap" data-w="${esc(l.world)}" data-k="${k}"><summary><b>${k + 1}. ${esc(world(l))}</b><span>${got ? tx.done(got, CHAP) : tx.span(k * CHAP + 1, (k + 1) * CHAP)}</span>${use('i-down')}</summary><p>${esc(txt)}</p><div class="dots"></div></details>`;
  }).join('');
  // Les 50 boutons d'un chapitre ne sont créés qu'à son ouverture.
  document.querySelectorAll('#chapters .chap').forEach(d => {
    d.addEventListener('toggle', () => { const b = d.querySelector('.dots'); if (d.open && !b.firstChild) b.innerHTML = dots(+d.dataset.k); });
    if (+d.dataset.k === Math.floor(cur / CHAP)) { d.querySelector('.dots').innerHTML = dots(+d.dataset.k); d.open = true; }
  });
  $('chapters').querySelector('.dot.cur')?.scrollIntoView({ block: 'center' });
}
$('chapters').addEventListener('click', e => { const b = e.target.closest('.dot'); if (b && !b.disabled) startLevel(+b.dataset.i); });

// ---------- Fenêtre ----------
function sheet(title, body, buttons, art) {
  $('sheetT').textContent = title;
  $('sheetB').innerHTML = body;
  $('sheetArt').innerHTML = '';
  $('sheetA').innerHTML = '';
  for (const [label, cls, fn] of buttons) {
    const b = document.createElement('button');
    b.className = cls; b.textContent = label;
    if ([tx.resume, tx.close, tx.back, tx.ok].includes(label)) b.dataset.esc = 1;
    b.onclick = () => { $('sheet').hidden = true; fn && fn(); };
    $('sheetA').append(b);
  }
  $('sheet').hidden = false;
  if (!Effets.calm.matches) $('sheet').firstElementChild.animate([{ opacity: 0, transform: 'translateY(18px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
  $('sheet').firstElementChild.scrollTop = 0;
  if (art) { const m = document.createElement('div'); m.className = 'mini'; $('sheetArt').append(m); if (typeof art === 'function') art(m); else mini(m, set.theme, art); }
  $('sheetA').querySelector('button')?.focus({ preventScroll: true });
}

// Les nouveautés sont présentées une seule fois, avec un vrai petit plateau.
const blank = () => ({ co: L.co, n: 3, m: 3, flip: 0, rows: [1, 2, 1], cols: [2, 1, 1], blocked: [0, 0, 0], stars: [0, 0, 0], numbers: [], st: [[1, 0, 0], [0, 1, 1], [1, 0, 0]] });
const where = (l, flip = l.flip) => { const [a, b] = l.co ? [tx.top, tx.bottom] : [tx.left, tx.right]; return flip ? [b, a] : [a, b]; };
const INTRO = { // le petit plateau qui accompagne chaque présentation
  jeu: () => ({ ...blank(), demo: [1, 0] }),
  no: () => ({ ...blank(), blocked: [2, 0, 4] }),
  vert: () => ({ ...blank(), demo: [1, 0] }),
  flip: () => ({ ...blank(), flip: 1 }),
  lamp: () => ({ ...blank(), blocked: [2, 0, 0], numbers: [{ r: 0, c: 1, k: 3 }] }),
  star: () => ({ ...blank(), stars: [0, 4, 0] }),
  q: () => ({ ...blank(), rows: [1, null, 1], cols: [2, 1, null] }),
  cur: () => ({ ...blank(), shift: [0, 1, 0], ...(L.co ? {} : { st: [[0, 1, 0], [0, 0, 1], [1, 1, 0]], rows: [1, 1, 2], cols: [1, 2, 1] }) }),
};
const ruleRow = (cls, k, t) => `<div><span class="sam ${cls}">${swatch(k)}</span><span>${t}</span></div>`;
function intro(k) {
  const [title, body] = tx.intro[k](...where(L, k === 'flip' ? 1 : L.flip), W(), W().no[L.co ? 0 : 1]);
  return [title, k === 'kind' ? '<div class="rlist">' + ruleRow('wet', 'glued', tx.rule.glued) + ruleRow('wet', 'apart', tx.rule.apart) + '</div>' : body, INTRO[k]?.()];
}
const features = l => ['no', 'vert', 'flip', 'lamp', 'star', 'q', 'cur', 'kind', 'big'].filter(k => ({
  no: l.blocked.some((x, r) => x & ~l.numbers.filter(y => y.r === r).reduce((a, y) => a | 1 << y.c, 0)),
  vert: !l.co, flip: l.flip, lamp: l.numbers.length, star: l.stars.some(x => x), q: [...l.rows, ...l.cols].some(v => v == null),
  cur: l.shift, kind: l.rowK || l.colK, big: l.big,
}[k]));

// ---------- Partie ----------
let L, idx, testing = false, st, hearts, tool = 'X', undo, t0, tp, over = false, small = false; // t0 : début de la grille ; tp : dernier point du temps joué

async function play() {
  if (!LEVELS.length) await loadPack();
  if (LEVELS.length) startLevel(nextLevel());
}
async function startLevel(i, test = false) {
  if (!test && !levelAt(i)) {
    // Grille pas encore prête : une petite attente, le temps de la fabriquer.
    const wait = setTimeout(() => sheet(tx.wait[0], `<p>${tx.wait[1]}</p>`, [[tx.back, 'soft', () => { i = -1; }]]), 250);
    try { await endlessLevel(i + 1); } catch (e) { clearTimeout(wait); sheet(tx.lost[0], `<p>${tx.lost[1]}</p>`, [[tx.ok, 'big']]); return; }
    clearTimeout(wait); if (i < 0) return;
    $('sheet').hidden = true;
  }
  testing = test;
  idx = i; L = test ? TESTS[i] : levelAt(i);
  if (!test && i + 1 + AHEAD > LEVELS.length) prepare(i + 1).catch(() => {}); over = false; aim = null;
  st = range(L.n).map(() => new Array(L.m).fill(0));
  hearts = 3; undo = []; wave = null; teach = null; tp = t0 = Date.now(); last = null; stroke = null;
  $('gLevel').textContent = L.title || tx.level(L.id);
  $('gWorld').textContent = L.big && !test ? tx.big : world(L);
  const co = L.co;
  $('game').className = 'screen ' + (co ? 'co' : 'de');
  $('scene').className = `sc t-${set.theme} ${co ? 'co' : 'de'}`;
  $('game').style.setProperty('--top', `var(--on${L.flip ? 'pool' : 'land'})`);
  $('game').style.setProperty('--bot', `var(--on${L.flip ? 'land' : 'pool'})`);
  build($('board'), L, set.theme, { both: set.both });
  $('toolArt').innerHTML = swatch('on');
  pool = water($('scene'), set.theme, L);
  show('game'); drawHearts(); update(); layout(); enter(); okd = full();
  const queue = [];
  if (!set.seen.jeu) queue.push('jeu');
  for (const f of features(L)) if (!set.seen[f]) queue.push(f);
  if (!test) for (const k in AIDS) if (!isOpen(k) && L.id >= AIDS[k].at) queue.push('aid-' + k);
  (function next() {
    const k = queue.shift(); if (!k) { tp = t0 = Date.now(); update(); return; }
    if (k.startsWith('aid-')) return newAid(k.slice(4), next);
    set.seen[k] = true; keep();
    const [t, b, a] = intro(k);
    sheet(t, b, [[tx.ok, 'big', next]], a);
  })();
}
function layout() {
  const s = $('stage'), side = parseFloat(getComputedStyle($('stage')).getPropertyValue('--g')), tight = s.clientWidth < 380 || s.clientHeight < 520 || L.big;
  const size = fit($('board'), $('scene'), L,
    { x: side, y: s.offsetTop + 4, w: s.clientWidth - 2 * side, h: s.clientHeight - 8, oy: s.offsetTop },
    tight ? { K: 31, B: 8, M: L.big ? 36 : 39, gap: L.big ? 3 : 4, edge: 3 } : {}); // on rogne sur les marges, pas sur les cases
  small = Math.min(size.w, size.h) < 44; // petites cases : on vise, puis on lève le doigt
  s.dataset.size = JSON.stringify(size);
  if (pool) { // pas d'éclat de lumière sur les chiffres
    const o = pool.cv.getBoundingClientRect();
    pool.avoid = $('board').K.map(e => { const b = e.getBoundingClientRect(); return { x: b.x - o.x, y: b.y - o.y, w: b.width, h: b.height }; });
  }
  Effets.wake();
}
addEventListener('resize', () => { if (L && !$('game').hidden) layout(); });

function coach() {
  const ons = st.flat().filter(x => x === 1).length;
  const says = tx.coach(W()), t = teach ? tx.aidTry[teach] : testing ? '' : idx === 0 ? says[ons ? 1 : 0] : says[idx + 1] || '';
  if ($('coach').textContent !== t) $('coach').textContent = t;
  const h = $('coach').offsetHeight;
  $('coach').hidden = !t;
  if (h !== $('coach').offsetHeight && !$('game').hidden && $('board').P) layout();
}
function update() {
  paint($('board'), L, st);
  $('aidN').textContent = Object.keys(AIDS).reduce((a, k) => a + (isOpen(k) ? stock(k) : 0), 0);
  $('aidBtn').classList.toggle('look', !!teach);
  $('undoBtn').disabled = !undo.length;
  coach();
}
function drawHearts(moved) {
  $('hearts').innerHTML = range(3).map(i => `<svg class="${i < hearts ? '' : 'off'} ${i !== moved ? '' : i < hearts ? 'won' : 'lost'}"><use href="#i-heart"/></svg>`).join('');
  $('hearts').setAttribute('aria-label', tx.lives(hearts));
}
const cell = (r, c) => $('board').P[r * L.m + c];
function fx(r, c, cls, ms = 450) { const e = cell(r, c); e.classList.add(cls); setTimeout(() => e.classList.remove(cls), ms); }
const refl = (r, c) => { const [a, b] = reflOf(L, r, c); return $('board').Q[a * L.m + b]; };
let hotT = 0;
function hot(r, c, ms = 900) {
  clearTimeout(hotT);
  for (const e of $('board').K) e.classList.toggle('hot', e.dataset.k === 'row' + r || e.dataset.k === 'col' + c);
  hotT = setTimeout(() => $('board').K.forEach(e => e.classList.remove('hot')), ms);
}
function twin(r, c) { hot(r, c); const e = refl(r, c); e.classList.add('twin'); setTimeout(() => e.classList.remove('twin'), 420); }

// ---------- Les moments : ronds dans l'eau, lignes réussies (dessins : www/effets.js) ----------
let pool = null, okd = new Set(); // okd : lignes, colonnes et lanternes déjà fêtées
const mid = e => { const a = $('app').getBoundingClientRect(), b = e.getBoundingClientRect(); return [b.x - a.x + b.width / 2, b.y - a.y + b.height / 2]; };
// Étincelles au centre d'un élément, ou sur son bord (o.edge). o.wet : couleurs qui ressortent dans le reflet.
function sparkle(e, o = {}) {
  if (!e) return;
  const b = e.getBoundingClientRect();
  Effets.eclat(...mid(e), { hues: T().etin[o.wet ? 1 : 0], ...(o.edge ? { rx: b.width * 0.5, ry: b.height * 0.5 } : {}), ...o });
}
function ring(r, c, wait = 0) {
  if (!pool) return;
  const b = refl(r, c).getBoundingClientRect(), o = pool.cv.getBoundingClientRect();
  Effets.rond(pool, b.x - o.x + b.width / 2, b.y - o.y + b.height / 2, b.width, b.height, 90 + wait);
}
// Les cases apparaissent en partant de la ligne du miroir.
function enter() {
  const b = $('board'), { n, m, co, flip } = L, far = (r, c) => co ? (flip ? r : n - 1 - r) : (flip ? c : m - 1 - c), near = (r, c) => co ? (flip ? n - 1 - r : r) : (flip ? m - 1 - c : c);
  // Côté jeu comme côté reflet, la distance au miroir est la même pour une case et son image.
  [b.P, b.Q].forEach(a => a.forEach((e, i) => { const r = Math.floor(i / m), c = i % m; e.style.setProperty('--e', Math.min(far(r, c), a === b.Q ? near(r, c) : 99) * 28 + (co ? c : r) * 10 + 'ms'); }));
  b.classList.add('enter'); setTimeout(() => b.classList.remove('enter'), 800);
}
// Ce qui est réussi à cet instant. Un chiffre caché n'est jamais fêté : cela donnerait sa valeur.
function full() {
  const s = new Set(), has = i => st[i].filter(x => x === 1).length;
  L.rows.forEach((k, r) => { if (k != null && has(r) === k) s.add('row' + r); });
  L.cols.forEach((k, c) => { if (k != null && st.reduce((a, x) => a + (x[c] === 1), 0) === k) s.add('col' + c); });
  L.numbers.forEach(({ r, c, k }, i) => { if (around(L, st, r, c) === k) s.add('num' + i); });
  return s;
}
// Un frisson part de la case jouée, court jusqu'au chiffre, et quelques étincelles s'envolent.
function cheer(r0, c0) {
  const was = okd; okd = full();
  let first = true;
  for (const k of okd) {
    if (was.has(k)) continue;
    const i = +k.slice(3), kind = k.slice(0, 3);
    if (kind === 'num') { const { r, c } = L.numbers[i], e = $('board').Q[r * L.m + c]; pulse(e, 'lit', 700); sparkle(e, { n: 6, edge: 1, wet: 1, v: 70, s: 5.5, wait: 160 }); continue; }
    const cells = range(kind === 'row' ? L.m : L.n).map(x => kind === 'row' ? [i, x] : [x, i]).filter(([r, c]) => st[r][c] === 1);
    let end = 0;
    for (const [r, c] of cells) {
      const d = 60 + (Math.abs(r - r0) + Math.abs(c - c0)) * 55, p = cell(r, c), q = refl(r, c); end = Math.max(end, d);
      for (const e of [p, q]) { e.style.setProperty('--dd', d + 'ms'); pulse(e, 'done', d + 560); }
      sparkle(p, { n: 6, edge: 1, v: 75, s: 6.5, wait: d + 90 });
      if (r !== r0 || c !== c0) ring(r, c, d); // la case jouée a déjà le sien
    }
    const num = $('board').K.find(e => e.dataset.k === k && !e.classList.contains('onland'));
    num.style.setProperty('--dd', end + 90 + 'ms'); pulse(num, 'done', end + 750);
    sparkle(num, { n: 9, v: 115, s: 7, wet: 1, wait: end + 190 });
    if (first) { setTimeout(() => buzz(12), end + 150); first = false; }
  }
}
function pulse(e, cls, ms) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); clearTimeout(e['t' + cls]); e['t' + cls] = setTimeout(() => e.classList.remove(cls), ms); }

function color(r, c) {
  if (st[r][c] === 1 || st[r][c] === 3) return;
  if (bit(L.sol[r], c)) {
    st[r][c] = 1; buzz(15);
    if (set.auto) autoCross(r, c);
    update(); ring(r, c);
    if (won()) win(); else cheer(r, c);
  } else {
    st[r][c] = 3; hearts--; buzz([60, 40, 60]);
    update(); fx(r, c, 'shake'); drawHearts(hearts);
    if (hearts <= 0) lose();
  }
}
// En option : quand une ligne a son compte, ses autres cases reçoivent une croix.
function autoCross(r, c) {
  if (L.rows[r] != null && st[r].filter(x => x === 1).length === L.rows[r]) for (let x = 0; x < L.m; x++) if (!st[r][x]) st[r][x] = 2;
  if (L.cols[c] != null && st.filter(row => row[c] === 1).length === L.cols[c]) for (let y = 0; y < L.n; y++) if (!st[y][c]) st[y][c] = 2;
}
const won = () => st.every((row, r) => row.every((v, c) => (v === 1) === !!bit(L.sol[r], c)));

// Une touche : croix. Deux touches : colorier. Glisser : plusieurs croix.
let last = null, stroke = null, aim = null;
// Petites cases : la ligne et la colonne s'éclairent sous le doigt, on valide en le levant.
function target(h) {
  const b = $('board');
  b.querySelectorAll('.ax,.aim,.eye').forEach(e => e.classList.remove('ax', 'aim', 'eye'));
  aim = h; b.classList.toggle('aiming', !!h);
  if (!h) { b.K?.forEach(e => e.classList.remove('hot')); return; }
  b.P.forEach(e => { if (+e.dataset.r === h[0] || +e.dataset.c === h[1]) e.classList.add('ax'); });
  cell(...h).classList.add('aim'); refl(...h).classList.add('eye'); hot(...h, 60000);
}
const hit = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#board>.p'); return b && [+b.dataset.r, +b.dataset.c]; };
function mark(r, c) {
  const v = st[r][c]; if (v === 1 || v === 3 || v === stroke.to) return;
  stroke.moves.push([r, c, v]); st[r][c] = stroke.to; twin(r, c); update();
}
$('board').addEventListener('pointerdown', e => {
  if (over || e.button) return;
  const h = hit(e); if (!h) return;
  e.preventDefault();
  if (wave) return waveAt(h);
  const [r, c] = h, now = e.timeStamp;
  if (tool === 'F' && small) return target(h);
  twin(r, c);
  if (tool === 'F') return color(r, c);
  if (last && last.r === r && last.c === c && now - last.t < 380) {
    // La première touche avait changé la croix : on la remet comme avant, puis on colorie.
    if (last.s.moves.length === 1 && undo.at(-1) === last.s.moves) { undo.pop(); st[r][c] = last.s.moves[0][2]; }
    last = null; stroke = null;
    return color(r, c);
  }
  stroke = { to: st[r][c] === 2 ? 0 : 2, moves: [] };
  mark(r, c);
  if (stroke.moves.length) { undo.push(stroke.moves); buzz(6); }
  last = { r, c, t: now, s: stroke };
  update();
});
addEventListener('pointermove', e => { if (wave) { if (wave.at) { const h = hit(e); if (h) waveAt(h); } return; } if (aim) { const h = hit(e); if (h && (h[0] !== aim[0] || h[1] !== aim[1])) target(h); return; } if (stroke && !over) { const h = hit(e); if (h && stroke.moves.length) mark(...h); } });
addEventListener('pointerup', e => {
  if (wave) { if (wave.at) { const h = hit(e); if (h) fillWave(h); else waveAt(null); } return; }
  stroke = null; if (!aim) return;
  const h = hit(e); target(null); // doigt levé hors de la grille : rien ne se passe
  if (h && !over) color(...h);
});
addEventListener('pointercancel', () => { stroke = null; if (wave) waveAt(null); if (aim) target(null); });
// Clavier : Entrée ou Espace utilise l'outil choisi.
$('board').addEventListener('click', e => {
  const b = e.target.closest('.p'); if (!b || e.detail || over) return;
  const r = +b.dataset.r, c = +b.dataset.c;
  if (wave) return fillWave([r, c]);
  if (tool === 'F') return color(r, c);
  stroke = { to: st[r][c] === 2 ? 0 : 2, moves: [] }; mark(r, c); if (stroke.moves.length) undo.push(stroke.moves); stroke = null; update();
});

const setTool = t => { tool = t; $('toolX').setAttribute('aria-pressed', t === 'X'); $('toolF').setAttribute('aria-pressed', t === 'F'); };
$('toolX').onclick = () => setTool('X');
$('toolF').onclick = () => setTool('F');
$('undoBtn').onclick = () => { for (const [r, c, v] of undo.pop() || []) if (st[r][c] === 0 || st[r][c] === 2) st[r][c] = v; update(); };
$('rulesBtn').onclick = () => {
  const f = features(L), r = tx.rule, has = (...k) => k.some(x => L.rowK?.includes(x) || L.colK?.includes(x));
  sheet(tx.rulesT, '<div class="rlist">' + ruleRow('dry', 'on', r.on(...where(L))) + ruleRow('wet', '3', r.num(W())) + ruleRow('dry', 'x', r.x) +
    (f.includes('no') ? ruleRow('wet', 'no', r.no(W().no[L.co ? 0 : 1])) : '') +
    ['lamp', 'star', 'q', 'cur'].map(k => f.includes(k) ? ruleRow('wet', k === 'q' ? '?' : k, r[k]) : '').join('') +
    (has(1) ? ruleRow('wet', 'glued', r.glued) : '') + (has(2) ? ruleRow('wet', 'apart', r.apart) : '') + '</div>', [[tx.resume, 'big']]);
};
$('moreBtn').onclick = () => sheet(L.title || tx.level(L.id), `<p>${esc(world(L))}, ${esc(tier(L).toLowerCase())}</p>`, [
  [tx.resume, 'big'],
  [tx.restart, 'soft', () => startLevel(idx, testing)],
  [tx.settings, 'soft', settings],
]);

// ---------- Aides : un stock commun à tous les niveaux ----------
const AIDS = { hint: { at: 1, icon: 'i-hint' }, buoy: { at: 20, icon: 'i-buoy' }, wave: { at: 60, icon: 'i-wave' }, clear: { at: 210, icon: 'i-sun' } };
const bag = { hint: 3, buoy: 0, wave: 0, clear: 0, open: {}, turn: 0, played: 0, ...store.get('mirodoku-aides') };
const saveBag = () => store.set('mirodoku-aides', bag);
const isOpen = k => k === 'hint' || !!bag.open[k];
const stock = k => set.inf ? 9 : bag[k];
let wave = null, teach = null; // wave : { by: 'r' ou 'c', at: case sous le doigt } ; teach : aide offerte à essayer
function spend(k) { if (!set.inf) { bag[k]--; saveBag(); } teach = null; }

function drawAids(msg = '') {
  $('aidMsg').textContent = msg; $('aidMsg').hidden = !msg;
  $('aidList').innerHTML = Object.keys(AIDS).map(k => {
    const open = isOpen(k), n = stock(k);
    return `<button class="aid ${!open ? 'off' : n ? '' : 'none'} ${teach === k ? 'look' : ''}" data-aid="${k}">${use(open ? AIDS[k].icon : 'i-lock')}<em>${!open ? tx.aidAt(AIDS[k].at) : n || (ADS || !APP ? use('i-play') : '') + '+1'}</em><b>${tx.aidName[k]}</b><small>${tx.aidTxt[k]}</small></button>`;
  }).join('');
  $('aids').hidden = false;
}
$('aidBtn').onclick = () => { if (!over) drawAids(); };
$('aidClose').onclick = () => { $('aids').hidden = true; };
$('aids').addEventListener('click', e => { if (e.target === $('aids')) $('aids').hidden = true; });
$('aidList').addEventListener('click', e => {
  const k = e.target.closest('.aid')?.dataset.aid; if (!k) return;
  if (!isOpen(k)) return drawAids(tx.aidLocked(tx.aidName[k], AIDS[k].at));
  if (k === 'buoy' && hearts > 2) return drawAids(tx.livesFull);
  if (k === 'clear' && ![...L.rows, ...L.cols].includes(null)) return drawAids(tx.noHidden);
  $('aids').hidden = true;
  if (!stock(k)) return refill(k);
  ({ hint: useHint, buoy: useBuoy, wave: startWave, clear: useClear })[k]();
});

// Présentation d'une nouvelle aide : une petite démo qui tourne, puis une utilisation offerte.
function newAid(k, next) {
  sheet(tx.aidNew[k], tx.aidDemo[k], [[tx.ok, 'big', () => {
    bag.open[k] = 1; bag[k]++; saveBag();
    if (tx.aidTry[k]) teach = k;
    next();
  }]], el => {
    const base = { ...blank(), st: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] }, frames = {
      buoy: on => { el.classList.add('lives'); el.innerHTML = `<div>${[1, 1, on].map((x, i) => `<svg class="${x ? '' : 'off'} ${on && i === 2 ? 'pop' : ''}"><use href="#i-heart"/></svg>`).join('')}</div>`; },
      wave: on => { mini(el, set.theme, { ...base, st: on ? [[0, 0, 0], [2, 1, 1], [0, 0, 0]] : base.st }); if (on) el.querySelectorAll('.p[data-r="1"]').forEach(x => x.classList.add('pick')); },
      clear: on => { mini(el, set.theme, on ? base : { ...base, rows: [1, null, 1], cols: [2, 1, null] }); if (on) for (const x of ['row1', 'col2']) el.querySelector(`[data-k="${x}"]`).classList.add('shown'); },
    };
    let on = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0; frames[k](on);
    if (!on) { const t = setInterval(() => { if (!el.isConnected || $('sheet').hidden) return clearInterval(t); frames[k](on = 1 - on); }, 1500); }
  });
}

function useBuoy() {
  spend('buoy'); hearts = Math.min(3, hearts + 1); over = false;
  update(); drawHearts(hearts - 1); buzz(30);
  sparkle($('hearts').children[hearts - 1], { n: 8, hues: ['#ee4058', '#ff8a98', '#ffc94d'] });
}
function useClear() {
  const hid = [...L.rows.map((v, i) => v == null && 'row' + i), ...L.cols.map((v, i) => v == null && 'col' + i)].filter(Boolean);
  spend('clear');
  // Copie : la grille du pack garde ses chiffres cachés si on recommence.
  L = { ...L, rows: L.sol.map(x => range(L.m).filter(c => bit(x, c)).length), cols: range(L.m).map(c => L.sol.filter(x => bit(x, c)).length) };
  build($('board'), L, set.theme, { both: set.both }); update(); layout(); buzz(30); okd = full();
  const e = $('board').K.filter(x => hid.includes(x.dataset.k)); e.forEach((x, i) => { x.classList.add('shown'); sparkle(x, { n: 5, wet: 1, v: 80, s: 5, wait: 80 + i * 70 }); }); setTimeout(() => e.forEach(x => x.classList.remove('shown')), 2400);
}
function startWave() { wave = { by: 'r', at: null }; $('waveBar').hidden = $('waveTip').hidden = false; $('game').classList.add('waving'); waveBy('r'); }
function endWave() { waveAt(null); wave = null; $('waveBar').hidden = $('waveTip').hidden = true; $('game').classList.remove('waving'); }
function waveBy(by) { wave.by = by; $('waveR').setAttribute('aria-pressed', by === 'r'); $('waveC').setAttribute('aria-pressed', by === 'c'); $('waveTip').textContent = tx.waveTip[by]; }
const inWave = (e, h) => +e.dataset[wave.by] === h[wave.by === 'r' ? 0 : 1];
function waveAt(h) { wave.at = h; $('board').P.forEach(e => e.classList.toggle('pick', !!h && inWave(e, h))); }
function fillWave(h) {
  const cells = $('board').P.filter(e => inWave(e, h)).map(e => [+e.dataset.r, +e.dataset.c]);
  const todo = cells.filter(([r, c]) => bit(L.sol[r], c) ? st[r][c] !== 1 : st[r][c] < 2);
  if (!todo.length) { waveAt(null); $('waveTip').textContent = tx.waveFull; return; }
  spend('wave'); endWave();
  todo.forEach(([r, c], i) => {
    st[r][c] = bit(L.sol[r], c) ? 1 : 2;
    for (const e of [cell(r, c), refl(r, c)]) { e.style.setProperty('--td', i * 70 + 'ms'); setTimeout(() => e.style.removeProperty('--td'), 1200); }
    if (st[r][c] === 1) ring(r, c, i * 70);
  });
  if (set.auto) for (const [r, c] of todo) if (st[r][c] === 1) autoCross(r, c);
  undo = []; update(); buzz([15, 40, 15]);
  todo.forEach(([r, c], i) => setTimeout(() => { if (L && !$('game').hidden) fx(r, c, 'hint', 1200); }, i * 70));
  if (won()) win(); else cheer(...todo[0]);
}
$('waveR').onclick = () => waveBy('r'); $('waveC').onclick = () => waveBy('c'); $('waveNo').onclick = endWave;

// ---------- Pubs ----------
// ADS passera à true quand AdMob sera branché. En attendant : simulées dans la version web de test,
// offertes dans l'appli d'essai. Deux emplacements : une aide vide, et entre deux grilles,
// quand le joueur a joué AD_GAP secondes depuis la dernière (environ deux grilles dures).
const ADS = false, AD_GAP = 300, AD_FROM = 15;
function showAd(then) {
  if (APP || !set.ads) return then();
  let left = 3; $('sheet').hidden = true;
  sheet(tx.adT, `<p>${tx.adB}</p>`, [[left + '…', 'big', then]]);
  const b = $('sheetA').firstChild; b.disabled = true;
  const t = setInterval(() => { b.textContent = --left > 0 ? left + '…' : tx.close; if (left <= 0) { b.disabled = false; clearInterval(t); } }, 1000);
}
function earn(k, then) { showAd(() => { bag[k]++; bag.played = 0; saveBag(); update(); then(); }); }
function refill(k) {
  const ad = ADS || !APP;
  sheet(tx.empty[k], `<p>${ad ? tx.emptyAd : tx.emptyFree}</p>`, [[ad ? tx.watch : tx.take, 'big', () => earn(k, drawAids)], [tx.noThanks, 'soft']]);
}
// Entre deux grilles seulement, jamais pendant une partie ni dans les premiers niveaux.
function count() { bag.played += Math.min(Math.round((Date.now() - tp) / 1000), 600); tp = Date.now(); saveBag(); }
function pause(then) {
  if (testing || L.id < AD_FROM || bag.played < AD_GAP || (APP && !ADS)) return then();
  bag.played = 0; saveBag(); showAd(then);
}

// L'Astuce : colorie une case que l'on peut déduire.
function useHint() {
  const { n, m } = L, g = range(n * m).map(i => {
    const r = Math.floor(i / m), c = i % m, [y, x] = reflOf(L, r, c);
    return st[r][c] === 1 || bit(L.stars[y], x) ? 1 : st[r][c] === 3 || bit(L.blocked[y], x) || (st[r][c] === 2 && !bit(L.sol[r], c)) ? 2 : 0;
  });
  const lines = [
    ...L.rows.map((k, r) => [range(m).map(c => r * m + c), k]), ...L.cols.map((k, c) => [range(n).map(r => r * m + c), k]),
    ...L.numbers.map(({ r, c, k }) => [range(9).map(i => [r - 1 + Math.floor(i / 3), c - 1 + i % 3]).filter(([y, x]) => (y !== r || x !== c) && y >= 0 && y < n && x >= 0 && x < m).map(([y, x]) => { const [a, b] = playOf(L, y, x); return a * m + b; }), k]),
  ].filter(([, k]) => k != null);
  const open = i => st[Math.floor(i / m)][i % m] !== 1;
  let target = g.findIndex((v, i) => v === 1 && open(i));
  for (const [cells, k] of lines) {
    if (target >= 0) break;
    const u = cells.filter(i => !g[i]);
    if (u.length && cells.filter(i => g[i] === 1).length + u.length === k) target = u.find(open) ?? -1;
  }
  if (target < 0) target = g.findIndex((v, i) => bit(L.sol[Math.floor(i / m)], i % m) && open(i));
  if (target < 0) return;
  spend('hint');
  const r = Math.floor(target / m), c = target % m;
  st[r][c] = 1; if (set.auto) autoCross(r, c);
  update(); fx(r, c, 'hint', 1400); twin(r, c); ring(r, c); sparkle(cell(r, c), { n: 7, edge: 1, v: 75 });
  if (won()) win(); else cheer(r, c);
}

// ---------- Fin de partie ----------
const PRAISE = [0.5, 0.8, 1.2, Infinity];
function win() {
  over = true;
  const sec = Math.max(1, Math.round((Date.now() - t0) / 1000)), bd = $('board');
  const gains = [], had = purse();
  if (!testing) {
    // Première réussite : une Astuce tous les 10 niveaux, et tous les 20 une autre aide, à tour de rôle.
    if (!done[L.id] && L.id % 10 === 0) gains.push('hint');
    if (!done[L.id] && L.id % 20 === 0) { const o = Object.keys(AIDS).slice(1).filter(isOpen); if (o.length) gains.push(o[bag.turn++ % o.length]); }
    for (const k of gains) bag[k]++;
    count();
    done[L.id] = Math.max(done[L.id] || 0, hearts); saveDone();
  }
  buzz([20, 40, 20]);
  [bd.P, bd.Q].forEach(a => a.forEach((e, i) => e.style.setProperty('--d', (Math.floor(i / L.m) + i % L.m) * 45 + 'ms')));
  bd.classList.add('win');
  // Trois petits feux d'artifice au-dessus du plateau, et des ronds sous chaque reflet
  const a = $('app').getBoundingClientRect(), b = bd.getBoundingClientRect(), box = [b.x - a.x, b.y - a.y];
  [[0.24, 0.2, 180], [0.78, 0.34, 400], [0.46, 0.68, 620]].forEach(([x, y, wait]) => {
    const wet = L.co ? (y < 0.5) === !!L.flip : (x < 0.5) === !!L.flip;
    Effets.feu(box[0] + b.width * x, box[1] + b.height * y, { hues: T().etin[wet ? 1 : 0], r: Math.min(64, b.width * 0.17), wait });
  });
  st.forEach((row, r) => row.forEach((v, c) => { if (v === 1) ring(r, c, (r + c) * 45 + 80); }));
  const word = tx.praise[PRAISE.findIndex(k => sec / (8 + L.difficulty * 2.5) <= k)];
  setTimeout(() => { if (!$('game').hidden) sheet(word, `<div class="stars">${range(3).map(i => `<span>${use('i-star')}${i < hearts ? `<svg class="on" style="animation-delay:${180 + i * 150}ms" aria-hidden="true"><use href="#i-star"/></svg>` : ''}</span>`).join('')}</div><p>${tx.solved(sec)}</p>${testing ? '' : `<div class="gain"><span class="sum" id="winSum" aria-label="${tx.stars(purse())}">${sumHtml(had)}</span>${gains.map(k => `<span>${use(AIDS[k].icon)}+1 ${tx.aidName[k]}</span>`).join('')}</div>`}`,
    [...(!testing || idx < TESTS.length - 1 ? [[testing ? 'Essai suivant' : tx.next, 'big', () => pause(() => startLevel(idx + 1, testing))]] : []),
      // La première fois qu'on peut s'offrir une ambiance de plus, on le dit.
      ...(!testing && toBuy().some(c => had < c && purse() >= c) ? [[tx.moodNew, 'soft', () => show('style')]] : []), back()]);
    if (!$('sheet').hidden) [...document.querySelectorAll('.stars .on')].forEach((e, i) => sparkle(e.parentNode, { n: 6, v: 120, s: 7, wait: 360 + i * 150 }));
    // Le total monte, une étoile après l'autre.
    const box = $('winSum');
    for (let k = had + 1; box && k <= purse(); k++) setTimeout(() => { box.innerHTML = sumHtml(k); pulse(box.firstChild, 'hop', 400); buzz(8); }, 950 + (k - had) * 170);
  }, 1000);
}
const back = () => testing ? ['Tous les essais', 'soft', () => show('tests')] : [tx.all, 'soft', () => show('levels')];
function lose() {
  over = true; teach = null;
  count();
  const free = APP && !ADS, buoy = isOpen('buoy') ? [stock('buoy') ? [tx.useBuoy(stock('buoy')), 'big', useBuoy] : [free ? tx.freeBuoy : tx.adBuoy, 'big', () => earn('buoy', useBuoy)]] : [];
  setTimeout(() => sheet(tx.noLives[0], `<p>${buoy.length ? tx.keepGrid : tx.noLives[1]}</p>`,
    [...buoy, [tx.retry, buoy.length ? 'soft' : 'big', () => pause(() => startLevel(idx, testing))], back()]), 700);
}

// ---------- Réglages ----------
function settings() {
  const o = k => `<label><input type="checkbox" role="switch" data-o="${k}" ${set[k] ? 'checked' : ''}><span>${tx.opt[k]}</span></label>`;
  const langs = [['', tx.auto], ...Object.entries(TEXTES).map(([k, t]) => [k, t.nom])];
  sheet(tx.settings, '<div class="setl">' + o('both') + o('auto') + o('vib') + (APP ? '' : o('all') + o('inf') + o('rich') + o('ads')) +
    `<label class="pickl">${tx.langue}<select data-o="lang">${langs.map(([k, n]) => `<option value="${k}" ${(set.lang || '') === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>`, [[tx.close, 'big', () => {
    if (!$('game').hidden) { build($('board'), L, set.theme, { both: set.both }); update(); layout(); okd = full(); }
    if (!$('levels').hidden) drawLevels();
    homeLabel();
  }], [tx.legalBtn, 'soft', legal]]);
}
function legal() {
  sheet(tx.legalT, '<div class="txt">' + tx.legal.map(t => `<p>${t}</p>`).join('') + '</div>', [[tx.back, 'big', settings]]);
}
$('sheetB').addEventListener('change', e => { 
  const k = e.target.dataset.o; if (!k) return;
  set[k] = k === 'lang' ? e.target.value : e.target.checked; keep();
  if (k !== 'lang') return;
  applyLang(); settings();
  if (L) { $('gLevel').textContent = L.title || tx.level(L.id); $('gWorld').textContent = L.big && !testing ? tx.big : world(L); }
 });

$('playBtn').onclick = play;
$('levelsBtn').onclick = () => show('levels');
$('moodBtn').onclick = () => show('style');
$('settingsBtn').onclick = settings;

applyLang();
applyTheme();
loadPack();
show(query.has('choix') ? 'style' : query.has('essais') ? 'tests' : 'home');
}
