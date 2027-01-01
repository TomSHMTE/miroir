// Essai sur un téléphone Android simulé (lancé par .github/workflows/android.yml).
// Joue pour de vrai dans l'appli installée, réseau coupé, et prend des captures.
import { _android } from 'playwright';
import { execSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const PKG = 'io.github.tomshmte.miroir', OUT = process.env.OUT || 'sortie';
mkdirSync(OUT, { recursive: true });
const sh = c => execSync('adb ' + c, { maxBuffer: 1e8 }), wait = ms => new Promise(r => setTimeout(r, ms));
const shot = n => writeFileSync(`${OUT}/${n}.png`, sh('exec-out screencap -p'));
let bad = 0; const check = (ok, t) => { console.log(ok ? 'OK    ' : 'ECHEC ', t); if (!ok) bad++; };

sh('shell cmd connectivity airplane-mode enable'); sh('shell settings put system font_scale 1.3');
sh('install -r android/app/build/outputs/apk/debug/app-debug.apk');
const perms = sh(`shell dumpsys package ${PKG}.essai`).toString().match(/requested permissions:([\s\S]*?)install permissions/)?.[1].trim().split(/\s+/) || [];
console.log('Permissions demandées :', perms.join(', '));
check(!perms.some(p => /INTERNET|LOCATION|CONTACTS|STORAGE|AD_ID/.test(p)), 'aucune permission sensible, pas d\'internet');
const start = p => sh(`shell am start -W -n ${p}/${PKG}.MainActivity`);
console.log(start(PKG + '.essai').toString().match(/TotalTime: \d+/)?.[0]); await wait(4000);

const [dev] = await _android.devices(), view = await dev.webView({ pkg: PKG + '.essai' }), p = await view.page();
const errors = []; p.on('pageerror', e => errors.push(e.message));
console.log('Navigateur intégré :', (await p.evaluate(() => navigator.userAgent)).match(/Chrome\/[\d.]+/)?.[0]);
const info = await p.evaluate(() => ({ w: innerWidth, h: innerHeight, over: document.documentElement.scrollWidth > innerWidth, plugins: Object.keys(window.Capacitor?.Plugins || {}).join(' '), app: document.documentElement.dataset.app }));
console.log(JSON.stringify(info));
check(info.app === '1', 'version publique'); check(!info.over, 'rien ne dépasse, même en grande police'); check(/App/.test(info.plugins), 'bouton retour relié');
shot('1-accueil');
const langue = () => p.evaluate(() => [navigator.language, document.documentElement.lang, document.getElementById('levelsBtn').textContent].join(' '));
console.log('Langue :', await langue());
check(/^en\S* en Levels$/.test(await langue()), 'téléphone en anglais : jeu en anglais');
// Vrais appuis envoyés par le système. Selon la version, le jeu commence sous la barre d'état.
const [, tall] = sh('shell wm size').toString().match(/(\d+)\s*$/), dpr = await p.evaluate(() => devicePixelRatio);
const status = +(sh('shell dumpsys window').toString().match(/type=statusBars frame=\[0,0\]\[\d+,(\d+)\]/)?.[1] || 0);
const top = info.h * dpr > tall - 10 ? 0 : status;
console.log('Écran', tall, 'jeu', Math.round(info.h * dpr), 'décalage', top);
const tapAt = async (x, y) => { sh(`shell input tap ${Math.round(x * dpr)} ${Math.round(y * dpr + top)}`); await wait(140); };
const mid = async s => { // le téléphone simulé est lent : on attend que l'élément soit affiché
  for (let k = 0; ; k++) {
    const m = await p.evaluate(s => { const b = document.querySelector(s)?.getBoundingClientRect(); return b?.width ? [b.x + b.width / 2, b.y + b.height / 2] : null; }, s);
    if (m || k > 30) { if (!m) throw new Error('introuvable : ' + s); return m; }
    await wait(300);
  }
};
const tap = async s => tapAt(...await mid(s));
const vis = s => p.evaluate(s => { const e = document.querySelector(s); return !!e && !!e.offsetParent; }, s);
await tap('#settingsBtn'); await wait(500);
{ const t = await p.textContent('#sheetB'); check(t.includes('Vibration') && !/Débloquer|Unlock/.test(t), 'réglages ouverts, sans le déblocage des niveaux'); }
await tap('#sheetA .soft'); await wait(500); shot('2-confidentialite');
check(await p.evaluate(() => document.querySelector('#sheet .card').getBoundingClientRect().bottom <= innerHeight), 'fenêtre confidentialité dans l\'écran');
sh('shell input keyevent 4'); await wait(500); sh('shell input keyevent 4'); await wait(500);
check(await vis('#home') && await p.evaluate(() => document.getElementById('sheet').hidden), 'retour ferme les fenêtres');
await tap('#playBtn'); await wait(900); shot('3-explication');
await tap('#sheetA button'); await wait(700);
const levels = JSON.parse(readFileSync('www/levels.json', 'utf8'));
for (const n of [1, 2]) {
  const l = levels[n - 1];
  for (let k = 0; k < 8 && !(await p.evaluate(() => document.getElementById('sheet').hidden)); k++) { await tap('#sheetA button'); await wait(400); }
  if (!(await p.getAttribute('#toolF', 'aria-pressed') === 'true')) await tap('#toolF');
  for (let r = 0; r < l.n; r++) for (let c = 0; c < l.m; c++) if (l.sol[r] >> c & 1) await tap(`#board>.p[data-r="${r}"][data-c="${c}"]`);
  await wait(1600); check(!!(await p.textContent('#sheet')).match(/résolue|solved/), `niveau ${n} joué au doigt et gagné`);
  if (n === 1) shot('4-gagne');
  await tap('#sheetA button'); await wait(900);
}
shot('5-niveau3');
for (let k = 0; k < 8 && !(await p.evaluate(() => document.getElementById('sheet').hidden)); k++) { await tap('#sheetA button'); await wait(400); }
await tap('#aidBtn'); await wait(700); shot('5b-aides');
check(await vis('#aidList') && await p.textContent('#aidN') === '3', 'tiroir des aides, 3 astuces au départ');
sh('shell input keyevent 4'); await wait(400); check(!(await vis('#aidList')) && await vis('#game'), 'retour : ferme les aides');
await tap('#aidBtn'); await wait(600); await tap('[data-aid="hint"]'); await wait(500); check(await p.textContent('#aidN') === '2', 'astuce utilisée');
for (let k = 0; k < 4 && !(await p.evaluate(() => document.getElementById('sheet').hidden)); k++) { sh('shell input keyevent 4'); await wait(400); }
sh('shell input keyevent 4'); await wait(700); check(await vis('#levels'), 'retour : du jeu à la liste'); shot('6-niveaux');
sh('shell input keyevent 4'); await wait(500); check(await vis('#home'), 'retour : de la liste à l\'accueil');
// Boutique : une ambiance offerte s'applique, une ambiance payante montre ce qu'il manque.
const boutique = async () => { // le téléphone simulé est lent : on attend que les cartes soient là, et on dit combien de temps
  const t = Date.now();
  for (let k = 0; k < 40 && !(await vis('[data-theme="contraste"]')); k++) { if (k % 10 === 0) await tap('#moodBtn'); await wait(300); }
  console.log('Boutique ouverte en', Date.now() - t, 'ms'); await wait(900);
};
await boutique(); shot('6b-boutique');
check(/Fond/.test(info.plugins), 'fond des barres relié');
const choisir = async k => { await p.evaluate(k => document.querySelector(`[data-theme="${k}"]`).scrollIntoView({ block: 'center' }), k); await wait(300); await tap(`[data-theme="${k}"]`); await wait(700); };
check(await p.evaluate(() => [...document.querySelectorAll('.opt .mini')].every(e => e.clientWidth > 120) && document.querySelector('.meter').clientWidth > 20), 'aperçus et jauges à leur taille');
await choisir('etang'); check(await vis('.goal'), 'ambiance à débloquer : étoiles manquantes affichées');
sh('shell input keyevent 4'); await wait(500); check(!(await vis('#sheet')) && await vis('#style'), 'retour : ferme la fenêtre, pas la boutique');
await choisir('contraste'); check(await p.evaluate(() => document.documentElement.className) === 't-contraste', 'ambiance offerte appliquée');
sh('shell input keyevent 4'); await wait(700); shot('6c-contraste'); check(await vis('#home'), 'retour : de la boutique à l\'accueil');
check(await p.evaluate(() => innerHeight) === info.h, 'le jeu reste hors des barres du système');
{ // le bas de l'écran doit être de la couleur du bas du jeu (#2b2b2b dans cette ambiance)
  const png = sh('exec-out screencap'), w = png.readUInt32LE(0), h = png.readUInt32LE(4), o = png.length - w * h * 4 + ((h - 30) * w + 40) * 4;
  check(png[o] < 70 && png[o + 1] < 70 && png[o + 2] < 70, `barre du bas assortie (${[...png.subarray(o, o + 3)]})`);
}
await boutique(); await choisir('lac'); sh('shell input keyevent 4'); await wait(600);
sh('shell input keyevent 4'); await wait(1500);
check(!sh('shell dumpsys activity activities').toString().match(/ResumedActivity.*miroir/), 'retour : quitte le jeu');
check(!errors.length, 'aucune erreur ' + errors.join(' | '));

// Fermeture complète puis réouverture : la progression est gardée.
await dev.close(); sh(`shell am force-stop ${PKG}.essai`); start(PKG + '.essai'); await wait(4000);
// Nouvelle connexion à chaque relance : l'ancienne meurt avec l'appli.
const relier = async () => { const [d] = await _android.devices(); return [d, await (await d.webView({ pkg: PKG + '.essai' })).page()]; };
const [d2, p2] = await relier();
const libelle = await p2.textContent('#playBtn');
check(libelle.includes('3'), 'progression gardée après fermeture : ' + libelle);

// Langue choisie dans Android pour cette appli : le jeu suit.
await d2.close(); sh(`shell cmd locale set-app-locales ${PKG}.essai --user 0 --locales fr-FR`); sh(`shell am force-stop ${PKG}.essai`); start(PKG + '.essai'); await wait(4000);
const [d3, p3] = await relier();
const fr = await p3.evaluate(() => [navigator.language, document.documentElement.lang, document.getElementById('playBtn').textContent].join(' '));
check(/fr Jouer le niveau 3$/.test(fr), 'téléphone en français : jeu en français, progression gardée (' + fr + ')'); shot('8-francais'); await d3.close();

// La version optimisée, celle du Play Store, démarre aussi.
sh('logcat -c'); sh('install -r sortie/mirodoku-release-essai.apk'); start(PKG); await wait(5000); shot('7-version-store');
const log = sh('logcat -d -s AndroidRuntime:E').toString(); check(!/FATAL/.test(log), 'version du Play Store : pas de plantage ' + log.slice(0, 400));
check(/ResumedActivity.*miroir/.test(sh('shell dumpsys activity activities').toString()), 'version du Play Store : à l\'écran');
console.log(bad ? `${bad} échec(s)` : 'TOUT EST BON');
process.exit(bad ? 1 : 0);
