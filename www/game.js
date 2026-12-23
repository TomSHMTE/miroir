// Miroir — version 1 du jeu.
'use strict';
{
const $ = id => document.getElementById(id);
const bit = (x, c) => (x >> c) & 1;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- Sauvegarde ----------
const KEY = 'miroir-v1';
let save = { v: 2, done: {}, seen: {}, opts: { auto: false, vib: true, all: false } };
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s) {
    save = { ...save, ...s, opts: { ...save.opts, ...s.opts } };
    // Version 2 : les croix automatiques sont coupées par défaut, et les niveaux ont changé.
    if (s.v !== 2) { save.v = 2; save.opts.auto = false; save.done = {}; }
  }
} catch (e) {}
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
const buzz = ms => { if (save.opts.vib) try { navigator.vibrate?.(ms); } catch (e) {} };

// ---------- Écrans ----------
const screens = ['home', 'levels', 'game'];
function show(id) { for (const s of screens) $(s).hidden = s !== id; if (id === 'levels') drawLevels(); if (id === 'home') homeLabel(); }
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => show(b.dataset.back)));

// ---------- Niveaux ----------
let LEVELS = [];
const WORLD_TXT = {
  Reflet: 'On colorie d\'un côté, le reflet apparaît de l\'autre.',
  Envers: 'Nouveau : on joue à droite.',
  Lac: 'Nouveau : le miroir se couche, on joue en haut.',
  Lanternes: 'Nouveau : les lanternes comptent les reflets autour d\'elles.',
  Brume: 'Nouveau : des chiffres se cachent.',
  'Étoiles': 'Nouveau : les étoiles doivent être couvertes.',
};
const unlocked = i => save.opts.all || i === 0 || !!save.done[LEVELS[i - 1].id];
const nextLevel = () => { const i = LEVELS.findIndex(l => !save.done[l.id]); return i < 0 ? LEVELS.length - 1 : i; };

function drawLevels() {
  const worlds = [...new Set(LEVELS.map(l => l.world))];
  const cur = nextLevel();
  $('chapters').innerHTML = worlds.map((w, wi) => {
    const ls = LEVELS.map((l, i) => [l, i]).filter(([l]) => l.world === w);
    const got = ls.filter(([l]) => save.done[l.id]).length;
    const open = ls.some(([, i]) => i === cur);
    return `<details class="chap" ${open ? 'open' : ''}><summary><b>${wi + 1}. ${esc(w)}</b><span>niveaux ${ls[0][0].id} à ${ls.at(-1)[0].id} · ${got}/${ls.length} ★</span></summary><p>${esc(WORLD_TXT[w] || 'Tout se mélange.')}</p><div class="dots">` +
      ls.map(([l, i]) => {
        const ok = unlocked(i), st = save.done[l.id] || 0;
        return `<button class="dot ${i === cur ? 'cur' : ''} ${ok ? '' : 'lock'}" data-i="${i}" ${ok ? '' : 'disabled'} aria-label="Niveau ${l.id}${ok ? '' : ', verrouillé'}">${ok ? l.id : '🔒'}<small>${'★'.repeat(st)}</small></button>`;
      }).join('') + '</div></details>';
  }).join('');
  const el = $('chapters').querySelector('.dot.cur');
  if (el) el.scrollIntoView({ block: 'center' });
}
$('chapters').addEventListener('click', e => { const b = e.target.closest('.dot'); if (b && !b.disabled) startLevel(+b.dataset.i); });

// ---------- Fenêtres ----------
function sheet(title, body, buttons, art = '') {
  $('sheetT').textContent = title;
  $('sheetB').innerHTML = body;
  $('sheetArt').innerHTML = art;
  $('sheetA').innerHTML = '';
  for (const [label, cls, fn] of buttons) {
    const b = document.createElement('button');
    b.className = cls; b.textContent = label;
    b.onclick = () => { $('sheet').hidden = true; fn && fn(); };
    $('sheetA').append(b);
  }
  $('sheet').hidden = false;
  $('sheetA').querySelector('button')?.focus();
}

