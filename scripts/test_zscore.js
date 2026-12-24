// Made-up patients only. Run: node scripts/test_zscore.js
const Z = require('../assets/zscore.js');
let bad = 0, n = 0;
const ok = (name, got, want, tol = 0) => { n++; const g = typeof want === 'number' ? Math.abs(got - want) <= tol : JSON.stringify(got) === JSON.stringify(want); if (!g) { bad++; console.log('FAIL', name, '| got', JSON.stringify(got), '| want', JSON.stringify(want)); } };
// worked example printed in the CT aorta paper: 17.44 mm at BSA 0.6 is Z 2.00
{ const [a, m, s] = Z.CT.aao.s.max; ok('paper example', (17.44 / 0.6 ** a - m) / s, 2.00, 0.005); }
// ranges shown by ParameterZ (Rady Children's) for 120 cm, 22 kg, same study, all diameters and areas
const b = Z.BSA.haycock(22, 120), R = { aao: { s: { max: [13.03, 20.72], min: [12.14, 19.95], mean: [12.64, 20.28], area: [114.12, 316.66] }, d: { max: [11.76, 18.94], min: [11.37, 17.81], mean: [11.62, 18.32], area: [96.29, 259.71] } }, stj: { s: { max: [13.44, 19.53], min: [12.59, 18.78], mean: [13.07, 19.07], area: [126.77, 282.62] }, d: { max: [12.17, 18.77], min: [11.61, 17.87], mean: [11.94, 18.27], area: [103.95, 258.45] } }, root: { s: { mean: [14.89, 21.73] }, d: { mean: [14.31, 20.49] } }, dia: { s: { max: [9.08, 14.69], min: [8.63, 14.22], mean: [8.88, 14.41], area: [56.95, 159.28] }, d: { max: [8.59, 13.68], min: [8.42, 13.02], mean: [8.55, 13.31], area: [53.60, 136.07] } }, isth: { s: { max: [10.20, 16.71], min: [9.63, 15.62], mean: [9.95, 16.13], area: [71.24, 199.58] }, d: { max: [9.64, 15.49], min: [8.71, 14.69], mean: [9.25, 15.02], area: [62.86, 170.74] } }, parch: { s: { max: [11.64, 20.35], min: [10.94, 17.97], mean: [11.56, 18.89], area: [96.39, 271.70] }, d: { max: [10.90, 18.24], min: [9.20, 17.00], mean: [10.17, 17.55], area: [70.12, 235.08] } }, darch: { s: { max: [11.15, 18.03], min: [10.43, 16.74], mean: [10.93, 17.27], area: [87.03, 227.77] }, d: { min: [9.41, 15.90], mean: [9.82, 16.36], area: [68.28, 204.46] } } };
for (const k in R) for (const p in R[k]) for (const st in R[k][p]) { const [a, m, s] = Z.CT[k][p][st], q = b ** a; ok(`${k} ${p} ${st} low`, (m - 2 * s) * q, R[k][p][st][0], 0.012); ok(`${k} ${p} ${st} high`, (m + 2 * s) * q, R[k][p][st][1], 0.012); }
// pulmonary arteries on CT: the paper's Tables 4 and 5 against ParameterZ for the same child
{ const Q = { lpa: { d: { max: [7.77, 16.21], min: [6.27, 14.29], mean: [7.25, 15.03], area: [29.65, 168.99] }, s: { max: [8.52, 17.37], min: [7.40, 15.64], mean: [8.07, 16.38], area: [42.29, 197.94] } }, mpa: { d: { max: [12.22, 21.18], min: [10.94, 18.92], mean: [11.74, 19.87], area: [95.60, 301.87] }, s: { max: [13.95, 23.58], min: [12.50, 21.75], mean: [13.42, 22.47], area: [129.11, 382.93] } }, rpa: { d: { max: [7.99, 16.43], min: [6.39, 13.96], mean: [7.36, 15.02], area: [30.86, 169.35] }, s: { max: [8.66, 17.93], min: [6.39, 15.88], mean: [7.79, 16.59], area: [34.04, 204.66] } } };
  for (const k in Q) for (const p in Q[k]) for (const st in Q[k][p]) { const [a, m, s] = Z.CTPA[k][p][st], q = b ** a; ok(`${k} ${p} ${st} low`, (m - 2 * s) * q, Q[k][p][st][0], 0.012); ok(`${k} ${p} ${st} high`, (m + 2 * s) * q, Q[k][p][st][1], 0.012); }
  const pt = { h: 120, w: 22, age: 7 }; ok('CT PA uses the CT paper', Z.diameter('rpa', pt, { mod: 'ct', phase: 's', set: 'auto' }, { d1: 11 }).ref, 'ctpa'); ok('newborn too', Z.diameter('lpa', { h: 50, w: 3.4, age: 0.02 }, { mod: 'ct', phase: 's', set: 'auto' }, { d1: 4 }).ref, 'ctpa'); ok('area', Z.area('mpa', pt, { mod: 'ct', phase: 'd' }, { area: 200 }).z, 0.02, 0.006); }
