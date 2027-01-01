// Captures du Play Store (1080 x 1920), en français et en anglais.
// Lancer un serveur sur www/ (python3 -m http.server 8767), puis : node store/captures.mjs
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(process.env.PW || import.meta.url)('playwright');
const ici = new URL('.', import.meta.url).pathname, L = JSON.parse(readFileSync(ici + '../www/levels.json'));
const font = readFileSync(ici + '../www/fonts/fredoka-latin-700-normal.woff2').toString('base64');
const VUES = [
  { n: 935, part: 0.55, fr: 'Joue d\'un côté,\nréfléchis de l\'autre', en: 'Play on one side,\nreflect on the other', bg: ['#1b5c9a', '#0f4078'], ink: '#fff' },
  { n: 30, part: 0.6, fr: 'De grandes cases,\nde gros chiffres', en: 'Large cells,\nbig numbers', bg: ['#c3e0f8', '#9fcaf0'], ink: '#143a63' },
  { n: 240, part: 0.5, fr: 'Un miroir couché\nou debout', en: 'A mirror lying down\nor standing up', bg: ['#ff8260', '#ee5a35'], ink: '#fff' },
  { list: true, fr: '1000 niveaux,\npuis une suite sans fin', en: '1000 levels,\nthen it never ends', bg: ['#1b5c9a', '#0f4078'], ink: '#fff' },
  { n: 321, part: 0.4, aids: true, fr: 'Quatre aides\nquand ça coince', en: 'Four kinds of help\nwhen you get stuck', bg: ['#c3e0f8', '#9fcaf0'], ink: '#143a63' },
  { mood: true, fr: 'Gagne des étoiles,\nchange d\'ambiance', en: 'Earn stars,\nunlock new moods', bg: ['#4c3c80', '#2f2563'], ink: '#fff' },
  { n: 610, part: 0.5, fr: 'De vrais défis\npour les acharnés', en: 'Real challenges\nfor puzzle lovers', bg: ['#ff8260', '#ee5a35'], ink: '#fff' },
];
const b = await chromium.launch();
for (const lg of ['fr', 'en']) {
  mkdirSync(`${ici}captures-${lg}`, { recursive: true });
  for (const [i, v] of VUES.entries()) {
    const c = await b.newContext({ viewport: { width: 411, height: 730 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: lg === 'fr' ? 'fr-FR' : 'en-US' }), p = await c.newPage();
    await p.addInitScript(n => {
      localStorage.setItem('mirodoku-reglages', JSON.stringify({ v: 3, theme: 'lac', ads: false, seen: { jeu: 1, no: 1, vert: 1, flip: 1, lamp: 1, star: 1, q: 1, cur: 1, kind: 1, big: 1 } }));
      localStorage.setItem('mirodoku-aides', JSON.stringify({ hint: 5, buoy: 2, wave: 1, clear: 2, open: { buoy: 1, wave: 1, clear: 1 } }));
      localStorage.setItem('mirodoku-fait', JSON.stringify(Object.fromEntries([...Array(n)].map((_, k) => [k + 1, 3 - (k * 7 % 5 === 0)]))));
    }, (v.n || 138) - 1);
    await p.goto('http://localhost:8767/'); await p.waitForTimeout(300);
    if (v.mood) { await p.evaluate(() => localStorage.setItem('mirodoku-ambiances', JSON.stringify({ own: { etang: 1, canal: 1, bois: 1 }, spent: 240 }))); await p.reload(); await p.waitForTimeout(300); await p.tap('#moodBtn'); await p.waitForTimeout(900); } else if (v.list) { await p.tap('#levelsBtn'); await p.waitForTimeout(500); } else {
      await p.tap('#playBtn'); await p.waitForTimeout(400);
      const l = L[v.n - 1], on = [], off = [];
      for (let r = 0; r < l.n; r++) for (let q = 0; q < l.m; q++) (l.sol[r] >> q & 1 ? on : off).push([r, q]);
      const tap = async ([r, q]) => { const k = await p.locator(`#board>.p[data-r="${r}"][data-c="${q}"]`).boundingBox(); await p.touchscreen.tap(k.x + k.width / 2, k.y + k.height / 2); };
      const upto = Math.ceil(l.n * v.part);
      await p.tap('#toolF'); for (const x of on.filter(x => x[0] < upto)) await tap(x);
      await p.tap('#toolX'); for (const x of off.filter(x => x[0] < upto)) await tap(x);
      await p.waitForTimeout(1200);
      if (v.aids) { await p.tap('#aidBtn'); await p.waitForTimeout(500); }
    }
    const img = (await p.screenshot()).toString('base64'); await c.close();
    const q = await b.newPage({ viewport: { width: 1080, height: 1920 } });
    await q.setContent(`<style>@font-face{font-family:F;src:url(data:font/woff2;base64,${font})}body{margin:0;width:1080px;height:1920px;overflow:hidden;background:linear-gradient(${v.bg});font-family:F;text-align:center;color:${v.ink}}
      h1{margin:0;height:372px;display:grid;place-items:center;font-size:88px;line-height:1.1;white-space:pre-line;padding-top:16px;box-sizing:border-box}
      img{display:block;margin:0 auto;width:830px;border-radius:52px;box-shadow:0 0 0 12px #14304f}</style><h1>${v[lg]}</h1><img src="data:image/png;base64,${img}">`);
    await q.waitForTimeout(150); await q.screenshot({ path: `${ici}captures-${lg}/${i + 1}.png` }); await q.close();
  }
}
await b.close();