// Présentation des nouveautés, une seule fois chacune.
const INTRO = {
  base: ['Bienvenue !',
    `<div class="demo"><i style="background:var(--fill)"></i><i style="background:linear-gradient(90deg,var(--mir1),#fff,var(--mir1));width:8px"></i><i style="background:var(--ghost)"></i></div>
     <p>Colorie des cases d'un côté du miroir : leur <b>reflet</b> apparaît de l'autre côté.</p>
     <p>Les <b>chiffres</b> disent combien de cases colorier dans chaque ligne et chaque colonne.</p>
     <p>Le reflet ne doit jamais tomber sur une case <b>rayée</b>.</p>`],
  controls: ['Comment jouer',
    `<div class="demo"><i style="background:var(--tile);border:2px solid var(--edge);color:var(--x)">✕</i><i style="background:var(--fill)"></i></div>
     <p><b>Une touche</b> : une croix, pour te souvenir qu'une case reste vide.</p>
     <p><b>Deux touches rapides</b> : la case est coloriée.</p>
     <p>Tu as <b>3 vies</b>. Une case coloriée par erreur en coûte une.</p>`],
  envers: ['Nouveau : à l\'envers', `<p>Cette fois, tu joues <b>à droite</b>. Les chiffres et le reflet sont à gauche.</p>`],
  bas: ['Nouveau : sous le lac', `<p>Cette fois, tu joues <b>en bas</b> ; le reflet apparaît en haut.</p>`],
  portrait: ['Nouveau : le lac', `<p>Le miroir est couché, comme la surface d'un lac. Tu joues <b>en haut</b>, le reflet apparaît <b>en bas</b>.</p>`],
  lamp: ['Nouveau : les lanternes',
    `<div class="demo"><i style="background:var(--lamp);border:2px solid #f0d77a">2</i></div>
     <p>Une lanterne compte les <b>reflets coloriés qui la touchent</b>, sur les 8 cases autour, diagonales comprises.</p>`],
  star: ['Nouveau : les étoiles', `<div class="demo"><i style="background:#eef2ff;color:var(--star);font-size:26px">★</i></div><p>Une étoile doit être <b>couverte par un reflet</b>.</p>`],
  q: ['Nouveau : chiffres cachés', `<div class="demo"><i style="color:#b4bad6;font-size:26px">?</i></div><p>Un <b>?</b> cache un chiffre. À toi de le deviner avec le reste.</p>`],
};

// ---------- Partie ----------
let L, idx, st, hearts, tool = 'X', undo, t0, hints, lastTap = null, over = false;
const featuresOf = l => {
  const f = [];
  if (l.mode === 'envers') f.push('envers');
  if (l.mode.startsWith('portrait')) f.push('portrait');
  if (l.mode === 'portrait-envers') f.push('bas');
  if (l.numbers.length) f.push('lamp');
  if (l.stars.some(x => x)) f.push('star');
  if ([...l.rows, ...l.cols].some(v => v == null)) f.push('q');
  return f;
};

function startLevel(i) {
  idx = i; L = LEVELS[i]; over = false;
  st = Array.from({ length: L.n }, () => new Array(L.m).fill(0));
  hearts = 3; undo = []; hints = 3; t0 = Date.now();
  $('gLevel').textContent = 'Niveau ' + L.id;
  $('gWorld').textContent = L.world + ' · ' + L.tier;
  $('tip').hidden = i >= 8;
  drawRules(); draw(); drawHearts();
  show('game'); layout();
  const queue = [];
  if (!save.seen.base) queue.push('base', 'controls');
  for (const f of featuresOf(L)) if (!save.seen[f]) queue.push(f);
  (function next() {
    const k = queue.shift(); if (!k) return;
    save.seen[k] = true; persist();
    sheet(INTRO[k][0], INTRO[k][1], [['Compris !', 'big', next]]);
  })();
}

