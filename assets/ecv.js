/* ECV maths and published reference values. Browser only, nothing is sent anywhere. */
(function (root) {
  'use strict';
  // MRI rows: Kawel-Boehm N et al. SCMR reference values, 2025 update, Table 90. doi:10.1016/j.jocmr.2025.101853
  const SCMR = 'SCMR reference values, 2025 update';
  const MRI = [
    { fs: '1.5', v: 'Siemens', q: 'MOLLI 5s(3s)3s, post-contrast 4s(1s)3s(1s)2s', n: 94, m: 27.3, sd: 2.7 },
    { fs: '1.5', v: 'Siemens', q: 'MOLLI 3b(3s)3b(3s)5b', n: 43, m: 25.0, sd: 3.0 },
    { fs: '1.5', v: 'Siemens', q: 'ShMOLLI 5b(1b)1b(1b)1b', n: 94, m: 28.4, sd: 3.0 },
    { fs: '1.5', v: 'Siemens', q: 'SASHA', n: 94, m: 24.1, sd: 2.9 },
    { fs: '1.5', v: 'Philips', q: 'MOLLI 3b(3s)3b(3s)5b', n: 50, m: 27.7, sd: 5.9 },
    { fs: '3', v: 'Siemens', q: 'MOLLI 5s(3s)3s, post-contrast 4s(1s)3s(1s)2s', n: 69, m: 27.3, sd: 2.4 },
    { fs: '3', v: 'Siemens', q: 'MOLLI 5b(3b)3b, post-contrast 4b(1b)3b(1b)2b', n: 129, med: 28, q1: 26, q3: 29 },
    { fs: '3', v: 'Siemens', q: 'ShMOLLI 5b(1b)1b(1b)1b', n: 57, m: 24.6, sd: 2.5 },
    { fs: '3', v: 'Siemens', q: 'SASHA', n: 57, m: 19.8, sd: 1.8 }
  ];
  MRI.forEach(r => { r.src = SCMR; });
  // Gottbrecht M et al. Radiology 2019. doi:10.1148/radiol.2018180226 (pooled means, CI of the mean, not a normal range)
  const POOL = { '1.5': { mean: 25.9, ci: [25.5, 26.3] }, '3': { mean: 25.9, ci: [25.4, 26.5] } };
  // Muthalaly RG et al. JCCT 2024. doi:10.1016/j.jcct.2024.06.002
  const CT = { mean: 27.6, ci: [25.7, 29.4], n: 248 };

  const hct = x => x > 1 ? x / 100 : x; // accepts 42 or 0.42
  function mri(o) { const lambda = (1 / o.myoPost - 1 / o.myoPre) / (1 / o.bloodPost - 1 / o.bloodPre); return { lambda, ecv: 100 * (1 - hct(o.hct)) * lambda }; }
  function ct(o) { const lambda = (o.myoPost - o.myoPre) / (o.bloodPost - o.bloodPre); return { lambda, ecv: 100 * (1 - hct(o.hct)) * lambda }; }
  function iodine(o) { const lambda = o.myo / o.blood; return { lambda, ecv: 100 * (1 - hct(o.hct)) * lambda }; }
  const api = { MRI, POOL, CT, mri, ct, iodine, hct };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ECV = api;
})(typeof window !== 'undefined' ? window : globalThis);
