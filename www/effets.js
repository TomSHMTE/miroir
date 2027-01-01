// Mirodoku — l'eau, la vitre et les étincelles, dessinées sur canvas.
// Rien ici ne touche aux règles : le jeu appelle Effets.eau(), .rond(), .eclat() et .feu().
'use strict';
const Effets = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)'); // réglage du téléphone : tout reste immobile
  const TAU = Math.PI * 2, { sin, cos, max, min, floor, exp, log, random } = Math;
  // Hasard répétable : même entrée, même tirage.
  const rnd = (a, b) => { const x = sin(a * 127.1 + b * 311.7) * 43758.5453; return x - floor(x); };
  const now = () => performance.now() / 1000;

  // ---------- Boucle : 30 images par seconde pour l'eau, et rien du tout quand rien ne bouge ----------
  const pools = new Set();
  let raf = 0, lastDraw = 0, lastStep = 0, sharp = 2, step = 31, cost = 0;
  function tick(ms) {
    raf = 0;
    for (const p of pools) if (!p.cv.isConnected) pools.delete(p);
    let alive = false;
    if (ms - lastDraw >= step) {
      const a = performance.now();
      for (const p of pools) if (draw(p)) alive = true;
      // Téléphone lent : dessin moins fin, puis moins d'images par seconde.
      cost += (min(performance.now() - a, 16) - cost) * 0.03;
      if (cost > 7) { cost = 0; if (sharp > 1) sharp = 1; else step = 48; }
      lastDraw = ms;
    } else alive = [...pools].some(p => p.cv.clientWidth);
    for (const p of pools) if (p.rings.length && rings(p)) alive = true;
    if (bits.length || later.length) { fly((ms - lastStep) / 1000); alive = true; }
    lastStep = ms;
    if (alive) raf = requestAnimationFrame(tick);
  }
  function wake() {
    if (calm.matches) { for (const p of pools) if (p.cv.isConnected) draw(p); else pools.delete(p); return; }
    if (!raf) { lastStep = performance.now(); raf = requestAnimationFrame(tick); }
  }

  // ---------- L'eau ----------
  // pool : l'élément à remplir. o.up : la ligne du miroir est en bas. o.glass : une vitre.
  // o.rgb : couleur de la lumière. o.tint : celle des vagues. o.view : dessin à refléter. o.still : une seule image.
  function eau(pool, o = {}) {
    pool.querySelectorAll(':scope>canvas').forEach(e => e.remove());
    for (const p of pools) if (p.pool === pool) pools.delete(p);
    pool.style.backgroundImage = '';
    if (!o.rgb) return null;
    if (o.still) return photo(pool, o);
    const cv = document.createElement('canvas'); cv.className = 'eau'; cv.setAttribute('aria-hidden', 'true');
    pool.append(cv);
    const p = { ...o, pool, cv, c: cv.getContext('2d'), rings: [], avoid: [] };
    pools.add(p);
    if (calm.matches) requestAnimationFrame(() => draw(p));
    wake();
    return p;
  }

  // Une image fixe de l'eau, posée en fond : rien à animer, rien à garder en mémoire graphique.
  function photo(pool, o) {
    const cv = document.createElement('canvas'), w = pool.clientWidth, h = pool.clientHeight; if (!w || !h) return null;
    draw({ ...o, cv, c: cv.getContext('2d'), rings: [], avoid: [] }, w, h);
    pool.style.backgroundImage = `url(${cv.toDataURL()}), ${getComputedStyle(pool).backgroundImage}`;
    pool.style.backgroundSize = '100% 100%';
    return null;
  }

  function draw(p, w = p.cv.clientWidth, h = p.cv.clientHeight) {
    const { cv, c } = p;
    if (!w || !h) return false;
    const k = min(devicePixelRatio || 1, sharp), W = Math.round(w * k), H = Math.round(h * k);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h);
    const t = now();
    if (p.glass) { glass(p, w, h, t); return true; }
    if (p.up) c.setTransform(k, 0, 0, -k, 0, H); // le miroir est en bas : on dessine tête en bas
    if (p.view) reflect(p, w, h, t, k);
    swell(p, w, h, t);
    glints(p, w, h, t);
    return true;
  }
  const light = (p, a) => `rgba(${p.rgb},${a})`, tint = (p, a) => `rgba(${p.tint || p.rgb},${a})`;

  // La houle : des crêtes qui se déforment, serrées près de la rive, larges au premier plan.
  const crest = (i, q, x, t) => {
    const amp = 2 + 6 * q, len = 120 + 170 * q;
    return amp * (0.6 * sin(x / len * TAU + t * (0.34 + 0.05 * i) + i * 2.1)
      + 0.4 * sin(x / (len * 0.57) * TAU - t * (0.52 - 0.03 * i) + i * 4.7)
      + 0.7 * sin(t * 0.55 + i * 1.9));
  };
  function band(c, w, y0, i, q, t, deep) {
    c.beginPath(); c.moveTo(0, y0 + crest(i, q, 0, t));
    for (let x = 7; x < w + 7; x += 7) c.lineTo(x, y0 + crest(i, q, x, t));
    c.lineTo(w, y0 + deep); c.lineTo(0, y0 + deep); c.closePath();
  }
  function swell(p, w, h, t) {
    const c = p.c, s = p.small ? 0.5 : 1, n = max(3, Math.round(h / (56 * s)));
    for (let i = 0; i < n; i++) {
      const q = (i + 0.75) / n, y = h * q ** 1.25, deep = (22 + 44 * q) * s;
      const g = c.createLinearGradient(0, y - 8 * q - 2, 0, y + deep);
      g.addColorStop(0, tint(p, 0.17)); g.addColorStop(1, tint(p, 0));
      c.fillStyle = g; band(c, w, y, i, q * s, t, deep); c.fill();
    }
    // Le bord de l'eau, contre la ligne du miroir
    c.fillStyle = tint(p, 0.3);
    for (const [y, i] of [[2.4, 11], [5.6, 14]]) {
      c.beginPath(); c.moveTo(0, 0);
      for (let x = 0; x < w + 6; x += 6) c.lineTo(x, max(0, s * (y + 1.7 * sin(x / 61 + t * 0.9 + i) + 1.2 * sin(x / 27 - t * 0.7 + i))));
      c.lineTo(w, 0); c.fill();
    }
  }

  // De petits éclats qui naissent et s'effacent sur place, jamais sur un chiffre.
  function glints(p, w, h, t) {
    const c = p.c, s = p.small ? 0.6 : 1, n = Math.round(w * h / (p.view ? 9500 : 12000)) + 2;
    for (let i = 0; i < n; i++) {
      const life = 3 + 3 * rnd(i, 1), a = t / life + rnd(i, 2), m = floor(a), u = a - m;
      const q = rnd(i, m + 3), len = (9 + 17 * rnd(i, m + 7)) * (0.55 + 0.6 * q) * s, x = w * rnd(i, m + 5), y = 12 + (h - 16) * q + 2 * sin(t + i);
      const yy = p.up ? h - y : y;
      if (p.avoid.some(b => x > b.x - len && x < b.x + b.w + len && yy > b.y && yy < b.y + b.h)) continue;
      const v = sin(Math.PI * u), l = len * (0.45 + 0.55 * v);
      c.fillStyle = light(p, (0.42 * v * v).toFixed(3));
      lens(c, x, y, l, 1.5 * s); if (i % 2) lens(c, x + len * 0.5, y + 5 * s, l * 0.5, 1.2 * s);
    }
  }
  function lens(c, x, y, l, e) { c.beginPath(); c.moveTo(x - l, y); c.quadraticCurveTo(x, y - e * 2, x + l, y); c.quadraticCurveTo(x, y + e * 2, x - l, y); c.fill(); }

  // Les ronds dans l'eau, là où un reflet apparaît. Ils ont leur propre calque, redessiné à chaque
  // image de l'écran (60 ou 120 par seconde) : l'eau, plus lente, peut rester à 30.
  const LIFE = 0.95, LAG = 0.2;
  function rings(p) {
    const t = now(); p.rings = p.rings.filter(r => t - r.t < LIFE + LAG);
    if (!p.rings.length) { if (p.top) p.top.style.display = 'none'; return false; }
    if (!p.top) { p.top = document.createElement('canvas'); p.top.className = 'eau'; p.top.setAttribute('aria-hidden', 'true'); p.cv.after(p.top); }
    const c = p.top.getContext('2d'), k = min(devicePixelRatio || 1, 2), w = p.cv.clientWidth, h = p.cv.clientHeight, W = Math.round(w * k), H = Math.round(h * k);
    p.top.style.display = 'block';
    if (p.top.width !== W || p.top.height !== H) { p.top.width = W; p.top.height = H; }
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h);
    for (const r of p.rings) for (const [lag, a] of [[0, 0.62], [LAG, 0.38]]) {
      const u = (t - r.t - lag) / LIFE; if (u <= 0 || u >= 1) continue;
      // Il part du bord du reflet, ralentit en douceur, et s'efface à mesure qu'il grandit.
      const e = 1 - (1 - u) ** 2, grow = 0.44 + 0.3 * e;
      c.strokeStyle = light(p, (a * min(1, u * 7) * (1 - e) ** 0.9).toFixed(3)); c.lineWidth = 2.2 - 1.5 * e;
      c.beginPath(); c.ellipse(r.x, r.y, r.w * grow, r.h * grow, 0, 0, TAU); c.stroke();
    }
    return true;
  }
  function rond(p, x, y, w, h, wait = 0) { if (p && !p.glass && !calm.matches) { p.rings.push({ x, y, w, h, t: now() + wait / 1000 }); wake(); } }

  // Le paysage reflété : découpé en lamelles qui ondulent, de plus en plus vers le premier plan
  function reflect(p, w, h, t, k) {
    const vh = p.view.height(), c = p.c, SQ = 0.82;
    if (p.imgW !== w || p.imgK !== k) {
      p.imgW = w; p.imgK = k; p.img = null;
      const im = new Image(w * k, vh * k);
      im.onload = () => {
        const o = document.createElement('canvas'); o.width = Math.round(w * k); o.height = Math.round(vh * k);
        o.getContext('2d').drawImage(im, 0, 0, o.width, o.height); p.img = o;
        if (calm.matches) draw(p);
      };
      im.src = 'data:image/svg+xml,' + encodeURIComponent(p.view.svg(w, vh));
    }
    if (!p.img) return;
    // Lamelles de 2 pixels exacts de l'écran : ni trou, ni recouvrement.
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    for (let Y = 0; Y < vh * SQ * k; Y += 2) {
      const y = Y / k, amp = 0.4 + y * 0.019, off = amp * (sin(58 * log(1 + y / 42) - t * 2.1) + 0.55 * sin(91 * log(1 + y / 50) + t * 1.5) + 0.5 * sin(y / 31 + t * 0.6));
      const sy = vh * k - (Y + 2) / SQ; if (sy < 0) break;
      c.globalAlpha = 0.58 - 0.0016 * y;
      c.drawImage(p.img, 0, sy, p.img.width, 2 / SQ, (off - 10) * k, Y, (w + 20) * k, 2);
    }
    c.restore();
  }

  // Miroir debout : une vitre. Deux rais de lumière qui respirent, et parfois un éclat qui passe.
  function glass(p, w, h, t) {
    const c = p.c, tilt = h * 0.4;
    const ray = (x, l, a) => {
      if (a <= 0.004) return;
      const g = c.createLinearGradient(x, 0, x + l, 0);
      g.addColorStop(0, light(p, a)); g.addColorStop(1, light(p, a * 0.55));
      c.fillStyle = g; c.beginPath(); c.moveTo(x + tilt, 0); c.lineTo(x + tilt + l, 0); c.lineTo(x + l - tilt * 0.2, h); c.lineTo(x - tilt * 0.2, h); c.fill();
    };
    const m = w * 0.05 * sin(t * 0.23);
    const o = w * 0.12 - tilt * 0.4;
    ray(o + m, w * 0.27, 0.12 + 0.035 * sin(t * 0.5));
    ray(o + w * 0.4 + m * 1.6, w * 0.075, 0.12 + 0.035 * sin(t * 0.5 + 1.4));
    const u = (t % 11) / 2.6; if (u < 1) ray(-w * 0.9 + (w * 2.1) * (u * u * (3 - 2 * u)), w * 0.2, 0.16 * sin(Math.PI * u));
  }

  // ---------- Les étincelles ----------
  let sky = null, bits = [], later = [];
  function open() {
    if (!sky) { sky = document.createElement('canvas'); sky.id = 'fx'; sky.setAttribute('aria-hidden', 'true'); document.getElementById('app').append(sky); }
    sky.style.display = 'block';
    const k = min(devicePixelRatio || 1, 2), W = Math.round(sky.clientWidth * k), H = Math.round(sky.clientHeight * k);
    if (sky.width !== W || sky.height !== H) { sky.width = W; sky.height = H; }
    sky.k = k;
  }
  // Une petite gerbe. x, y : dans #app. hues : couleurs. n : combien. v : vitesse. s : taille.
  // rx, ry : elle part du bord d'une forme de cette taille, et non de son centre.
  function eclat(x, y, { hues, n = 6, v = 95, s = 6, wait = 0, life = 0.55, rx = 0, ry = 0 } = {}) {
    if (calm.matches) return;
    later.push([now() + wait / 1000, () => {
      const a0 = random() * TAU;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i + 0.6 * random()) / n * TAU, f = v * (0.55 + 0.6 * random());
        bits.push({ x: x + cos(a) * rx, y: y + sin(a) * ry, vx: cos(a) * f, vy: sin(a) * f - v * 0.25, g: 150, age: 0, life: life * (0.7 + 0.5 * random()), s: s * (0.6 + 0.6 * random()), hue: hues[i % hues.length], star: i % 3 !== 2 });
      }
    }]); wake();
  }
  // Un mini feu d'artifice : une couronne de traits, puis quelques étoiles.
  function feu(x, y, { hues, r = 62, wait = 0 } = {}) {
    if (calm.matches) return;
    later.push([now() + wait / 1000, () => {
      const a0 = random() * TAU, n = 14;
      for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU, f = r * 4.2 * (i % 2 ? 1 : 0.78); bits.push({ x, y, vx: cos(a) * f, vy: sin(a) * f, g: 60, age: 0, life: 0.62 + 0.12 * random(), s: 2.6, hue: hues[i % hues.length], ray: true }); }
    }]);
    eclat(x, y, { hues, n: 7, v: r * 2.4, s: 7, wait: wait + 60, life: 0.8 });
  }
  function fly(dt) {
    dt = min(dt, 0.05); const t = now();
    later = later.filter(([at, go]) => t < at || go());
    if (bits.length || later.length) open();
    const c = sky.getContext('2d'); c.setTransform(sky.k, 0, 0, sky.k, 0, 0); c.clearRect(0, 0, sky.clientWidth, sky.clientHeight);
    bits = bits.filter(b => (b.age += dt) < b.life);
    for (const b of bits) {
      const slow = exp(-3.6 * dt); b.vx *= slow; b.vy = b.vy * slow + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      const u = b.age / b.life; c.globalAlpha = u < 0.55 ? 1 : (1 - u) / 0.45;
      if (b.ray) {
        c.strokeStyle = b.hue; c.lineWidth = b.s * (1 - 0.5 * u); c.lineCap = 'round';
        c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * 0.05, b.y - b.vy * 0.05); c.stroke();
      } else {
        const s = b.s * min(1, u * 6) * (1 - 0.6 * u); c.fillStyle = b.hue; c.beginPath();
        if (b.star) { const q = s * 0.16; c.moveTo(b.x, b.y - s); c.quadraticCurveTo(b.x + q, b.y - q, b.x + s, b.y); c.quadraticCurveTo(b.x + q, b.y + q, b.x, b.y + s); c.quadraticCurveTo(b.x - q, b.y + q, b.x - s, b.y); c.quadraticCurveTo(b.x - q, b.y - q, b.x, b.y - s); }
        else c.arc(b.x, b.y, s * 0.36, 0, TAU);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    if (!bits.length && !later.length) sky.style.display = 'none';
  }
  const stop = () => { bits = []; later = []; if (sky) sky.style.display = 'none'; };

  return { eau, rond, eclat, feu, wake, stop, calm, get info() { return { cost, sharp, step, pools: pools.size, bits: bits.length }; } };
})();