// Règles du niveau : une seule ligne d'icônes ; un appui ouvre l'explication complète.
const RULES = {
  where: () => [`<span class="mini" style="background:var(--fill)"></span>`, { portrait: 'Tu joues en haut, le reflet apparaît en bas.', 'portrait-envers': 'Tu joues en bas, le reflet apparaît en haut.', envers: 'Tu joues à droite, le reflet apparaît à gauche.', classique: 'Tu joues à gauche, le reflet apparaît à droite.' }[L.mode]],
  count: () => [`<span class="mini">3</span>`, 'Les chiffres disent combien de cases colorier dans chaque ligne et chaque colonne.'],
  blocked: () => [`<span class="mini" style="background:repeating-linear-gradient(45deg,#cfd6ef 0 4px,#eef2ff 4px 8px)"></span>`, 'Le reflet ne doit jamais tomber sur une case rayée.'],
  lamp: () => [`<span class="mini" style="background:var(--lamp)">2</span>`, 'Une lanterne compte les reflets coloriés qui la touchent, sur les 8 cases autour.'],
  star: () => [`<span class="mini" style="color:var(--star)">★</span>`, 'Une étoile doit être couverte par un reflet.'],
  q: () => [`<span class="mini" style="color:#b4bad6">?</span>`, 'Un ? cache un chiffre.'],
};
function levelRules() {
  const k = ['where', 'count'];
  if (L.blocked.some(x => x)) k.push('blocked');
  if (L.numbers.length) k.push('lamp');
  if (L.stars.some(x => x)) k.push('star');
  if ([...L.rows, ...L.cols].some(v => v == null)) k.push('q');
  return k.map(x => RULES[x]());
}
function drawRules() {
  $('rules').innerHTML = levelRules().map(([ic]) => ic).join('') + '<span class="rl">Règles</span>';
}
$('rules').onclick = () => sheet('Règles du niveau', '<div class="rlist">' + levelRules().map(([ic, t]) => `<p>${ic}<span>${esc(t)}</span></p>`).join('') + '</div>', [['Compris !', 'big']]);

// Position à l'écran (ligne, colonne de la grille CSS).
function pos(kind, r, c) {
  const n = L.n, m = L.m;
  if (L.mode === 'portrait-envers') {
    if (kind === 'P') return [n + 3 + r, 1 + c];
    if (kind === 'R') return [2 + (n - 1 - r), 1 + c];
    if (kind === 'row') return [2 + (n - 1 - r), m + 1];
    return [1, 1 + c];
  }
  if (L.mode === 'portrait') {
    if (kind === 'P') return [1 + r, 1 + c];
    if (kind === 'R') return [n + 2 + (n - 1 - r), 1 + c];
    if (kind === 'row') return [n + 2 + (n - 1 - r), m + 1];
    return [2 * n + 2, 1 + c];
  }
  if (L.mode === 'envers') {
    if (kind === 'P') return [2 + r, m + 3 + c];
    if (kind === 'R') return [2 + r, 2 + (m - 1 - c)];
    if (kind === 'row') return [2 + r, 1];
    return [1, 2 + (m - 1 - c)];
  }
  if (kind === 'P') return [2 + r, 1 + c];
  if (kind === 'R') return [2 + r, m + 2 + (m - 1 - c)];
  if (kind === 'row') return [2 + r, 2 * m + 2];
  return [1, m + 2 + (m - 1 - c)];
}
const at = (k, r, c) => { const [a, b] = pos(k, r, c); return `grid-row:${a};grid-column:${b}`; };

