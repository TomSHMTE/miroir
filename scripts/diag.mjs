import { execSync } from 'node:child_process';
import { _android } from 'playwright';
const PKG = 'io.github.tomshmte.miroir', CAS = process.env.CAS.split('-')[0];
const sh = c => execSync('adb ' + c, { maxBuffer: 1e8, timeout: 40000 }), wait = ms => new Promise(r => setTimeout(r, ms));
const dire = t => console.log('RESULTAT', process.env.MOTEUR, CAS, t);
try {
  sh('install -r android/app/build/outputs/apk/debug/app-debug.apk');
  sh(`shell am start -W -n ${PKG}.essai/${PKG}.MainActivity`); await wait(5000);
  const [dev] = await _android.devices(), view = await dev.webView({ pkg: PKG + '.essai' }), p = await view.page();
  const niveau = { n51: 51, n160: 160, n262: 262, bois2jeu: 262, accueilbois: 30, accueilcanal: 30 }[CAS];
  if (niveau) {
    await p.evaluate(([n, t]) => {
      localStorage.setItem('mirodoku-reglages', JSON.stringify({ v: 3, theme: t, seen: { jeu: 1, no: 1, vert: 1, flip: 1, lamp: 1, star: 1, q: 1, cur: 1, kind: 1, big: 1 } }));
      localStorage.setItem('mirodoku-aides', JSON.stringify({ open: { buoy: 1, wave: 1, clear: 1 } })); localStorage.setItem('mirodoku-ambiances', JSON.stringify({ own: { bois: 1, canal: 1 }, spent: 0 }));
      localStorage.setItem('mirodoku-fait', JSON.stringify(Object.fromEntries([...Array(n - 1)].map((_, k) => [k + 1, 3]))));
    }, [niveau, CAS.includes('bois') ? 'bois' : CAS.includes('canal') ? 'canal' : 'lac']);
    await p.reload(); await wait(3000);
    if (!CAS.startsWith('accueil')) {
    await p.evaluate(() => { document.getElementById('playBtn').click(); });
    await wait(1500); console.log(CAS, await p.evaluate(() => document.getElementById('game').className + ' ' + document.getElementById('gLevel').textContent));
    // on colorie quelques cases pour voir reflets et lanternes
    await p.evaluate(async () => { const L = (await (await fetch('levels.json')).json())[parseInt(document.getElementById('gLevel').textContent.match(/\d+/)[0]) - 1]; document.getElementById('toolF').click(); for (let r = 0; r < L.n; r++) for (let c = 0; c < L.m; c++) if (L.sol[r] >> c & 1 && r < L.n - 1) document.querySelector(`#board>.p[data-r="${r}"][data-c="${c}"]`).click(); });
    }
  } else await p.evaluate(async cas => {
    const s = document.createElement('style'), toutes = cas.startsWith('toutes') || cas.startsWith('apercu');
    s.textContent = (toutes ? '' : '.opt[data-theme]{display:none}.opt[data-theme="bois"]{display:flex}') + ({ apercucarre: '#sheetArt .mini{border-radius:0!important}', cartecarree: '.opt{border-radius:0!important}', unecouche: '.t-bois{--land:linear-gradient(#e6b676,#d49b55)!important}' }[cas] || '');
    document.head.append(s);
    if (['unecouche', 'cartecarree'].includes(cas)) { const eau = Effets.eau; Effets.eau = (a, b) => eau(a, { ...b, still: false }); }
    document.getElementById('moodBtn').click();
    if (cas.startsWith('apercu')) { await new Promise(r => setTimeout(r, 1500)); document.querySelector(`[data-theme="${cas === 'apercucanal' ? 'canal' : 'bois'}"]`).click(); }
  }, CAS);
  for (let k = 1; k <= 5; k++) {
    await wait(3000);
    const t = Date.now(); const n = sh('exec-out screencap -p').length;
    console.log(CAS, k, 'capture', n, 'octets en', Date.now() - t, 'ms', await p.evaluate(() => new Promise(ok => { let n = 0; const e = performance.now() + 1000; (function f(t) { n++; t < e ? requestAnimationFrame(f) : ok(n + ' images par seconde'); })(0); })));
  }
  dire('VIVANT'); console.log('NAVIGATEUR', (await p.evaluate(() => navigator.userAgent)).match(/Chrome\/[\d.]+/)[0]);
  const b = sh('exec-out screencap -p').toString('base64'); for (let i = 0; i < b.length; i += 3000) console.log('IMG64 ' + b.slice(i, i + 3000));
} catch (e) { dire('MORT ' + String(e).slice(0, 160).replace(/\n/g, ' ')); }
process.exit(0);