// the CT switch: longest against longest normals, shortest against shortest
{ const pt = { h: 120, w: 22, age: 7 }, go = (k, m, stat, mod) => Z.diameter(k, pt, { mod: mod || 'ct', phase: 'd', set: 'auto', stat }, m), t = Z.CTPA.mpa.d;
  [['max', 20], ['min', 18], ['mean', 19]].forEach(([s, x]) => { const q = go('mpa', { d1: 18, d2: 20 }, s); ok('mpa ' + s + ' size', q.x, x); ok('mpa ' + s + ' Z', q.z, (x / b ** t[s][0] - t[s][1]) / t[s][2], 1e-9); });
  ok('no choice means mean', go('mpa', { d1: 18, d2: 20 }).stat, 'mean'); ok('single size, longest', go('mpa', { d1: 20 }, 'max').x, 20); ok('single size, shortest', go('mpa', { d1: 20 }, 'min').x, 20);
  ok('root stays on the mean', go('root', { d1: 24, d2: 22 }, 'max').stat, 'mean'); ok('root mean size', go('root', { d1: 24, d2: 22 }, 'max').x, 23);
  ok('MRI ignores the switch', go('aao', { d1: 20, d2: 18 }, 'max', 'mri').x, 18); ok('echo ignores the switch', go('aao', { d1: 20, d2: 18 }, 'max', 'echo').x, 19);
  ok('reads longest', Z.read('CT longest MPA 20').stat, 'max'); ok('reads shortest', Z.read('CT isthmus 8 shortest').stat, 'min'); ok('both words', Z.read('MPA longest 20 shortest 18').stat, null); ok('both words, size 1', Z.read('MPA longest 20, shortest 18').m.mpa.d1, 20); ok('both words, size 2', Z.read('MPA longest 20, shortest 18').m.mpa.d2, 18); ok('neither word', Z.read('MPA 20 x 18').stat, null); }
