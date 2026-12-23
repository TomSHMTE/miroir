// Mirodoku — le jeu.
'use strict';
{
const $ = id => document.getElementById(id);
const bit = (x, c) => (x >> c) & 1;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const range = n => [...Array(n).keys()];
const use = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

// ---------- Ambiances ----------
// on / ref : dessin de la case et de son reflet (sinon, fait en CSS).
// no : ce qui empêche le reflet [miroir couché, miroir debout].
const EAU = ['a-wob', 'a-sharp'];
const ECLAT = 'un éclat de verre';
const THEMES = {
  canal: { name: 'Fenêtres du soir', txt: 'Allume les fenêtres, elles brillent dans le canal.', bar: '#2f2563', ref: EAU, no: ['a-boat', 'a-crack'], noName: ['une barque', ECLAT], lamp: 'a-lamp', verb: 'Allumer', it: 'l\'allumer', many: 'allumer' },
  lac: { name: 'Lac au matin', txt: 'Lumineux et doux, au bord de l\'eau.', bar: '#c3e0f8', ref: EAU, no: ['a-rock', 'a-crack'], noName: ['un rocher', ECLAT], lamp: 'a-lamp', verb: 'Colorier', it: 'la colorier', many: 'colorier' },
  etang: { name: 'Jardin d\'eau', txt: 'Fais fleurir le bord de l\'étang.', bar: '#dcefcb', on: ['a-flower'], ref: ['a-flower', 'a-flower'], no: ['a-pad', 'a-crack'], noName: ['un nénuphar', ECLAT], lamp: 'a-lamp', verb: 'Fleurir', it: 'la fleurir', many: 'fleurir' },
  bois: { name: 'Bois et jade', txt: 'Comme un vrai plateau de jeu en bois.', bar: '#e6b676', no: ['a-plate', 'a-plate'], noName: ['une plaque de laiton', 'une plaque de laiton'], lamp: 'a-disc', verb: 'Remplir', it: 'la remplir', many: 'remplir' },
  encre: { name: 'Encre pliée', txt: 'Peins une moitié, plie : l\'autre s\'imprime.', bar: '#ffffff', on: ['a-blob0', 'a-blob1', 'a-blob2'], ref: 'on', no: ['a-tape', 'a-tape'], noName: ['un ruban adhésif', 'un ruban adhésif'], lamp: 'a-disc', verb: 'Peindre', it: 'la peindre', many: 'peindre' },
  couleurs: { name: 'Arc-en-ciel', txt: 'Même couleur des deux côtés : on s\'y retrouve tout de suite.', bar: '#fbf7f3', no: ['a-no', 'a-no'], noName: ['une case barrée', 'une case barrée'], lamp: 'a-disc', verb: 'Colorier', it: 'la colorier', many: 'colorier' },
  contraste: { name: 'Contraste fort', txt: 'Noir, blanc et jaune, pour bien voir.', bar: '#000000', no: ['a-no', 'a-no'], noName: ['une case barrée', 'une case barrée'], lamp: 'a-disc', verb: 'Colorier', it: 'la colorier', many: 'colorier' },
};
// ---------- Dispositions ----------
const LAYOUTS = {
  'couche-egal': { name: 'Couché, mêmes cases', txt: 'On joue en haut. Le reflet a la même taille.' },
  'couche-fin': { name: 'Couché, reflet fin', txt: 'On joue en haut, avec les plus grandes cases.' },
  'debout-egal': { name: 'Debout, mêmes cases', txt: 'On joue à gauche. Le reflet a la même taille.' },
  'debout-fin': { name: 'Debout, reflet fin', txt: 'On joue à gauche, sur de plus grandes grilles.' },
};
const FIN = 0.56; // épaisseur du reflet dans les dispositions « reflet fin »
const isCo = lay => lay.startsWith('couche');
const isFin = lay => lay.endsWith('fin');

// ---------- Réglages et sauvegarde ----------
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const SET = 'mirodoku-reglages';
let set = { theme: 'canal', layout: 'couche-egal', seen: {}, auto: false, vib: true, all: false, both: false, ...store.get(SET) };
const query = new URLSearchParams(location.search);
if (THEMES[query.get('style')]) set.theme = query.get('style');
const askedLayout = { couche: 'couche-fin', debout: 'debout-fin' }[query.get('v')] || query.get('vue'); // ?v= : anciens liens
if (LAYOUTS[askedLayout]) set.layout = askedLayout;
if (!THEMES[set.theme]) set.theme = 'canal';
if (!LAYOUTS[set.layout]) set.layout = 'couche-egal';
const keep = () => store.set(SET, set);
keep();
let done = {}; // étoiles gagnées par niveau, pour la disposition en cours
const saveDone = () => store.set('mirodoku-fait-' + set.layout, done);
const buzz = ms => { if (set.vib) try { navigator.vibrate?.(ms); } catch (e) {} };
const T = () => THEMES[set.theme];

let LEVELS = [], loading = null;
const packs = {};
function loadPack() {
  const lay = set.layout;
  done = store.get('mirodoku-fait-' + lay) || {};
  packs[lay] ??= fetch(`levels-${lay}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  loading = packs[lay].then(l => { if (set.layout === lay) { LEVELS = l; homeLabel(); } })
    .catch(() => { delete packs[lay]; $('playBtn').textContent = 'Pas de réseau, réessayer'; });
  return loading;
}

// ---------- Plateau : même fabrication pour le jeu et pour les aperçus ----------
// Emplacement (ligne, colonne) de chaque élément. Les chiffres d'un sens sont
// posés sur la ligne du miroir, pour laisser toute la place aux cases.
function pos(l, co, kind, r, c) {
  const { n, m, flip } = l;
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

function build(bd, l, lay, theme, { mini = false, both = false } = {}) {
  const co = isCo(lay), t = THEMES[theme], side = co ? 0 : 1, { n, m } = l;
  const at = (k, r, c) => { const [a, b] = pos(l, co, k, r, c); return `grid-area:${a}/${b}`; };
  const hue = (r, c) => `--h:var(--h${(co ? r : c) % 9})`;
  const art = (r, c) => t.on ? use(t.on[(r * 2 + c) % t.on.length]) : '';
  const refArt = (r, c) => t.ref === 'on' ? art(r, c) : t.ref ? use(t.ref[side]) : '';
  const tag = mini ? 'span' : 'button';
  const clue = (k, cls, kind, r, c) => `<div class="k ${kind.slice(0, 3)} ${cls} ${k == null ? 'hid' : ''}" data-k="${kind.slice(0, 3)}${kind.startsWith('row') ? r : c}" style="${at(kind, r, c)};${hue(r, c)}"><span>${k == null ? '?' : k}</span></div>`;
  let h = '';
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
      h += `<div class="c q ${lamp ? 'lamp' : no ? 'no' : ''}" style="${at('q', r, c)};${hue(r, c)}" aria-hidden="true">` +
        (lamp ? use(t.lamp) + `<b>${lamp.k}</b>` : no ? use(t.no[side], 'no') : `<i>${refArt(r, c)}</i>${star ? use('i-star', 'st') : ''}`) + '</div>';
    }
  }
  bd.className = `bd t-${theme} ${co ? 'co' : 'de'} ${isFin(lay) ? 'fin' : ''}`;
  bd.innerHTML = h;
  bd.P = [...bd.querySelectorAll(':scope>.p')];
  bd.Q = [...bd.querySelectorAll(':scope>.q')];
  bd.K = [...bd.querySelectorAll(':scope>.k')];
}

const around = (l, st, r, c) => {
  let k = 0;
  for (let y = r - 1; y <= r + 1; y++) for (let x = c - 1; x <= c + 1; x++) if ((y !== r || x !== c) && st[y]?.[x] === 1) k++;
  return k;
};
// Met à jour l'affichage d'après l'état : 0 vide, 1 coloriée, 2 croix, 3 erreur.
function paint(bd, l, st) {
  const { n, m } = l;
  for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) {
    const i = r * m + c, s = st[r][c], p = bd.P[i], q = bd.Q[i];
    p.classList.toggle('on', s === 1); p.classList.toggle('xx', s === 2); p.classList.toggle('bad', s === 3);
    q.classList.toggle('on', s === 1); q.classList.toggle('xx', s >= 2);
    if (p.tagName === 'BUTTON') p.setAttribute('aria-label', `Ligne ${r + 1}, colonne ${c + 1}${s === 1 ? ', coloriée' : s >= 2 ? ', croix' : ''}`);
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
function fit(bd, sc, l, lay, box, { K = 32, M = 38, gap = 5, max = 104, ratio = 1.4 } = {}) {
  const { n, m, flip } = l, co = isCo(lay), k = isFin(lay) ? FIN : 1;
  let w, h;
  if (co) { w = (box.w - K - gap * m) / m; h = (box.h - M - gap * 2 * n) / (n * (1 + k)); }
  else { w = (box.w - M - gap * 2 * m) / (m * (1 + k)); h = (box.h - K - gap * n) / n; }
  w = Math.min(w, h * ratio, max); h = Math.min(h, w * ratio, max);
  const rw = co ? w : w * k, rh = co ? h * k : h;
  const rep = (x, v) => `repeat(${x},${v.toFixed(2)}px)`;
  const a = co ? h : w, b = co ? rh : rw, count = co ? n : m; // tailles le long de l'axe qui traverse le miroir
  const axis = flip ? `${rep(count, b)} ${M}px ${rep(count, a)}` : `${rep(count, a)} ${M}px ${rep(count, b)}`;
  bd.style.gap = gap + 'px';
  bd.style.gridTemplateColumns = co ? `${rep(m, w)} ${K}px` : axis;
  bd.style.gridTemplateRows = co ? axis : `${K}px ${rep(n, h)}`;
  const bw = co ? m * (w + gap) + K : m * (w + rw + 2 * gap) + M, bh = co ? n * (h + rh + 2 * gap) + M : n * (h + gap) + K;
  const x0 = box.x + (box.w - bw) / 2, y0 = box.y + (box.h - bh) / 2;
  bd.style.left = x0 - (box.ox || 0) + 'px'; bd.style.top = y0 - (box.oy || 0) + 'px';
  bd.style.width = bw + 'px'; bd.style.height = bh + 'px';
  bd.style.setProperty('--fl', Math.min(32, rw * 0.76, rh * 0.7).toFixed(1) + 'px');
  // Chiffres : ceux de la ligne du miroir, puis ceux du côté du reflet.
  bd.style.setProperty('--fb', Math.min(28, M * 0.72).toFixed(1) + 'px');
  bd.style.setProperty('--fc', Math.min(28, K * 0.86, (co ? rh + gap : rw + gap) * 0.76).toFixed(1) + 'px');
  // Décor : la ligne du miroir traverse tout l'écran.
  const cut = (co ? y0 : x0) + count * ((flip ? b : a) + gap), [land, pool, bank] = sc.children;
  const first = flip ? pool : land, second = flip ? land : pool;
  const put = (e, s) => { e.style.inset = ''; Object.assign(e.style, { left: 0, right: 0, top: 0, bottom: 0, width: '', height: '' }, s); };
  if (co) { put(first, { bottom: 'auto', height: cut + 'px' }); put(second, { top: cut + M + 'px' }); put(bank, { top: cut + 'px', bottom: 'auto', height: M + 'px' }); }
  else { put(first, { right: 'auto', width: cut + 'px' }); put(second, { left: cut + M + 'px' }); put(bank, { left: cut + 'px', right: 'auto', width: M + 'px' }); }
  return { w, h, rw, rh };
}

// ---------- Aperçus ----------
const SAMPLE = {
  couche: { n: 3, m: 4, flip: 0, rows: [2, 3, 2], cols: [2, 1, 2, 2], blocked: [0b1001, 0, 0b0100], stars: [0, 0b1000, 0], numbers: [{ r: 0, c: 3, k: 2 }], sol: [], st: [[2, 1, 1, 0], [1, 0, 0, 1], [1, 0, 0, 0]] },
  debout: { n: 5, m: 3, flip: 0, rows: [2, 1, 2, 1, 2], cols: [3, 2, 3], blocked: [0, 0b100, 0, 0b001, 0], stars: [0, 0, 0b001, 0, 0], numbers: [{ r: 3, c: 0, k: 2 }], sol: [], st: [[0, 1, 1], [1, 0, 2], [1, 0, 1], [0, 1, 2], [0, 0, 1]] },
};
function mini(el, theme, lay, l) {
  l ??= SAMPLE[isCo(lay) ? 'couche' : 'debout'];
  el.innerHTML = '<span class="sc"><span class="land"></span><span class="pool"></span><span class="bank"></span></span><span class="bd"></span>';
  const [sc, bd] = el.children;
  sc.className = `sc t-${theme} ${isCo(lay) ? 'co' : 'de'}`;
  build(bd, l, lay, theme, { mini: true });
  paint(bd, l, l.st);
  const W = el.clientWidth || 170, H = el.clientHeight || 176;
  fit(bd, sc, l, lay, { x: 8, y: 7, w: W - 16, h: H - 14 }, { K: 17, M: 20, gap: 3, max: 46 });
}
// Une case seule, pour les règles et la barre d'outils.
function swatch(kind) {
  const t = T(), side = isCo(set.layout) ? 0 : 1, cls = `bd t-${set.theme} ${side ? 'de' : 'co'}`;
  const a = t.on ? use(t.on[0]) : '';
  if (kind === 'on') return `<span class="${cls}"><span class="c p on" style="--h:var(--h0)"><i>${a}</i></span></span>`;
  if (kind === 'x') return `<span class="${cls}"><span class="c p xx" style="--h:var(--h0)">${use('i-x', 'x')}</span></span>`;
  if (kind === 'no') return `<span class="${cls}"><span class="c q no" style="--h:var(--h0)">${use(t.no[side], 'no')}</span></span>`;
  if (kind === 'lamp') return `<span class="${cls}"><span class="c q lamp" style="--h:var(--h0)">${use(t.lamp)}<b>2</b></span></span>`;
  if (kind === 'star') return `<span class="${cls}"><span class="c q" style="--h:var(--h0)">${use('i-star', 'st')}</span></span>`;
  return `<span class="${cls}"><span class="k" style="height:100%"><span>${kind}</span></span></span>`;
}

// ---------- Écrans ----------
const screens = ['home', 'style', 'levels', 'game'];
function show(id) {
  for (const s of screens) $(s).hidden = s !== id;
  if (id === 'levels') drawLevels();
  if (id === 'style') drawStyle();
  if (id === 'home') homeLabel();
}
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => show(b.dataset.back)));

function applyTheme() {
  document.documentElement.className = 't-' + set.theme;
  document.querySelector('meta[name=theme-color]').content = T().bar;
  const v = `<svg class="view" aria-hidden="true"><use href="#w-${set.theme}"/></svg>`;
  $('homeWorld').className = 'world t-' + set.theme;
  $('homeWorld').innerHTML = `<div class="land"><h1 class="logo">Mirodoku</h1>${v}</div><div class="pool">${v}</div>`;
  $('toolArt').innerHTML = swatch('on');
  $('toolName').textContent = T().verb;
}
function homeLabel() {
  if (LEVELS.length) $('playBtn').textContent = Object.keys(done).length ? 'Jouer le niveau ' + LEVELS[nextLevel()].id : 'Jouer';
}

// ---------- Choisir sa version ----------
function drawStyle() {
  const card = (key, o, on, kind) => `<button class="opt" data-${kind}="${key}" aria-pressed="${on}"><span class="ck">${use('i-check')}</span><span class="mini"></span><strong>${esc(o.name)}</strong><small>${esc(o.txt)}</small></button>`;
  $('cLayouts').innerHTML = Object.entries(LAYOUTS).map(([k, o]) => card(k, o, k === set.layout, 'layout')).join('');
  $('cThemes').innerHTML = Object.entries(THEMES).map(([k, o]) => card(k, o, k === set.theme, 'theme')).join('');
  document.querySelectorAll('#style .opt').forEach(b => mini(b.querySelector('.mini'), b.dataset.theme || set.theme, b.dataset.layout || set.layout));
}
$('style').addEventListener('click', e => {
  const b = e.target.closest('.opt'); if (!b) return;
  const y = $('style').querySelector('.scroll').scrollTop;
  if (b.dataset.theme) { set.theme = b.dataset.theme; applyTheme(); }
  else { set.layout = b.dataset.layout; LEVELS = []; loadPack(); $('toolArt').innerHTML = swatch('on'); }
  keep(); linkBar(); drawStyle();
  $('style').querySelector('.scroll').scrollTop = y;
});
const link = () => `${location.origin}${location.pathname}?style=${set.theme}&vue=${set.layout}`;
function linkBar() { try { history.replaceState(null, '', link()); } catch (e) {} }
$('tryBtn').onclick = () => play();
$('sendBtn').onclick = async () => {
  const text = `Ma version préférée de Mirodoku : « ${T().name} », ${LAYOUTS[set.layout].name.toLowerCase()}.`;
  try {
    if (navigator.share) return await navigator.share({ title: 'Mirodoku', text, url: link() });
    await navigator.clipboard.writeText(text + ' ' + link());
    flash('Choix copié, tu peux le coller dans un message');
  } catch (e) { if (e.name !== 'AbortError') sheet('Mon choix', `<p>${esc(text)}</p><p style="user-select:text;-webkit-user-select:text;overflow-wrap:anywhere">${esc(link())}</p>`, [['Fermer', 'big']]); }
};
function flash(t) { const b = $('sendBtn'), old = b.innerHTML; b.textContent = t; setTimeout(() => { b.innerHTML = old; }, 2600); }

// ---------- Niveaux ----------
const WORLD_TXT = {
  Reflet: 'Le principe : un côté pour jouer, l\'autre pour le reflet.',
  Envers: 'Nouveau : on joue de l\'autre côté du miroir.',
  Lanternes: 'Nouveau : les lanternes comptent les reflets autour d\'elles.',
  Brume: 'Nouveau : des chiffres se cachent.',
  'Étoiles': 'Nouveau : les étoiles doivent être couvertes.',
};
const unlocked = i => set.all || i === 0 || !!done[LEVELS[i - 1].id];
const nextLevel = () => { const i = LEVELS.findIndex(l => !done[l.id]); return i < 0 ? LEVELS.length - 1 : i; };

async function drawLevels() {
  await loading;
  if (!LEVELS.length) { $('chapters').innerHTML = '<p>Les niveaux ne se chargent pas. Vérifie ta connexion, puis reviens ici.</p>'; return; }
  const worlds = [...new Set(LEVELS.map(l => l.world))], cur = nextLevel();
  const dots = w => LEVELS.map((l, i) => l.world !== w ? '' : unlocked(i)
    ? `<button class="dot ${i === cur ? 'cur' : ''}" data-i="${i}" aria-label="Niveau ${l.id}">${l.id}${done[l.id] ? `<i>${use('i-star').repeat(done[l.id])}</i>` : ''}</button>`
    : `<button class="dot lock" disabled aria-label="Niveau ${l.id}, verrouillé">${use('i-lock')}</button>`).join('');
  $('chapters').innerHTML = worlds.map((w, i) => {
    const ls = LEVELS.filter(l => l.world === w), got = ls.filter(l => done[l.id]).length;
    return `<details class="chap" data-w="${esc(w)}"><summary><b>${i + 1}. ${esc(w)}</b><span>${got ? `${got} sur ${ls.length}` : `${ls[0].id} à ${ls.at(-1).id}`}</span></summary><p>${esc(WORLD_TXT[w] || 'Tout se mélange, et ça se corse.')}</p><div class="dots"></div></details>`;
  }).join('');
  // Les 50 boutons d'un chapitre ne sont créés qu'à son ouverture.
  document.querySelectorAll('.chap').forEach(d => {
    d.addEventListener('toggle', () => { const b = d.querySelector('.dots'); if (d.open && !b.firstChild) b.innerHTML = dots(d.dataset.w); });
    if (d.dataset.w === LEVELS[cur].world) { d.querySelector('.dots').innerHTML = dots(d.dataset.w); d.open = true; }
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
    b.onclick = () => { $('sheet').hidden = true; fn && fn(); };
    $('sheetA').append(b);
  }
  $('sheet').hidden = false;
  if (art) { const m = document.createElement('div'); m.className = 'mini'; $('sheetArt').append(m); mini(m, set.theme, set.layout, art); }
  $('sheetA').querySelector('button')?.focus({ preventScroll: true });
}

// Les nouveautés sont présentées une seule fois, avec un vrai petit plateau.
const blank = { n: 3, m: 3, flip: 0, rows: [1, 2, 1], cols: [2, 1, 1], blocked: [0, 0, 0], stars: [0, 0, 0], numbers: [], sol: [], st: [[1, 0, 0], [0, 1, 1], [1, 0, 0]] };
const where = l => isCo(set.layout) ? (l.flip ? ['en bas', 'en haut'] : ['en haut', 'en bas']) : (l.flip ? ['à droite', 'à gauche'] : ['à gauche', 'à droite']);
const INTRO = {
  base: () => ['Comment jouer', `<p>Joue <b>${where(blank)[0]}</b>. Chaque case se reflète <b>${where(blank)[1]}</b>.</p><p>Les <b>chiffres</b> disent combien de cases ${T().many} sur chaque ligne et chaque colonne.</p>`, blank],
  no: () => ['Pas de reflet ici', `<p>Le reflet ne doit jamais tomber sur <b>${T().noName[isCo(set.layout) ? 0 : 1]}</b>.</p>`, { ...blank, blocked: [2, 0, 4], rows: [1, 2, 1] }],
  flip: () => ['Le monde à l\'envers', `<p>Cette fois, joue <b>${where({ flip: 1 })[0]}</b>. Le reflet est <b>${where({ flip: 1 })[1]}</b>.</p>`, { ...blank, flip: 1 }],
  lamp: () => ['Les lanternes', '<p>Une lanterne compte les <b>reflets qui la touchent</b>, tout autour d\'elle, même en diagonale.</p>', { ...blank, blocked: [2, 0, 0], numbers: [{ r: 0, c: 1, k: 3 }] }],
  star: () => ['Les étoiles', '<p>Un <b>reflet</b> doit couvrir chaque étoile.</p>', { ...blank, stars: [0, 4, 0] }],
  q: () => ['Des chiffres se cachent', '<p>Un <b>?</b> remplace un chiffre. Le reste de la grille suffit pour s\'en passer.</p>', { ...blank, rows: [1, null, 1], cols: [2, 1, null] }],
};
const features = l => ['no', 'flip', 'lamp', 'star', 'q'].filter(k => ({
  no: l.blocked.some((x, r) => x & ~l.numbers.filter(y => y.r === r).reduce((a, y) => a | 1 << y.c, 0)),
  flip: l.flip, lamp: l.numbers.length, star: l.stars.some(x => x), q: [...l.rows, ...l.cols].some(v => v == null),
}[k]));

// ---------- Partie ----------
let L, idx, st, hearts, tool = 'X', undo, t0, hints, over = false;

async function play() {
  if (!LEVELS.length) await loadPack();
  if (LEVELS.length) startLevel(nextLevel());
}
function startLevel(i) {
  idx = i; L = LEVELS[i]; over = false;
  st = range(L.n).map(() => new Array(L.m).fill(0));
  hearts = 3; undo = []; hints = 3; t0 = Date.now(); last = null; stroke = null;
  $('gLevel').textContent = 'Niveau ' + L.id;
  $('gWorld').textContent = L.world;
  const co = isCo(set.layout);
  $('game').className = 'screen ' + (co ? 'co' : 'de');
  $('scene').className = `sc t-${set.theme} ${co ? 'co' : 'de'}`;
  $('game').style.setProperty('--top', `var(--on${L.flip ? 'pool' : 'land'})`);
  $('game').style.setProperty('--bot', `var(--on${L.flip ? 'land' : 'pool'})`);
  build($('board'), L, set.layout, set.theme, { both: set.both });
  show('game'); drawHearts(); update(); layout();
  const queue = [];
  if (!set.seen.base) queue.push('base');
  for (const f of features(L)) if (!set.seen[f]) queue.push(f);
  (function next() {
    const k = queue.shift(); if (!k) { t0 = Date.now(); return; }
    set.seen[k] = true; keep();
    const [t, b, a] = INTRO[k]();
    sheet(t, b, [['Compris', 'big', next]], a);
  })();
}
function layout() {
  const s = $('stage'), side = 9;
  s.dataset.size = JSON.stringify(fit($('board'), $('scene'), L, set.layout,
    { x: side, y: s.offsetTop + 3, w: s.clientWidth - 2 * side, h: s.clientHeight - 6, oy: s.offsetTop },
    // Petit écran : on rogne sur les marges, pas sur les cases.
    s.clientWidth < 380 || s.clientHeight < 520 ? { K: 27, M: 32, gap: 4 } : {}));
}
addEventListener('resize', () => { if (L && !$('game').hidden) layout(); });

function coach() {
  const ons = st.flat().filter(x => x === 1).length;
  const t = idx === 0 ? (ons ? `Bravo ! Les chiffres disent combien de cases ${T().many}.` : `Touche deux fois une case pour ${T().it}.`)
    : idx === 1 ? 'Une seule touche pose une croix, pour dire : ici, rien.'
    : idx === 2 ? 'Glisse le doigt pour poser plusieurs croix d\'un coup.' : '';
  if ($('coach').textContent !== t) $('coach').textContent = t;
  const h = $('coach').offsetHeight;
  $('coach').hidden = !t;
  if (h !== $('coach').offsetHeight && !$('game').hidden && $('board').P) layout();
}
function update() {
  paint($('board'), L, st);
  $('hintN').textContent = hints;
  $('hintBtn').disabled = !hints;
  $('undoBtn').disabled = !undo.length;
  coach();
}
function drawHearts(lost) {
  $('hearts').innerHTML = range(3).map(i => `<svg class="${i < hearts ? '' : 'off'} ${i === lost ? 'lost' : ''}"><use href="#i-heart"/></svg>`).join('');
  $('hearts').setAttribute('aria-label', hearts + (hearts > 1 ? ' vies' : ' vie'));
}
const cell = (r, c) => $('board').P[r * L.m + c];
function fx(r, c, cls, ms = 450) { const e = cell(r, c); e.classList.add(cls); setTimeout(() => e.classList.remove(cls), ms); }
function twin(r, c) { const e = $('board').Q[r * L.m + c]; e.classList.add('twin'); setTimeout(() => e.classList.remove('twin'), 420); }

function color(r, c) {
  if (st[r][c] === 1 || st[r][c] === 3) return;
  if (bit(L.sol[r], c)) {
    st[r][c] = 1; buzz(15);
    if (set.auto) autoCross(r, c);
    update();
    if (won()) win();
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
let last = null, stroke = null;
const hit = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('#board>.p'); return b && [+b.dataset.r, +b.dataset.c]; };
function mark(r, c) {
  const v = st[r][c]; if (v === 1 || v === 3 || v === stroke.to) return;
  stroke.moves.push([r, c, v]); st[r][c] = stroke.to; twin(r, c); update();
}
$('board').addEventListener('pointerdown', e => {
  if (over || e.button) return;
  const h = hit(e); if (!h) return;
  e.preventDefault();
  const [r, c] = h, now = e.timeStamp;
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
addEventListener('pointermove', e => { if (stroke && !over) { const h = hit(e); if (h && stroke.moves.length) mark(...h); } });
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { stroke = null; });
// Clavier : Entrée ou Espace utilise l'outil choisi.
$('board').addEventListener('click', e => {
  const b = e.target.closest('.p'); if (!b || e.detail || over) return;
  const r = +b.dataset.r, c = +b.dataset.c;
  if (tool === 'F') return color(r, c);
  stroke = { to: st[r][c] === 2 ? 0 : 2, moves: [] }; mark(r, c); if (stroke.moves.length) undo.push(stroke.moves); stroke = null; update();
});

const setTool = t => { tool = t; $('toolX').setAttribute('aria-pressed', t === 'X'); $('toolF').setAttribute('aria-pressed', t === 'F'); };
$('toolX').onclick = () => setTool('X');
$('toolF').onclick = () => setTool('F');
$('undoBtn').onclick = () => { for (const [r, c, v] of undo.pop() || []) if (st[r][c] === 0 || st[r][c] === 2) st[r][c] = v; update(); };
$('rulesBtn').onclick = () => {
  const side = isCo(set.layout) ? 0 : 1, f = features(L), row = (cls, k, t) => `<div><span class="sam ${cls}">${swatch(k)}</span><span>${t}</span></div>`;
  sheet('Les règles', '<div class="rlist">' +
    row('dry', 'on', `Joue ${where(L)[0]}, le reflet apparaît ${where(L)[1]}.`) +
    row('wet', '3', `Nombre de cases à ${T().many} sur la ligne ou la colonne.`) +
    row('dry', 'x', 'Une croix marque une case vide. Elle ne coûte rien.') +
    (f.includes('no') ? row('wet', 'no', `Pas de reflet sur ${T().noName[side]}.`) : '') +
    (f.includes('lamp') ? row('wet', 'lamp', 'Nombre de reflets tout autour de la lanterne, même en diagonale.') : '') +
    (f.includes('star') ? row('wet', 'star', 'Un reflet doit couvrir l\'étoile.') : '') +
    (f.includes('q') ? row('wet', '?', 'Chiffre caché.') : '') + '</div>', [['Reprendre', 'big']]);
};
$('moreBtn').onclick = () => sheet('Niveau ' + L.id, `<p>${esc(L.world)}, ${esc(L.tier.toLowerCase())}</p>`, [
  ['Reprendre', 'big'],
  ['Recommencer la grille', 'soft', () => startLevel(idx)],
  ['Changer de version', 'soft', () => show('style')],
  ['Réglages', 'soft', settings],
]);

// ---------- Indice : colorie une case que l'on peut déduire ----------
$('hintBtn').onclick = () => {
  if (!hints || over) return;
  const { n, m } = L, g = range(n * m).map(i => {
    const r = Math.floor(i / m), c = i % m;
    return st[r][c] === 1 || bit(L.stars[r], c) ? 1 : st[r][c] === 3 || bit(L.blocked[r], c) || (st[r][c] === 2 && !bit(L.sol[r], c)) ? 2 : 0;
  });
  const lines = [
    ...L.rows.map((k, r) => [range(m).map(c => r * m + c), k]), ...L.cols.map((k, c) => [range(n).map(r => r * m + c), k]),
    ...L.numbers.map(({ r, c, k }) => [range(9).map(i => [r - 1 + Math.floor(i / 3), c - 1 + i % 3]).filter(([y, x]) => (y !== r || x !== c) && y >= 0 && y < n && x >= 0 && x < m).map(([y, x]) => y * m + x), k]),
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
  hints--;
  const r = Math.floor(target / m), c = target % m;
  st[r][c] = 1; if (set.auto) autoCross(r, c);
  update(); fx(r, c, 'hint', 1400); twin(r, c);
  if (won()) win();
};

// ---------- Fin de partie ----------
const PRAISE = [[0.5, 'Incroyable !'], [0.8, 'Super !'], [1.2, 'Bien joué !'], [Infinity, 'Réussi !']];
function win() {
  over = true;
  const sec = Math.max(1, Math.round((Date.now() - t0) / 1000)), bd = $('board');
  done[L.id] = Math.max(done[L.id] || 0, hearts); saveDone();
  buzz([20, 40, 20]);
  [bd.P, bd.Q].forEach(a => a.forEach((e, i) => e.style.setProperty('--d', (Math.floor(i / L.m) + i % L.m) * 45 + 'ms')));
  bd.classList.add('win');
  const word = PRAISE.find(([k]) => sec / (8 + L.difficulty * 2.5) <= k)[1], time = sec < 60 ? sec + ' secondes' : `${Math.floor(sec / 60)} min ${sec % 60} s`;
  setTimeout(() => { if (!$('game').hidden) sheet(word, `<div class="stars">${range(3).map(i => `<svg class="${i < hearts ? 'on' : ''}" style="animation-delay:${i * 140}ms"><use href="#i-star"/></svg>`).join('')}</div><p>Grille résolue en ${time}.</p>`,
    [...(idx < LEVELS.length - 1 ? [['Niveau suivant', 'big', () => startLevel(idx + 1)]] : []), ['Tous les niveaux', 'soft', () => show('levels')]]); }, 1000);
}
function lose() {
  over = true;
  setTimeout(() => sheet('Plus de vies', '<p>Tu connais déjà un peu mieux cette grille. On la retente ?</p>',
    [['Réessayer', 'big', () => startLevel(idx)], ['Tous les niveaux', 'soft', () => show('levels')]]), 700);
}

// ---------- Réglages ----------
function settings() {
  const o = (k, t) => `<label><input type="checkbox" data-o="${k}" ${set[k] ? 'checked' : ''}>${t}</label>`;
  sheet('Réglages', '<div class="setl">' + o('both', 'Montrer aussi les chiffres du côté où je joue') + o('auto', 'Croix automatiques quand une ligne est finie') +
    o('vib', 'Vibrations') + o('all', 'Débloquer tous les niveaux (pour tester)') + '</div>', [['Fermer', 'big', () => {
    if (!$('game').hidden) { build($('board'), L, set.layout, set.theme, { both: set.both }); update(); layout(); }
    if (!$('levels').hidden) drawLevels();
  }]]);
}
$('sheetB').addEventListener('change', e => { const k = e.target.dataset.o; if (k) { set[k] = e.target.checked; keep(); } });

$('playBtn').onclick = play;
$('styleBtn').onclick = () => show('style');
$('levelsBtn').onclick = () => show('levels');
$('settingsBtn').onclick = settings;

applyTheme();
loadPack();
show(query.has('choix') ? 'style' : 'home');
}