function layout() {
  const port = L.mode.startsWith('portrait'), n = L.n, m = L.m;
  const cols = port ? m + 1 : 2 * m + 1, rows = port ? 2 * n + 1 : n + 1;
  const b = $('board');
  const big = cols > 11 || rows > 11;
  const gap = big ? 3 : 5, pad = big ? 8 : 12;
  b.style.gap = gap + 'px'; b.style.padding = pad + 'px';
  b.style.gridTemplateColumns = port ? `repeat(${m + 1},var(--s))`
    : L.mode === 'envers' ? `var(--s) repeat(${m},var(--s)) 6px repeat(${m},var(--s))`
    : `repeat(${m},var(--s)) 6px repeat(${m},var(--s)) var(--s)`;
  b.style.gridTemplateRows = L.mode === 'portrait' ? `repeat(${n},var(--s)) 6px repeat(${n},var(--s)) var(--s)`
    : L.mode === 'portrait-envers' ? `var(--s) repeat(${n},var(--s)) 6px repeat(${n},var(--s))` : `var(--s) repeat(${n},var(--s))`;
  // Place disponible : la largeur de l'écran, et la hauteur laissée par le reste de l'écran.
  b.style.setProperty('--s', '10px');
  const g = $('game'), rest = g.scrollHeight - g.querySelector('.boardwrap').offsetHeight;
  const W = Math.min(innerWidth, 560) - 28 - 2 * pad - 6 - gap * cols;
  const H = innerHeight - rest - 8 - 2 * pad - 6 - gap * rows;
  const s = Math.max(18, Math.floor(Math.min(68, W / cols, H / rows)));
  b.style.setProperty('--s', s + 'px');
}
addEventListener('resize', () => { if (L && !$('game').hidden) layout(); });

const filled = (r, c) => st[r][c] === 1;
function around(r, c) {
  let k = 0;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const rr = r + dr, cc = c + dc;
    if ((dr || dc) && rr >= 0 && rr < L.n && cc >= 0 && cc < L.m && filled(rr, cc)) k++;
  }
  return k;
}
const clueCls = (v, k) => k == null ? 'q' : v === k ? 'ok' : v > k ? 'over' : '';

function draw(fx = {}) {
  const n = L.n, m = L.m;
  let h = '';
  for (let c = 0; c < m; c++) {
    const v = st.reduce((a, row) => a + (row[c] === 1), 0), k = L.cols[c];
    h += `<div class="k ${clueCls(v, k)}" style="${at('col', 0, c)}">${k == null ? '?' : k}</div>`;
  }
  for (let r = 0; r < n; r++) {
    const v = st[r].filter(x => x === 1).length, k = L.rows[r];
    h += `<div class="k ${clueCls(v, k)}" style="${at('row', r, 0)}">${k == null ? '?' : k}</div>`;
    for (let c = 0; c < m; c++) {
      const s = st[r][c], key = r + ',' + c;
      const cls = s === 1 ? 'f' : s === 2 ? 'x' : s === 3 ? 'bad' : '';
      h += `<button class="c P ${cls} ${fx[key] || ''}" data-r="${r}" data-c="${c}" style="${at('P', r, c)}" aria-label="Ligne ${r + 1}, colonne ${c + 1}${s === 1 ? ', coloriée' : s >= 2 ? ', croix' : ''}"></button>`;
      const lamp = L.numbers.find(x => x.r === r && x.c === c);
      let rc = 'c R' + (bit(L.blocked[r], c) ? ' b' : '') + (bit(L.stars[r], c) ? ' st' : '') + (s === 1 ? ' f' : '');
      if (lamp) { const a = around(r, c); rc += ' lamp ' + (a === lamp.k ? 'ok' : a > lamp.k ? 'over' : ''); }
      h += `<div class="${rc}" style="${at('R', r, c)}" aria-hidden="true">${lamp ? lamp.k : ''}</div>`;
    }
  }
  h += L.mode === 'portrait' ? `<div class="mir h" style="grid-row:${n + 1};grid-column:1/${m + 1}"></div>`
    : L.mode === 'portrait-envers' ? `<div class="mir h" style="grid-row:${n + 2};grid-column:1/${m + 1}"></div>`
    : `<div class="mir" style="grid-row:2/span ${n};grid-column:${L.mode === 'envers' ? m + 2 : m + 1}"></div>`;
  $('board').innerHTML = h;
  $('hintN').textContent = '(' + hints + ')';
  $('hintBtn').disabled = !hints;
  $('undoBtn').disabled = !undo.length;
}

