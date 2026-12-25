/* Pediatric great vessel Z-scores: reads a short free-text note, then applies published equations.
   Runs in the browser only. Nothing is sent anywhere. Lengths in mm, areas in mm2. */
(function (root) {
  'use strict';
  const BSA = { haycock: (w, h) => 0.024265 * Math.pow(w, 0.5378) * Math.pow(h, 0.3964), mosteller: (w, h) => Math.sqrt(w * h / 3600) };

  // sites in anatomical order
  const SITES = [
    ['ann', 'Aortic annulus', 'a'], ['rs', 'Right sinus of Valsalva', 'a'], ['ls', 'Left sinus of Valsalva', 'a'], ['ns', 'Non-coronary sinus of Valsalva', 'a'], ['root', 'Aortic root', 'a'], ['stj', 'Sinotubular junction', 'a'], ['aao', 'Ascending aorta', 'a'], ['bca', 'Distal ascending aorta', 'a'],
    ['parch', 'Proximal transverse arch', 'a'], ['darch', 'Distal transverse arch', 'a'], ['isth', 'Aortic isthmus', 'a'], ['dao', 'Descending thoracic aorta', 'a'], ['dia', 'Aorta at the diaphragm', 'a'],
    ['pva', 'Pulmonary annulus', 'p'], ['mpa', 'Main pulmonary artery', 'p'], ['rpa', 'Right pulmonary artery', 'p'], ['lpa', 'Left pulmonary artery', 'p']
  ].map(([k, name, g]) => ({ k, name, g }));

  // ---------- references ----------
  const REFS = {
    ctao: { short: 'Donthula 2024', name: 'ECG-gated CT, aorta', cite: 'Donthula R, et al. Eur J Pediatr 2024;183:5425-5439', doi: '10.1007/s00431-024-05818-7', bsa: 'haycock', bsaR: [0.16, 2.8], age: [0, 18] },
    ctpa: { short: 'Donthula 2024 (PA)', name: 'ECG-gated CT, pulmonary arteries', cite: 'Donthula R, et al. Eur J Pediatr 2024;183:1183-1193', doi: '10.1007/s00431-023-05363-9', bsa: 'haycock', bsaR: [0.16, 2.8], age: [0, 18] },
    kaiser: { short: 'Kaiser 2008', name: 'MR angiography, aorta', cite: 'Kaiser T, et al. J Cardiovasc Magn Reson 2008;10:56', doi: '10.1186/1532-429X-10-56', bsa: 'mosteller', bsaR: [0.52, 1.9], age: [2, 20] },
    knobel: { short: 'Knobel 2011', name: 'MR angiography, pulmonary arteries', cite: 'Knobel Z, et al. Int J Cardiovasc Imaging 2011;27:385-396', doi: '10.1007/s10554-010-9672-6', bsa: 'mosteller', bsaR: [0.48, 2.07], age: [2, 20] },
    voges: { short: 'Voges 2012', name: 'cine MRI, aortic area', cite: 'Voges I, et al. J Cardiovasc Magn Reson 2012;14:77', doi: '10.1186/1532-429X-14-77', age: [2, 29] },
    phn: { short: 'PHN 2017', name: 'echocardiography', cite: 'Lopez L, et al. Circ Cardiovasc Imaging 2017;10:e006979', doi: '10.1161/CIRCIMAGING.117.006979', bsa: 'haycock', bsaR: null, age: [0, 18] }
  };
  // Donthula aorta: [exponent, mean, SD] of value / BSA^exponent. s = systole, d = diastole
  const CT = {
    aao: { s: { max: [.49, 18.236, 2.079], min: [.51, 17.398, 2.118], mean: [.5, 17.817, 2.069], area: [1, 252.409, 59.336] }, d: { max: [.51, 16.646, 1.945], min: [.51, 15.82, 1.747], mean: [.51, 16.233, 1.816], area: [1.02, 209.257, 48.028] } },
    stj: { s: { max: [.5, 17.842, 1.649], min: [.49, 16.952, 1.674], mean: [.5, 17.398, 1.625], area: [.99, 239.495, 45.584] }, d: { max: [.51, 16.773, 1.79], min: [.51, 15.979, 1.696], mean: [.51, 16.376, 1.715], area: [1.01, 212.678, 45.333] } },
    // sinuses of Valsalva: each cusp to the opposite commissure (A right, B left, C non-coronary in the paper), and the mean of the three
    rs: { s: { cusp: [.49, 19.021, 1.929] }, d: { cusp: [.51, 17.759, 1.746] } },
    ls: { s: { cusp: [.47, 20.029, 1.85] }, d: { cusp: [.5, 19.323, 1.857] } },
    ns: { s: { cusp: [.47, 20.221, 2.151] }, d: { cusp: [.51, 19.416, 1.785] } },
    root: { s: { mean: [.48, 19.757, 1.847] }, d: { mean: [.5, 18.833, 1.673] } },
    dia: { s: { max: [.42, 12.704, 1.501], min: [.43, 12.234, 1.497], mean: [.43, 12.469, 1.48], area: [.85, 123.719, 29.275] }, d: { max: [.42, 11.902, 1.358], min: [.42, 11.463, 1.229], mean: [.42, 11.682, 1.271], area: [.84, 108.346, 23.556] } },
    isth: { s: { max: [.56, 14.706, 1.777], min: [.56, 13.795, 1.637], mean: [.56, 14.251, 1.688], area: [1.11, 161.471, 38.26] }, d: { max: [.55, 13.71, 1.595], min: [.57, 12.809, 1.636], mean: [.56, 13.26, 1.576], area: [1.13, 139.727, 32.264] } },
    parch: { s: { max: [.47, 17.233, 2.348], min: [.49, 15.625, 1.898], mean: [.48, 16.43, 1.977], area: [.95, 213.975, 50.953] }, d: { max: [.44, 15.624, 1.967], min: [.48, 14.14, 2.105], mean: [.45, 14.885, 1.982], area: [.91, 176.293, 47.642] } },
    darch: { s: { max: [.54, 15.891, 1.874], min: [.53, 14.777, 1.716], mean: [.53, 15.334, 1.725], area: [1.07, 186.513, 41.694] }, d: { max: [.52, 14.687, 1.871], min: [.52, 13.744, 1.761], mean: [.52, 14.216, 1.775], area: [1.04, 160.828, 40.149] } }
  };
  // Donthula pulmonary arteries, Tables 4 (systole) and 5 (diastole)
  const CTPA = {
    mpa: { s: { max: [.49, 20.282, 2.604], min: [.49, 18.511, 2.5], mean: [.49, 19.397, 2.444], area: [.98, 299.07, 74.127] }, d: { max: [.52, 18.137, 2.433], min: [.51, 16.188, 2.164], mean: [.52, 17.163, 2.208], area: [1.03, 234, 60.72] } },
    rpa: { s: { max: [.62, 14.667, 2.556], min: [.62, 12.283, 2.617], mean: [.62, 13.451, 2.428], area: [1.25, 145.52, 52.008] }, d: { max: [.55, 13.323, 2.304], min: [.55, 11.101, 2.065], mean: [.55, 12.21, 2.089], area: [1.1, 119.187, 41.223] } },
    lpa: { s: { max: [.65, 14.352, 2.454], min: [.66, 12.791, 2.288], mean: [.66, 13.571, 2.308], area: [1.32, 148.084, 47.974] }, d: { max: [.57, 13.125, 2.312], min: [.6, 11.302, 2.205], mean: [.58, 12.212, 2.132], area: [1.17, 119.574, 41.938] } }
  };
  // PHN: [mean, SD] in cm of value / BSA^0.5
  const PHN = { ann: [1.48, .14], root: [2.06, .18], stj: [1.69, .16], aao: [1.79, .18], parch: [1.53, .23], darch: [1.36, .19], isth: [1.25, .18], pva: [1.91, .24], mpa: [1.82, .24], rpa: [1.07, .18], lpa: [1.10, .18] };
  // MR angiography: a + b * BSA^0.5, SD of residuals, mm
  const KAISER = { root: [.57, 19.37, 2.38], stj: [-.03, 16.91, 1.92], aao: [-1.33, 18.6, 1.99], bca: [-3.38, 20.07, 1.69], parch: [-3.52, 18.66, 1.63], darch: [-2.63, 16.5, 1.31], isth: [-3.37, 16.52, 1.46], dao: [-1.12, 14.42, 1.64], dia: [1.27, 9.89, 1.34] };
  const KNOBEL = { mpa: { axial: [4.85, 13.43, 2.72], oblique: [1.04, 17.07, 2.01] }, rpa: { axial: [2.63, 9.19, 1.65], oblique: [-.69, 14.3, 1.76] }, lpa: { axial: [1.7, 11.27, 1.37], oblique: [-2.13, 16.82, 1.88] } };
  // Voges LMS for area by age (boys, girls), whole years 0 to 29. L and the ends of S are constant or near linear, M is tabulated.
  const VOGES = {"m":[{"L":0.3091,"M":[91.536,120.696,149.856,179.016,208.1812,238.3791,272.8715,311.2493,346.8686,380.023,413.8181,446.722,476.5703,501.7973,524.0769,546.3695,569.8955,594.7536,620.9611,647.1204,670.2706,690.0681,706.8583,720.9831,732.2902,740.4053,747.1815,754.8518,763.4054,772.196,780.9891],"S":[0.1207,0.1274,0.1341,0.1408,0.1475,0.1542,0.1604,0.166,0.1707,0.1748,0.1782,0.1812,0.1841,0.187,0.1902,0.1937,0.1972,0.2003,0.2025,0.2034,0.203,0.2014,0.199,0.196,0.1926,0.1889,0.1849,0.1805,0.1758,0.1711,0.1663]},{"L":0.8668,"M":[80.1737,101.7001,123.2265,144.7529,166.2791,187.7555,208.8732,229.2411,248.8676,268.0557,287.2956,306.7317,326.2205,345.4511,364.2701,382.761,400.9805,418.9724,436.7805,454.4484,472.0177,489.5219,506.9924,524.4603,541.9124,559.3076,576.747,594.3196,611.9863,629.6783,647.3706],"S":[0.1898,0.1897,0.1895,0.1894,0.1893,0.1891,0.189,0.1888,0.1887,0.1886,0.1884,0.1883,0.1881,0.188,0.1879,0.1877,0.1876,0.1875,0.1873,0.1872,0.1871,0.1869,0.1868,0.1866,0.1865,0.1864,0.1862,0.1861,0.186,0.1858,0.1857]},{"L":0.1267,"M":[53.005,68.7198,84.4347,100.1495,115.8653,131.7743,148.279,164.9648,180.7624,195.7825,210.6578,225.5414,240.3324,254.6975,268.8289,282.9653,296.9424,310.5833,323.7094,336.0814,347.4348,357.7775,367.186,375.7366,383.4824,390.6086,397.7409,405.3735,413.3799,421.4867,429.5945],"S":[0.1987,0.1974,0.196,0.1946,0.1932,0.1918,0.1904,0.1891,0.1877,0.1863,0.1849,0.1835,0.1822,0.1808,0.1794,0.178,0.1766,0.1752,0.1739,0.1725,0.1711,0.1697,0.1683,0.167,0.1656,0.1642,0.1628,0.1614,0.1601,0.1587,0.1573]},{"L":1.5823,"M":[44.608,57.0317,69.4554,81.8791,94.3035,106.8833,119.9057,133.0488,145.5984,157.5124,169.3366,181.3951,193.8192,206.4812,219.2939,232.0152,244.3629,256.2294,267.5155,278.0681,287.6962,296.3958,304.2102,311.1823,317.3075,322.5658,327.1568,331.4,335.4719,339.4979,343.5234],"S":[0.11,0.1115,0.1129,0.1143,0.1158,0.1172,0.1186,0.1201,0.1215,0.1229,0.1244,0.1258,0.1272,0.1287,0.1301,0.1316,0.133,0.1344,0.1359,0.1373,0.1387,0.1402,0.1416,0.143,0.1445,0.1459,0.1473,0.1488,0.1502,0.1516,0.1531]}],"f":[{"L":-0.7876,"M":[121.1903,145.9923,170.7944,195.5999,220.4539,245.4281,270.5738,295.9027,321.329,346.5367,371.3379,395.6874,419.5583,442.8024,465.1326,486.2071,505.7398,523.5836,539.7165,554.1764,567.1207,578.7817,589.477,599.53,609.3164,619.1593,629.1747,639.3019,649.486,659.6776,669.8691],"S":[0.2152,0.214,0.2127,0.2114,0.2102,0.2089,0.2076,0.2064,0.2051,0.2038,0.2026,0.2013,0.2,0.1988,0.1975,0.1962,0.195,0.1937,0.1924,0.1912,0.1899,0.1886,0.1873,0.1861,0.1848,0.1835,0.1822,0.181,0.1797,0.1784,0.1772]},{"L":-2.175,"M":[73.6299,92.7307,111.8315,130.9296,149.9904,168.9588,187.8089,206.5696,225.2367,243.7024,261.8643,279.6207,296.8402,313.4236,329.2852,344.3674,358.6387,372.0983,384.7434,396.5833,407.6567,418.0442,427.8971,437.3887,446.7229,456.057,465.436,474.8382,484.253,493.6694,503.0858],"S":[0.2114,0.2089,0.2064,0.2039,0.2013,0.1988,0.1963,0.1938,0.1913,0.1887,0.1862,0.1837,0.1812,0.1787,0.1761,0.1736,0.1711,0.1686,0.1661,0.1635,0.161,0.1585,0.156,0.1534,0.1509,0.1484,0.1459,0.1433,0.1408,0.1383,0.1358]},{"L":0.1033,"M":[60.0696,72.6142,85.1587,97.7032,110.2465,122.787,135.3263,147.8724,160.3915,172.7395,184.8049,196.5286,207.8452,218.7232,229.1136,238.963,248.2461,256.9723,265.1479,272.7929,279.9469,286.673,293.063,299.2101,305.2232,311.2003,317.2057,323.2314,329.265,335.2995,341.3341],"S":[0.1621,0.1617,0.1613,0.1609,0.1605,0.1601,0.1597,0.1593,0.1588,0.1584,0.158,0.1576,0.1572,0.1568,0.1564,0.156,0.1556,0.1552,0.1547,0.1543,0.1539,0.1535,0.1531,0.1527,0.1523,0.1518,0.1514,0.151,0.1506,0.1502,0.1498]},{"L":0.9371,"M":[41.0795,52.493,63.9065,75.3185,86.71,98.051,109.3784,120.8531,132.5201,144.0843,155.3776,166.4608,177.3057,187.8984,198.1163,207.7776,216.7982,225.171,232.7857,239.583,245.6109,251.0496,256.1671,261.1406,266.1367,271.2515,276.564,281.9813,287.4341,292.8916,298.3491],"S":[0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398,0.1398]}]};

  function fromIndexed([ae, mu, sd], x, bsa) { const k = Math.pow(bsa, ae); return { z: (x / k - mu) / sd, lo: (mu - 2 * sd) * k, hi: (mu + 2 * sd) * k, mid: mu * k }; }
  function fromLine([a, b, sd], x, bsa) { const m = a + b * Math.sqrt(bsa); return { z: (x - m) / sd, lo: m - 2 * sd, hi: m + 2 * sd, mid: m }; }
  function fromLMS(L, M, S, x) { const at = z => M * Math.pow(1 + L * S * z, 1 / L); return { z: (Math.pow(x / M, L) - 1) / (L * S), lo: at(-2), hi: at(2), mid: M }; }

  /* p: {age, sex, h, w, bsa}; o: {mod:'ct'|'mri'|'echo', phase:'s'|'d', stat:'mean'|'max'|'min' (CT normals only), view:'axial'|'oblique', set:'auto'|'ct'|'mri'|'phn'}; m: {d1, d2, area} */
  // the set of normals in use: matched to the scan unless the reader picks another
  const normals = o => !o.set || o.set === 'auto' ? o.mod : o.set === 'phn' ? 'echo' : o.set;
  function bsaFor(p, f) { return p.bsa || (p.h && p.w ? BSA[f || 'haycock'](p.w, p.h) : null); }
  function ageOK(p, r) { return p.age === null || p.age === undefined || p.age < r.age[1] + 1 && p.age >= r.age[0]; }
  function phnZ(k, p, x) { const b = bsaFor(p), r = PHN[k]; if (!r || !b || !ageOK(p, REFS.phn)) return null; return Object.assign(fromIndexed([.5, r[0] * 10, r[1] * 10], x, b), { ref: 'phn', stat: 'diameter', x }); }
  function diameter(k, p, o, m) {
    const a = m.d1, b = m.d2, mean = b ? (a + b) / 2 : a, min = b ? Math.min(a, b) : a, out = { k };
    if (normals(o) === 'ct') {
      const t = CT[k] || CTPA[k], id = CT[k] ? 'ctao' : 'ctpa';
      if (t && bsaFor(p) && ageOK(p, REFS[id])) { // like is compared with like. The root has the mean only, each sinus its own diameter.
        const tab = t[o.phase || 's'], want = tab[o.stat] ? o.stat : tab.cusp ? 'cusp' : 'mean', x = want === 'max' ? Math.max(a, b || 0) : want === 'min' ? min : mean;
        return Object.assign(out, fromIndexed(tab[want], x, bsaFor(p)), { ref: id, stat: want, x });
      }
    }
    if (normals(o) === 'mri') {
      const bm = bsaFor(p, 'mosteller');
      if (KAISER[k] && bm && ageOK(p, REFS.kaiser)) return Object.assign(out, fromLine(KAISER[k], min, bm), { ref: 'kaiser', stat: b ? 'shorter of 2' : 'shortest', x: min });
      if (KNOBEL[k] && bm && ageOK(p, REFS.knobel)) return Object.assign(out, fromLine(KNOBEL[k][o.view || 'axial'], mean, bm), { ref: 'knobel', stat: (o.view === 'oblique' ? 'oblique' : 'axial') + (b ? ', mean of 2' : ''), x: mean });
    }
    const e = phnZ(k, p, mean);
    return e ? Object.assign(out, e, { stat: b ? 'mean of 2' : 'diameter', fallback: normals(o) !== 'echo' }) : Object.assign(out, { x: mean, z: null });
  }
  function area(k, p, o, m) {
    if (!m.area) return null; const out = { k, area: true, x: m.area };
    if (normals(o) === 'ct') { const t = CT[k] || CTPA[k], r = t && t[o.phase || 's'].area, id = CT[k] ? 'ctao' : 'ctpa', b = bsaFor(p); if (r && b && ageOK(p, REFS[id])) return Object.assign(out, fromIndexed(r, m.area, b), { ref: id, stat: 'area' }); }
    if (normals(o) === 'mri' && VOGES && p.sex && p.age !== null && ageOK(p, REFS.voges)) { const v = VOGES[p.sex][{ aao: 0, parch: 1, isth: 2, dia: 3 }[k]]; if (v) { const a = Math.min(p.age, 29.999), i = Math.floor(a), f = a - i, at = q => q[i] + f * ((q[i + 1] ?? q[i]) - q[i]); return Object.assign(out, fromLMS(v.L, at(v.M), at(v.S), m.area), { ref: 'voges', stat: 'area, for age' }); } }
    return Object.assign(out, { z: null });
  }

  /* Every Z-score for one patient. sel: {max, min, mean} says which CT diameters to score.
     M[site]: {d1 longest or only diameter, d2 perpendicular, avg typed mean, area}. Returns one row per site with its parts. */
  const SINUS = ['rs', 'ls', 'ns'];
  function scores(p, o, sel, M) {
    const ct = normals(o) === 'ct', rows = [];
    SITES.forEach(s => {
      const k = s.k, m0 = M[k] || {}; let m = m0, derived = false;
      if (k === 'root' && ct && !m.d1 && !m.d2 && !m.avg && SINUS.every(q => M[q] && M[q].d1)) { derived = true; m = Object.assign({}, m0, { avg: SINUS.reduce((a, q) => a + M[q].d1, 0) / 3 }); }
      const two = m.d1 && m.d2, L = two ? Math.max(m.d1, m.d2) : m.d1 || null, S = two ? Math.min(m.d1, m.d2) : m.d2 || null, avg = m.avg || (two ? (L + S) / 2 : null);
      if (!L && !S && !avg && !m.area) return;
      const parts = [], add = (w, x, stat, dd) => parts.push(Object.assign({ w }, diameter(k, p, Object.assign({}, o, { stat }), dd || { d1: x })));
      if (L || S || avg) {
        if (SINUS.includes(k)) add('one', L || S || avg);
        else if (ct && CT[k] && k === 'root') add(two || m.avg ? 'mean' : 'one', avg || L || S, 'mean');
        else if (ct && (CT[k] || CTPA[k])) {
          if (L && sel.max) add('max', L, 'max');
          if (S && sel.min) add('min', S, 'min');
          if (avg && (sel.mean || m.avg)) add('mean', avg, 'mean');
          if (!parts.length) L ? add('max', L, 'max') : S ? add('min', S, 'min') : add('mean', avg, 'mean');
        } else add('one', null, null, L || S ? { d1: L || S, d2: L && S ? S : null } : { d1: avg });
      }
      if (m.area) parts.push(Object.assign({ w: 'area' }, area(k, p, o, m)));
      const x = avg || L || S;
      rows.push({ k, site: s, L, S, avg, derived, typedMean: !!m0.avg, parts, phn: x && normals(o) !== 'echo' ? phnZ(k, p, x) : null });
    });
    return rows;
  }

  // ---------- reader ----------
  const cusp = (full, ab) => new RegExp('(?:' + full + ')[- ](?:coronary[- ])?(?:cusp|sinus)(?: of valsalva)?|\\b' + ab + '\\b');
  const NAMES = [
    ['ns', new RegExp(cusp('non[- ]?coronary|\\bnon|\\bnc|\\bn', 'ncc').source + '|\\bnon[- ]?coronary')], ['rs', cusp('right|\\brt|\\br', 'rcc')], ['ls', cusp('left|\\blt|\\bl', 'lcc')],
    ['bca', /(?:distal|high|upper) asc(?:ending)?(?: ao(?:rta)?)?|proximal to (?:the )?(?:innominate|brachiocephalic)(?: artery)?|asc(?:ending)? ao(?:rta)? at (?:the )?(?:innominate|brachiocephalic)/],
    // structures that look like a site here but are not one: named, then left out
    ['no', /\b(?:mitral|tricuspid|mv|tv|truncal|common av)(?: valve)? annulus|\b(?<!non[- ]?)coronary sinus(?! of)|\b(?:distal|hilar|lobar|interlobar) (?:(?:right|left) (?:branch )?(?:pulmonary artery|pulm(?:onary)? art(?:ery)?|pa)|rpa|lpa)\b|\b(?:(?:right|left) )?(?:upper|middle|lower|interlobar|descending)(?: lobe| lobar)? (?:pulmonary artery|pulm(?:onary)? art(?:ery)?|pa)\b/],
    ['pva', /(?:pulmonary|pulmonic|pulm\.?|pv|pa)(?: valve)? annulus|annulus of (?:the )?pulmon(?:ary|ic)(?: valve)?|\bpva\b/],
    ['ann', /(?:aortic (?:valve )?|av |ao )?annulus/],
    ['stj', /sino-?\s?tubular(?: junction| ridge)?|\bst ?j\b|st junction/],
    ['root', /(?:aortic |ao )?(?:root|sinus(?:es)?(?: of valsalva)?)|\bsov\b|\bsinuses\b|valsalva/],
    ['dia', /(?:(?:desc(?:ending)?|thoraco-?abdominal|abdominal|distal)(?: thoracic)?(?: ao(?:rta)?)?|\bd ?ao\b|ao(?:rta)?)\s*(?:\(?(?:at|@|just above|above|near)?\s*(?:the )?(?:level of )?(?:the )?(?:diaphragm(?:atic)?(?: hiatus)?|hiatus)\)?)|(?:supra-?\s?)?diaphragm(?:atic)?(?: desc(?:ending)?)?(?: thoracic)?(?: ao(?:rta)?)?/],
    ['aao', /(?:mid[- ]?)?asc(?:ending)?(?: thoracic)?(?: ao(?:rta)?)?|\baa ?o\b|\basc ?ao\b/],
    ['parch', /(?:prox(?:imal)?|first|1st)(?: transverse)?(?: aortic)? arch|\bpta\b|\bt1\b|arch prox(?:imal)?/],
    ['darch', /(?:dist(?:al)?|second|2nd)(?: transverse)?(?: aortic)? arch|\bdta\b|\bt2\b|arch dist(?:al)?/],
    ['arch', /(?:mid[- ]?)?(?:transverse )?(?:aortic )?arch\b/],
    ['isth', /(?:aortic )?isthm(?:us|ic)(?: region)?/],
    ['dao', /(?:prox(?:imal)? |mid )?desc(?:ending)?(?: thoracic)?(?: ao(?:rta)?)?|\bd ?ao\b/],
    ['rpa', /right (?:branch )?(?:pulmonary artery|pulm(?:onary)? art(?:ery)?|pa)\b|\brpa\b/],
    ['lpa', /left (?:branch )?(?:pulmonary artery|pulm(?:onary)? art(?:ery)?|pa)\b|\blpa\b/],
    ['mpa', /(?:main )?(?:pulmonary (?:artery|trunk)|pulm(?:onary)? (?:art(?:ery)?|trunk))|\bmain pa\b|\bmpa\b|\bpa\b/]
  ];
  function read(text) {
    const r = { age: null, sex: null, h: null, w: null, bsa: null, mod: null, phase: null, view: null, m: {}, notes: [], unread: [] };
    let t = ' ' + String(text).replace(/\r/g, '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\u00d7/g, 'x').replace(/mm\u00b2/g, 'mm2').replace(/cm\u00b2/g, 'cm2').replace(/m\u00b2/g, 'm2').replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201c\u201d\u2033]/g, '"').toLowerCase() + ' ';
    const take = (re, f) => { const m = t.match(re); if (!m) return false; f(m); t = t.slice(0, m.index) + ' ; ' + t.slice(m.index + m[0].length); return true; };
    const N = '(\\d+(?:\\.\\d+)?)';
    // modality and phase
    if (/\bcta?\b|computed tomog/.test(t)) r.mod = 'ct'; else if (/\bc?mr[iae]?\b|\bcmr\b|magnetic/.test(t)) r.mod = 'mri'; else if (/\becho|\btte\b|\bphn\b/.test(t)) r.mod = 'echo';
    const sy = /\bsys(?:t(?:ole|olic))?\b/.test(t), di = /\bdias?(?:t(?:ole|olic))?\b/.test(t);
    r.phase = sy && di ? null : sy ? 's' : di ? 'd' : null; if (sy && di) r.notes.push('Both systole and diastole are mentioned. Enter one phase at a time.');
    if (/sagittal|oblique|\brao\b|\blao\b/.test(t)) r.view = 'oblique'; else if (/\baxial\b/.test(t)) r.view = 'axial';
    t = t.replace(/\b(?:gated |ecg[- ]gated )?(?:cardiac )?(?:cta?|c?mr[iae]?|cmr|echo(?:cardiogra\w+)?|tte|sys(?:t(?:ole|olic))?|dias?(?:t(?:ole|olic))?|end|ecg|gated|axial|sagittal|oblique|rao|lao)\b/g, ' ');
    // patient
    take(new RegExp('\\bbsa\\s*(?:of|is|=|:)?\\s*' + N + '\\s*(?:m2|m\\^2)?'), m => { r.bsa = +m[1]; }) || take(new RegExp(N + '\\s*(?:m2|m\\^2)\\b(?:\\s*bsa)?'), m => { r.bsa = +m[1]; });
    take(new RegExp("(\\d)\\s*(?:'|ft\\b|feet\\b|foot\\b)\\s*(?:" + N + "\\s*(?:\"|in(?:ches)?\\b)?)?"), m => { r.h = (+m[1] * 12 + (+m[2] || 0)) * 2.54; })
      || take(new RegExp('\\b(?:height|ht|h)\\s*(?:of|is|=|:)?\\s*' + N + '\\s*(cm|m|in(?:ches)?)?\\b'), m => { r.h = +m[1] * (m[2] === 'm' ? 100 : /^in/.test(m[2] || '') ? 2.54 : 1); if (!m[2] && +m[1] < 2.3) r.h *= 100; })
      || take(new RegExp(N + '\\s*(?:inches|in)\\b(?!\\s*(?:sys|dias))'), m => { r.h = +m[1] * 2.54; });
    take(new RegExp('\\b(?:weight|wt|w)\\s*(?:of|is|=|:)?\\s*' + N + '\\s*(kgs?|kilos?|lbs?|pounds?|g|grams?)?\\b'), m => { r.w = +m[1] * (/^(lb|p)/.test(m[2] || '') ? 0.453592 : /^g/.test(m[2] || '') ? 0.001 : 1); })
      || take(new RegExp(N + '\\s*(kgs?|kilos?|lbs?|pounds?)\\b'), m => { r.w = +m[1] * (/^(lb|p)/.test(m[2]) ? 0.453592 : 1); });
    let ageM = null; const u = { y: 1, m: 1 / 12, w: 7 / 365.25, d: 1 / 365.25 };
    while (take(new RegExp('\\b(?:age[d]?\\s*(?:of|is|=|:)?\\s*)?' + N + '\\s*-?\\s*(y(?:ea)?rs?|years?|yo|y\\/?o|y|months?|mos?|mths?|m\\/o|weeks?|wks?|days?|d\\/o)\\b(?:[- ]?olds?\\b)?'), m => { ageM = (ageM || 0) + +m[1] * u[m[2][0]]; })) { if (ageM > 130) break; }
    if (ageM === null) take(new RegExp('\\bage[d]?\\s*(?:of|is|=|:)?\\s*' + N), m => { ageM = +m[1]; });
    r.age = ageM;
    take(/\b(female|girl|male|boy|(?<!\d\s?)[fm])\b(?!\s*pa\b)/, m => { r.sex = /^(f|g)/.test(m[1]) ? 'f' : 'm'; });
    if (r.h === null) { // "120 cm" on its own is a height; vessel sizes in cm are small
      const re = new RegExp(N + '\\s*cm\\b(?!2|\\^)', 'g'); let m; while ((m = re.exec(t))) if (+m[1] >= 30) { r.h = +m[1]; t = t.slice(0, m.index) + ' ; ' + t.slice(re.lastIndex); break; }
      if (r.h === null) take(/(?:^|[\s;,])([01]\.\d{1,2}|2\.[0-2]\d?)\s*m\b(?!2|\^)/, m => { r.h = +m[1] * 100; });
    }
    // "ascending aorta at the level of the RPA 20 mm" is an aortic size, and a ratio is not a size
    t = t.replace(/(?:\(\s*)?(?:\bat|@)\s*(?:the\s+)?(?:level of\s+)?(?:the\s+)?(?:right|left|main)?\s*(?:branch\s+)?(?:pulmonary arter(?:y|ies)|pulmonary bifurcation|pa bifurcation|r?l?m?pa)\b(?:\s*level)?\s*\)?/g, ' ');
    t = t.replace(/\b[\w ]{2,24}?(?:\s*[:\/-]\s*|\s+to\s+)[\w ]{2,24}?\s*ratio[^\d\n]{0,10}\d+(?:\.\d+)?/g, ' ').replace(/\bratio[^\d\n]{0,10}\d+(?:\.\d+)?/g, ' ');
    // "right cusp to left/non-coronary commissure" is the right sinus
    t = t.replace(/\b(cusp|sinus(?: of valsalva)?|[rln]cc)[- ]to[- ](?:the )?[a-z\/ -]{0,40}?commissure/g, '$1');
    // "sinuses of Valsalva: right 24, left 23, non-coronary 22"
    t = t.replace(/(?:\b(?:aortic|ao) )?(?:\broot\b|\bsinus(?:es)?\b(?: of valsalva)?|\bsov\b)(?=[^\d]{0,24}?\b(?:right|rt?|left|lt?|non[- ]?coronary|non|nc?)\b\s*[:=]?\s*\d)([\s\S]{0,90})/, (all, tail) => {
      let hit = 0; const sw = (re, name) => { tail = tail.replace(re, (q, d) => { hit++; return ' ' + name + ' sinus ' + d; }); };
      sw(/\b(?:non[- ]?coronary|non|nc?)\b\s*[:=]?\s*(\d)/, 'non-coronary'); sw(/\b(?:right|rt?)\b\s*[:=]?\s*(\d)/, 'right'); sw(/\b(?:left|lt?)\b\s*[:=]?\s*(\d)/, 'left');
      return hit > 1 ? ' ; ' + tail : all;
    });
    // "descending aorta 7.5 x 7 mm at the diaphragm": the level comes after the size
    t = t.replace(/\b(?:(?:desc(?:ending)?|distal|d)(?: thoracic)?(?: ?ao(?:rta)?)?|ao(?:rta)?)\b([^,;\n\da-z]{0,4}(?:(?:is|measures|of)\s*)?\d[\d.\sx*]*(?:mm|cm)?)\s*\(?\s*(?:(?:measured )?(?:at|@|just above|above|near)\s*)?(?:the )?(?:level of )?(?:the )?(?:diaphragm(?:atic hiatus)?|hiatus)\b\)?(?!\s*[:=]?\s*\d)/g, ' aorta at the diaphragm $1 ');
    // measurements: find each site name, then the number that goes with it
    const hits = []; let mask = t;
    NAMES.forEach(([k, re]) => { const g = new RegExp(re.source, 'g'); let m; while ((m = g.exec(mask))) { if (!m[0].trim()) { g.lastIndex++; continue; } hits.push({ k, i: m.index, e: m.index + m[0].length, s: m[0] }); mask = mask.slice(0, m.index) + '\u0001'.repeat(m[0].length) + mask.slice(m.index + m[0].length); } });
    hits.sort((a, b) => a.i - b.i);
    const raw = [];
    const V = '(\\d+(?:\\.\\d+)?)';
    hits.forEach((h, j) => {
      let seg = t.slice(h.e, j + 1 < hits.length ? hits[j + 1].i : t.length);
      const cut = seg.search(/[,;\n](?!\s*(?:and\s+)?(?:\d+(?:\.\d+)?\s*(?:mm|cm)?\s*)?(?:min|shortest|perp|orthog|mean|av(?:g|erage)))/), own = cut >= 0 ? seg.slice(0, cut) : seg;
      if (/\d/.test(own)) seg = own;
      else { // "20 mm MPA, 11 mm RPA"
        const from = Math.max(j ? hits[j - 1].e : 0, ...[',', ';', '\n'].map(c => t.lastIndexOf(c, h.i - 1) + 1)), pre = t.slice(from, h.i);
        if (/\d/.test(pre)) seg = pre;
      }
      seg = seg.replace(/\bz\s*(?:-?\s*score)?s?\s*(?:of|is|=|:)?\s*[+-]?\d+(?:\.\d+)?/g, ' ');
      const o = { k: h.k, s: h.s, unit: null, dec: false };
      const ar = seg.match(new RegExp('(?:area\\s*(?:of|is|=|:)?\\s*)?' + V + '\\s*(mm2|mm\\^2|sq ?mm|cm2|cm\\^2|sq ?cm)')) || seg.match(new RegExp('area\\s*(?:of|is|=|:)?\\s*' + V));
      if (ar) { o.area = +ar[1] * (/cm/.test(ar[2] || '') ? 100 : 1); seg = seg.replace(ar[0], ' '); }
      // named diameters: "longest 20, shortest 18", "20 longest, 18 perpendicular", "mean 19"
      const W = { hi: '(?:longest|max(?:imum|imal)?\\b\\.?)', lo: '(?:shortest|min(?:imum|imal)?\\b\\.?|perp(?:endicular)?\\b\\.?|orthogonal)', av: '(?:mean|average|avg\\.?)' }, any = '(?:' + W.hi + '|' + W.lo + '|' + W.av + ')';
      const after = !new RegExp('^[^\\d]*?' + any).test(seg) && new RegExp('^[^\\d]*' + V + '\\s*(?:mm|cm)?\\s*' + any).test(seg);
      const lead = t.slice(Math.max(j ? hits[j - 1].e : 0, h.i - 24), h.i).match(new RegExp('(' + any + ')(?:\\s+diameter)?(?:\\s+of)?(?:\\s+the)?\\s*$'));
      const named = w => { const m = after && seg.match(new RegExp(V + '\\s*(?:mm|cm)?\\s*' + w)) || seg.match(new RegExp(w + '\\s*(?:diameter)?\\s*(?:of|is|=|:)?\\s*' + V)); return m ? m[1] : null; };
      const mx = named(W.hi), mn = named(W.lo), av = named(W.av), is = w => lead && new RegExp('^' + w).test(lead[1]);
      const tri = seg.match(new RegExp(V + '\\s*(mm|cm)?\\s*(?:x|\\*|by|\\/)\\s*' + V + '\\s*(mm|cm)?(?:\\s*(?:x|\\*|by|\\/)\\s*' + V + '\\s*(mm|cm)?)?')), one = seg.match(new RegExp(V + '\\s*(mm|cm)?'));
      if (av && tri && !mx && !mn) { const q = [+tri[1], +tri[3]]; o.v = [Math.max(...q), Math.min(...q), +av]; o.named = true; o.unit = tri[4] || tri[2] || null; o.txt = tri[0]; }
      else if (mx || mn || av) { o.v = [mx, mn, av].map(q => q === null ? null : +q); o.named = true; const q = seg.match(/\b(mm|cm)\b/) || seg.match(/\d(mm|cm)\b/); o.unit = q ? q[1] : null; o.txt = [mx, mn, av].join(' '); }
      else if (one && !tri && lead && (is(W.lo) || is(W.av))) { o.v = is(W.lo) ? [null, +one[1], null] : [null, null, +one[1]]; o.named = true; o.unit = one[2] || null; o.txt = one[0]; }
      else if (tri) { o.v = [+tri[1], +tri[3]].concat(tri[5] ? [+tri[5]] : []); o.unit = tri[6] || tri[4] || tri[2] || null; o.txt = tri[0]; }
      else if (one) { o.v = [+one[1]]; o.unit = one[2] || null; o.txt = one[0]; }
      if (o.v || o.area) raw.push(o);
    });
    // cm typed without a unit: only when nothing says mm and every value is small with a decimal point
    const bare = raw.filter(o => o.v && !o.unit), anyMM = raw.some(o => o.unit === 'mm'), anyCM = raw.some(o => o.unit === 'cm');
    const global = /\b(?:all |in |units?:? ?)+(cm|mm)\b/.exec(t), looksCM = bare.length && !anyMM && bare.every(o => Math.max(...o.v) < 5) && bare.filter(o => /\./.test(o.txt)).length >= bare.length / 2;
    r.unitGuess = global ? global[1] : anyCM && !anyMM || looksCM ? 'cm' : 'mm';
    if (bare.length && r.unitGuess === 'cm' && !global) r.notes.push('Vessel sizes without a unit were read as cm.');
    const other = [];
    // A size goes to a level only when its name says so. "Arch" alone waits until the named arch levels are placed.
    raw.filter(o => o.k !== 'arch').concat(raw.filter(o => o.k === 'arch')).forEach(o => {
      let k = o.k;
      if (k === 'no') { other.push(o.s.trim()); return; }
      if (k === 'ann' && o.s.trim() === 'annulus') r.notes.push('"Annulus" was taken as the aortic annulus. Write "pulmonary annulus" if you meant that.');
      if (k === 'arch' && /\bmid/.test(o.s)) { r.notes.push('The mid arch has no normal values here, so it was left out. Write "proximal arch" or "distal arch" if you measured there.'); return; }
      if (k === 'arch' && r.m.parch) { r.notes.push('"Arch" without a level was left out, because the proximal arch was also given.'); return; }
      if (k === 'arch') { k = 'parch'; r.notes.push('"Arch" was taken as the proximal transverse arch. Write "distal arch" if you meant that.'); }
      const f = (o.unit || r.unitGuess) === 'cm' ? 10 : 1, c = r.m[k] || (r.m[k] = {});
      if (o.v) {
        if (c.d1 || c.d2 || c.avg) { r.notes.push(SITES.find(s => s.k === k).name + ' was given more than once. The first value was kept.'); return; }
        const v = o.v.map(x => x === null ? null : Math.round(x * f * 100) / 100);
        if (o.named) { if (v[0]) c.d1 = v[0]; if (v[1]) c.d2 = v[1]; if (v[2]) c.avg = v[2]; }
        else if (v.length === 3 && k === 'root' && (r.mod || 'ct') === 'ct' && !raw.some(q => SINUS.includes(q.k))) { SINUS.forEach((q, i) => { r.m[q] = { d1: [v[0], v[1], v[2]][i] }; }); if (!o.area) delete r.m.root; r.notes.push('Three root numbers were read as the right, left and non-coronary sinus, in that order.'); }
        else if (v.length === 3) { c.avg = Math.round((v[0] + v[1] + v[2]) / 3 * 100) / 100; r.notes.push(SITES.find(s => s.k === k).name + ': the mean of three diameters was used.'); }
        else { c.d1 = v[1] ? Math.max(v[0], v[1]) : v[0]; if (v[1]) c.d2 = Math.min(v[0], v[1]); }
      }
      if (o.area) (r.m[k] || (r.m[k] = {})).area = o.area;
    });
    // numbers that could not be placed
    other.push(...mask.split(/[,;\n]/).filter(c => !/\u0001/.test(c) && /\d/.test(c)).map(c => (c.match(/(?:[a-z-]+ ){0,3}(?:aorta|artery|vein|valve|cava|coarctation|coarct|lvot|rvot)\b/) || [''])[0].trim()).filter(Boolean));
    if (hits.length && other.length) r.notes.push('Left out, because this page has no place for it: ' + [...new Set(other)].join(', ').replace(/\b(?:[rl]?pa|[mt]v|[lr]vot)\b/g, x => x.toUpperCase()) + '.');
    if (!hits.length && /\d/.test(t)) r.unread = (t.match(/\d+(?:\.\d+)?/g) || []).slice(0, 6);
    r.notes = [...new Set(r.notes)];
    return r;
  }

  const api = { SITES, REFS, CT, CTPA, KAISER, KNOBEL, PHN, BSA, SINUS, normals, bsaFor, diameter, area, scores, phnZ, read, ageOK };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ZSCORE = api;
})(typeof window !== 'undefined' ? window : globalThis);
