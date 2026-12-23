// Contrôle la suite sans fin : node scripts/check-endless.js [premier] [dernier]
// Chaque grille doit être résoluble par la logique, avec une seule solution
// (recherche exhaustive indépendante), et identique à chaque fabrication.
import { endless } from '../www/infini.js';
import { solveLogically, countSolutions } from '../www/puzzle.js';
const [a = 1001, b = 5000] = process.argv.slice(2).map(Number), bad = [], seen = new Set(), by = {};
let long = 0, twins = 0;
for (let id = a; id <= b; id++) {
  const l = endless(id), p = { ...l, co: !!l.co }, c = countSolutions(p, 2, 4e7), key = JSON.stringify([l.sol, l.blocked, l.rows, l.cols]);
  if (!solveLogically(p).solved || (c !== null && c !== 1)) bad.push(id);
  if (c === null) long++;
  if (seen.has(key)) twins++; seen.add(key);
  if (id % 97 === 0 && JSON.stringify(endless(id)) !== JSON.stringify(l)) bad.push('différente ' + id);
  const k = Math.floor((id - 1001) / 500), o = by[k] ??= { n: [], g: [] }; o[l.big ? 'g' : 'n'].push(l.steps);
}
const avg = v => (v.reduce((x, y) => x + y, 0) / v.length).toFixed(1);
console.log(`${b - a + 1} grilles, ${bad.length} en défaut ${bad.slice(0, 5)}, ${twins} doublons, ${long} trop longues à contrôler`);
for (const [k, o] of Object.entries(by)) console.log(`${1001 + k * 500} à ${1500 + k * 500} : « et si » ${avg(o.n)}, grands miroirs ${avg(o.g)}`);