function drawHearts(lost) {
  $('hearts').innerHTML = [0, 1, 2].map(i => `<i class="${i < hearts ? '' : 'off'} ${i === lost ? 'lost' : ''}">♥</i>`).join('');
  $('hearts').setAttribute('aria-label', hearts + ' vies');
}

// ---------- Actions ----------
function cross(r, c) {
  if (st[r][c] === 0) { undo.push([r, c, 0]); st[r][c] = 2; }
  else if (st[r][c] === 2) { undo.push([r, c, 2]); st[r][c] = 0; }
  draw();
}
function color(r, c) {
  if (st[r][c] === 1 || st[r][c] === 3) return;
  const fx = {};
  if (bit(L.sol[r], c)) {
    st[r][c] = 1; fx[r + ',' + c] = 'new'; buzz(15);
    if (save.opts.auto) autoCross(r, c);
    draw(fx);
    if (won()) return win();
  } else {
    st[r][c] = 3; hearts--; fx[r + ',' + c] = 'shake'; buzz([60, 40, 60]);
    draw(fx); drawHearts(hearts);
    if (hearts <= 0) lose();
  }
}
// Quand une ligne ou colonne a son compte, les cases restantes reçoivent une croix.
function autoCross(r, c) {
  const rowDone = L.rows[r] != null && st[r].filter(x => x === 1).length === L.rows[r];
  const colDone = L.cols[c] != null && st.reduce((a, row) => a + (row[c] === 1), 0) === L.cols[c];
  if (rowDone) for (let cc = 0; cc < L.m; cc++) if (st[r][cc] === 0) st[r][cc] = 2;
  if (colDone) for (let rr = 0; rr < L.n; rr++) if (st[rr][c] === 0) st[rr][c] = 2;
}
const won = () => st.every((row, r) => row.every((v, c) => (v === 1) === !!bit(L.sol[r], c)));

$('board').addEventListener('click', e => {
  const b = e.target.closest('.P'); if (!b || over) return;
  const r = +b.dataset.r, c = +b.dataset.c, now = Date.now();
  const dbl = lastTap && lastTap.r === r && lastTap.c === c && now - lastTap.t < 350;
  if (tool === 'F') color(r, c);
  else if (dbl) {
    // La première touche avait posé (ou retiré) une croix : on l'annule et on colorie.
    if (lastTap.crossed) { const u = undo.pop(); if (u) st[r][c] = u[2]; }
    color(r, c);
  } else {
    const before = st[r][c];
    cross(r, c);
    lastTap = { r, c, t: now, crossed: st[r][c] !== before };
    return;
  }
  lastTap = null;
});

const setTool = t => { tool = t; $('toolX').setAttribute('aria-pressed', t === 'X'); $('toolF').setAttribute('aria-pressed', t === 'F'); };
$('toolX').onclick = () => setTool('X');
$('toolF').onclick = () => setTool('F');
$('undoBtn').onclick = () => { const u = undo.pop(); if (u && st[u[0]][u[1]] !== 1 && st[u[0]][u[1]] !== 3) st[u[0]][u[1]] = u[2]; draw(); };
$('restartBtn').onclick = () => sheet('Recommencer ?', '<p>La grille sera vidée et tes 3 vies reviennent.</p>', [['Recommencer', 'big', () => startLevel(idx)], ['Continuer', 'soft']]);

