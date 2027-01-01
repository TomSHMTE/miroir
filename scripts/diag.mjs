import { execSync } from 'node:child_process';
import { _android } from 'playwright';
const PKG = 'io.github.tomshmte.miroir', CAS = process.env.CAS;
const sh = c => execSync('adb ' + c, { maxBuffer: 1e8, timeout: 40000 }), wait = ms => new Promise(r => setTimeout(r, ms));
const dire = t => console.log('RESULTAT', CAS, t);
try {
  sh('install -r android/app/build/outputs/apk/debug/app-debug.apk');
  sh(`shell am start -W -n ${PKG}.essai/${PKG}.MainActivity`); await wait(5000);
  const [dev] = await _android.devices(), view = await dev.webView({ pkg: PKG + '.essai' }), p = await view.page();
  const niveau = { n51: 51, n160: 160, n262: 262, bois2jeu: 262 }[CAS];
  if (niveau) {
    await p.evaluate(([n, t]) => {
      localStorage.setItem('mirodoku-reglages', JSON.stringify({ v: 3, theme: t, seen: { jeu: 1, no: 1, vert: 1, flip: 1, lamp: 1, star: 1, q: 1, cur: 1, kind: 1, big: 1 } }));
      localStorage.setItem('mirodoku-aides', JSON.stringify({ open: { buoy: 1, wave: 1, clear: 1 } })); localStorage.setItem('mirodoku-ambiances', JSON.stringify({ own: { bois: 1 }, spent: 0 }));
      localStorage.setItem('mirodoku-fait', JSON.stringify(Object.fromEntries([...Array(n - 1)].map((_, k) => [k + 1, 3]))));
    }, [niveau, CAS === 'bois2jeu' ? 'bois' : 'lac']);
    await p.reload(); await wait(3000);
    await p.evaluate(() => { document.getElementById('playBtn').click(); });
    await wait(1500); console.log(CAS, await p.evaluate(() => document.getElementById('game').className + ' ' + document.getElementById('gLevel').textContent));
    // on colorie quelques cases pour voir reflets et lanternes
    await p.evaluate(async () => { const L = (await (await fetch('levels.json')).json())[parseInt(document.getElementById('gLevel').textContent.match(/\d+/)[0]) - 1]; document.getElementById('toolF').click(); for (let r = 0; r < L.n; r++) for (let c = 0; c < L.m; c++) if (L.sol[r] >> c & 1 && r < L.n - 1) document.querySelector(`#board>.p[data-r="${r}"][data-c="${c}"]`).click(); });
  } else await p.evaluate(cas => {
    const s = document.createElement('style');
    s.textContent = '.opt[data-theme]{display:none}.opt[data-theme="bois"]{display:flex}' + ({ sansplateau: '.opt .bd{visibility:hidden}', sansrefletgrad: '.t-bois>.q>i{background:#2c8f6e!important}', sansrive: '.opt .bank{display:none}' }[cas] || '');
    document.head.append(s);
    const dessin = { uni: [1, 0], rect: [0, 1], poly: [1, 1] }[cas];
    if (cas === 'sanscanvas') Effets.eau = () => null;
    if (dessin) Effets.eau = pool => { const cv = document.createElement('canvas'); cv.className = 'eau'; pool.append(cv); cv.width = 380; cv.height = 180; const c = cv.getContext('2d'); let f = 'rgba(255,205,150,.13)'; if (dessin[1]) { f = c.createLinearGradient(40, 0, 140, 0); f.addColorStop(0, 'rgba(255,205,150,.13)'); f.addColorStop(1, 'rgba(255,205,150,.07)'); } c.fillStyle = f; if (dessin[0]) { c.beginPath(); c.moveTo(110, 0); c.lineTo(210, 0); c.lineTo(126, 180); c.lineTo(26, 180); c.fill(); } else c.fillRect(40, 0, 100, 180); return null; };
    document.getElementById('moodBtn').click();
  }, CAS);
  for (let k = 1; k <= 5; k++) {
    await wait(3000);
    const t = Date.now(); const n = sh('exec-out screencap -p').length;
    console.log(CAS, k, 'capture', n, 'octets en', Date.now() - t, 'ms', await p.evaluate(() => new Promise(ok => { let n = 0; const e = performance.now() + 1000; (function f(t) { n++; t < e ? requestAnimationFrame(f) : ok(n + ' images par seconde'); })(0); })));
  }
  dire('VIVANT');
} catch (e) { dire('MORT ' + String(e).slice(0, 160).replace(/\n/g, ' ')); }
process.exit(0);
