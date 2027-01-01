import { execSync } from 'node:child_process';
import { _android } from 'playwright';
const PKG = 'io.github.tomshmte.miroir', CAS = process.env.CAS.replace('2', '');
const sh = c => execSync('adb ' + c, { maxBuffer: 1e8, timeout: 40000 }), wait = ms => new Promise(r => setTimeout(r, ms));
const dire = t => console.log('RESULTAT', CAS, t);
try {
  sh('install -r android/app/build/outputs/apk/debug/app-debug.apk');
  sh(`shell am start -W -n ${PKG}.essai/${PKG}.MainActivity`); await wait(5000);
  const [dev] = await _android.devices(), view = await dev.webView({ pkg: PKG + '.essai' }), p = await view.page();
  await p.evaluate(cas => {
    const s = document.createElement('style');
    s.textContent = ['toutes', 'sanscanvas'].includes(cas) ? '' : `.opt[data-theme]{display:none}.opt[data-theme="${cas}"]{display:flex}`;
    document.head.append(s);
    if (cas === 'sanscanvas') Effets.eau = () => null;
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