// ---------- Indice ----------
// Cherche une case que l'on peut déduire avec ce qui est déjà joué.
function hint() {
  if (!hints || over) return;
  const n = L.n, m = L.m, F = 1, E = 2;
  const g = new Uint8Array(n * m);
  for (let r = 0; r < n; r++) for (let c = 0; c < m; c++) {
    if (st[r][c] === 1 || bit(L.stars[r], c)) g[r * m + c] = F;
    else if (st[r][c] === 3 || bit(L.blocked[r], c) || (st[r][c] === 2 && !bit(L.sol[r], c))) g[r * m + c] = E;
  }
  const lines = [];
  for (let r = 0; r < n; r++) if (L.rows[r] != null) lines.push([[...Array(m).keys()].map(c => r * m + c), L.rows[r]]);
  for (let c = 0; c < m; c++) if (L.cols[c] != null) lines.push([[...Array(n).keys()].map(r => r * m + c), L.cols[c]]);
  for (const { r, c, k } of L.numbers) {
    const cells = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if ((dr || dc) && rr >= 0 && rr < n && cc >= 0 && cc < m) cells.push(rr * m + cc); }
    lines.push([cells, k]);
  }
  let target = null;
  for (const [cells, k] of lines) {
    const f = cells.filter(i => g[i] === F).length, u = cells.filter(i => !g[i]);
    if (!u.length) continue;
    if (f + u.length === k) { target = u.find(i => st[Math.floor(i / m)][i % m] !== 1); if (target != null) break; }
  }
  if (target == null) {
    // Pas de déduction directe : on montre une case de la solution.
    for (let r = 0; r < n && target == null; r++) for (let c = 0; c < m; c++) if (bit(L.sol[r], c) && st[r][c] !== 1) { target = r * m + c; break; }
  }
  if (target == null) return;
  hints--;
  const r = Math.floor(target / m), c = target % m;
  st[r][c] = 1; if (save.opts.auto) autoCross(r, c);
  draw({ [r + ',' + c]: 'new hint' });
  if (won()) win();
}
$('hintBtn').onclick = hint;

// ---------- Fin de partie ----------
const PRAISE = [[0.5, 'Incroyable !'], [0.8, 'Super !'], [1.2, 'Bien joué !'], [Infinity, 'Réussi !']];
function win() {
  over = true;
  const sec = Math.max(1, Math.round((Date.now() - t0) / 1000));
  const stars = hearts;
  save.done[L.id] = Math.max(save.done[L.id] || 0, stars); persist();
  buzz([20, 40, 20]);
  const word = PRAISE.find(([k]) => sec / (8 + L.difficulty * 2.5) <= k)[1];
  const last = idx >= LEVELS.length - 1;
  setTimeout(() => sheet(word,
    `<div class="stars">${[0, 1, 2].map(i => i < stars ? '<b>★</b>' : '★').join('')}</div><p>Grille résolue en ${sec < 60 ? sec + ' s' : Math.floor(sec / 60) + ' min ' + (sec % 60) + ' s'}.</p>`,
    [...(last ? [] : [['Niveau suivant', 'big', () => startLevel(idx + 1)]]), ['Tous les niveaux', 'soft', () => show('levels')]]), 450);
}
function lose() {
  over = true;
  setTimeout(() => sheet('Plus de vies', '<p>Pas grave : chaque essai t\'en apprend un peu plus sur la grille.</p>',
    [['Réessayer', 'big', () => startLevel(idx)], ['Tous les niveaux', 'soft', () => show('levels')]]), 500);
}

// ---------- Accueil et réglages ----------
$('playBtn').onclick = () => startLevel(nextLevel());
$('levelsBtn').onclick = () => show('levels');
$('settingsBtn').onclick = () => {
  $('optAuto').checked = save.opts.auto; $('optVib').checked = save.opts.vib; $('optAll').checked = save.opts.all;
  $('settings').hidden = false; $('setClose').focus();
};
for (const [id, k] of [['optAuto', 'auto'], ['optVib', 'vib'], ['optAll', 'all']]) $(id).onchange = () => { save.opts[k] = $(id).checked; persist(); };
$('setClose').onclick = () => { $('settings').hidden = true; };

function homeLabel() { if (LEVELS.length) $('playBtn').textContent = Object.keys(save.done).length ? 'Jouer · niveau ' + LEVELS[nextLevel()].id : 'Jouer'; }
fetch('levels.json').then(r => r.json()).then(l => { LEVELS = l; homeLabel(); }).catch(() => { $('playBtn').textContent = 'Erreur de chargement'; });
}