// MRI: the study's median child (BSA 1.05) should sit near the study's median diameters
for (const [k, med] of [['root', 20.7], ['stj', 17.5], ['aao', 18.0], ['bca', 17.7], ['parch', 16.2], ['darch', 14.7], ['isth', 14.0], ['dao', 14.4], ['dia', 11.7]]) ok('Kaiser median ' + k, Z.diameter(k, { bsa: 1.05, age: 9 }, { mod: 'mri', set: 'auto' }, { d1: med }).z, 0, 0.5);
// Voges: the tabulated median has Z 0, and the limits invert
{ const a = Z.area('aao', { sex: 'm', age: 10, bsa: 1 }, { mod: 'mri' }, { area: 413.8181 }); ok('Voges median', a.z, 0, 1e-6); ok('Voges upper limit', Z.area('aao', { sex: 'm', age: 10, bsa: 1 }, { mod: 'mri' }, { area: a.hi }).z, 2, 1e-6); }
// reading
const rd = (t, want) => { const r = Z.read(t), g = {}; for (const k in want) g[k] = k in r.m ? [r.m[k].d1 ?? null, r.m[k].d2 ?? null].filter(x => x !== null) : r[k]; for (const k in g) if (typeof g[k] === 'number') g[k] = Math.round(g[k] * 100) / 100; if (want.sites) g.sites = Object.keys(r.m).length; ok(t.split('\n')[0], g, want); };
rd('7 y F, 120 cm, 22 kg, CT diastole\nroot 24 x 22, STJ 19, AAo 20, isthmus 9\nMPA 22 x 20, RPA 11, LPA 12', { age: 7, sex: 'f', h: 120, w: 22, mod: 'ct', phase: 'd', root: [24, 22], stj: [19], aao: [20], isth: [9], mpa: [22, 20], rpa: [11], lpa: [12], sites: 7 });
rd('wt 22 ht 120 age 7 female MRI root 24', { age: 7, sex: 'f', h: 120, w: 22, mod: 'mri', root: [24], sites: 1 });
rd("16 yo male MRI 5'8\" 150 lb. Aortic root 3.4 cm, ascending aorta 2.8 cm", { age: 16, sex: 'm', h: 172.72, w: 68.04, root: [34], aao: [28], sites: 2 });
rd('3-month-old girl, 60 cm, 5.5 kg echo: annulus 0.8, root 1.2, RPA 0.5', { age: 0.25, sex: 'f', h: 60, w: 5.5, mod: 'echo', ann: [8], root: [12], rpa: [5], sites: 3 });
rd('10 days old, 3400 g wt 3400 g, ht 50 cm CT isthmus 3.1 mm', { age: 0.03, h: 50, w: 3.4, isth: [3.1], sites: 1 });
rd('Ascending aorta at the level of the right pulmonary artery 20 x 19 mm; RPA 11 mm', { aao: [20, 19], rpa: [11], sites: 2 });
rd('20 mm MPA, 11 mm RPA, 12 mm LPA', { mpa: [20], rpa: [11], lpa: [12], sites: 3 });
rd('MPA 22, AAo 20, MPA:AAo ratio 1.1', { mpa: [22], aao: [20], sites: 2 });
rd('Aortic root: 24 mm\nSinotubular junction: 19 mm\nDescending aorta at the diaphragm: 10 mm\nMain pulmonary artery: 21 mm', { root: [24], stj: [19], dia: [10], mpa: [21], sites: 4 });
rd('sinuses of Valsalva max 24 min 22, proximal arch 13 mm, distal transverse arch 11 mm', { root: [24, 22], parch: [13], darch: [11], sites: 3 });
rd('Right pulmonary artery measures 11 mm and left pulmonary artery measures 12 mm. Main PA is 20 mm.', { rpa: [11], lpa: [12], mpa: [20], sites: 3 });
rd('root 24x22 (Z +2.1), isthmus 9 mm z-score -2.2', { root: [24, 22], isth: [9], sites: 2 });
rd('1.2 m, 48 lbs, 7 yr old boy. CMR. aortic root 24mm', { h: 120, w: 21.77, age: 7, sex: 'm', root: [24], sites: 1 });
rd('BSA 0.85, CTA systole, root 24*22*23', { bsa: 0.85, phase: 's', root: [23], sites: 1 });
rd('Height: 120 cm\nWeight: 22 kg\nAge: 7 years\nSex: Female\nModality: CT\nAortic isthmus: 0.9 cm', { h: 120, w: 22, age: 7, sex: 'f', mod: 'ct', isth: [9], sites: 1 });
rd('isthmus 4, distal arch 8', { isth: [4], darch: [8], sites: 2 });
console.log(n - bad, 'of', n, 'passed');
