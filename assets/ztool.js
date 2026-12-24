/* Z-score tab. No network calls, nothing typed is stored. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), Z = window.ZSCORE, C = window.CADRADS;
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x !== undefined) n.textContent = x; return n; };
  const num = v => v === '' || isNaN(+v) || +v <= 0 ? null : +v, f1 = x => x.toFixed(1), zt = z => { const a = Math.abs(z).toFixed(1); return (a === '0.0' ? '' : z > 0 ? '+' : '-') + a; };
  const MODN = { ct: 'CT', mri: 'MRI', echo: 'echocardiography' }, PH = { s: 'systole', d: 'diastole' };
  const EX = '7 y F, 120 cm, 22 kg, CT diastole\naortic root 24 x 22, STJ 17, ascending 18 x 17\nprox arch 13, distal arch 11, isthmus 8, diaphragm 10\nMPA 20 x 18, RPA 11, LPA 12';
  let M = {}, notes = [], unread = [], edited = false, last = null, stat = 'mean', textStat = null;
  const HINT = { mean: 'The average of your two diameters. The usual choice.', max: 'Your longer diameter against longest-diameter normals. For a dilated vessel.', min: 'Your shorter diameter against shortest-diameter normals. For a narrow vessel.' };
  const setStat = s => { stat = s; document.querySelectorAll('#zs-stat button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.s === s))); };

  // one row per site, in anatomical order
  let grp = '';
  Z.SITES.forEach(s => {
    if (s.g !== grp) { grp = s.g; $('zs-grid').append(el('h3', '', grp === 'a' ? 'Aorta' : 'Pulmonary arteries')); }
    const r = el('div', 'tl-z'); r.id = 'z-' + s.k;
    const lab = el('label', 'nm', s.name); lab.htmlFor = 'z1-' + s.k;
    const box = el('span', 'dm'), mk = (id, n) => { const i = el('input'); i.type = 'number'; i.min = '0'; i.step = 'any'; i.inputMode = 'decimal'; i.id = id + '-' + s.k; i.setAttribute('aria-label', s.name + ', ' + n); i.addEventListener('input', () => { const c = M[s.k] || (M[s.k] = {}); c.d1 = num($('z1-' + s.k).value); c.d2 = num($('z2-' + s.k).value); edited = false; calc(); }); return i; };
    box.append(mk('z1', 'diameter in mm'), el('span', '', 'x'), mk('z2', 'second diameter in mm, optional'), el('span', '', 'mm'));
    const out = el('p', 'res'), bar = el('span', 'zb'); bar.append(el('span', 'n'), el('span', 'd')); bar.hidden = true;
    r.append(lab, box, out, bar); $('zs-grid').append(r);
  });

  const P = () => { const a = num($('zs-age').value); return { age: $('zs-age').value === '' ? null : (a || 0) / +$('zs-ageu').value, sex: $('zs-sex').value || null, h: num($('zs-h').value), w: num($('zs-w').value), bsa: P.bsa || null }; };
  const O = () => ({ mod: $('zs-mod').value, phase: $('zs-phase').value || null, stat, view: $('zs-view').value, set: $('zs-set').value });

  function fromText() {
    const t = $('zs-text').value, w = $('zs-phi'); w.hidden = true; edited = false;
    const hits = C.findPHI(t); if (hits.length) { w.textContent = 'This looks like it contains ' + hits.join(', ') + '. Remove it to continue.'; w.hidden = false; M = {}; fill(); calc(); return; }
    const r = Z.read(t); M = r.m; notes = r.notes; unread = r.unread; P.bsa = r.bsa;
    if (r.age !== null) { const d = r.age * 365.25, u = d < 60 ? [365.25, Math.round(d)] : r.age < 2 && Math.abs(r.age * 12 - Math.round(r.age * 12)) < 0.02 ? [12, Math.round(r.age * 12)] : [1, Math.round(r.age * 100) / 100]; $('zs-ageu').value = String(u[0]); $('zs-age').value = u[1]; } else $('zs-age').value = '';
    $('zs-sex').value = r.sex || ''; $('zs-h').value = r.h ? Math.round(r.h * 10) / 10 : ''; $('zs-w').value = r.w ? (r.w >= 10 ? Math.round(r.w * 10) / 10 : Math.round(r.w * 100) / 100) : '';
    if (r.mod) $('zs-mod').value = r.mod; else if (/\d/.test(t)) notes.push('No modality was given. ' + $('zs-mod').selectedOptions[0].text + ' is selected.');
    if (r.stat !== textStat) { textStat = r.stat; setStat(r.stat || 'mean'); }
    $('zs-phase').value = r.phase || ''; if (r.view) $('zs-view').value = r.view;
    fill(); calc();
  }
  function fill() { Z.SITES.forEach(s => { const c = M[s.k] || {}; $('z1-' + s.k).value = c.d1 || ''; $('z2-' + s.k).value = c.d2 || ''; }); }

  function results(p, o) {
    const out = [];
    Z.SITES.forEach(s => { const m = M[s.k]; if (!m) return; const one = q => { q.site = s; if (q.x && !q.area && q.ref !== 'phn') q.phn = Z.phnZ(s.k, p, m.d2 ? (m.d1 + m.d2) / 2 : m.d1); out.push(q); }; if (m.d1) one(Z.diameter(s.k, p, o, m)); if (m.area) one(Z.area(s.k, p, o, m)); });
    return out;
  }
  const size = q => { const m = M[q.k]; return q.area ? q.x + ' mm2' : m.d2 ? m.d1 + ' x ' + m.d2 + ' mm' : m.d1 + ' mm'; };
  const off = q => q.z !== null && Math.abs(q.z) > 2;
  const join = a => a.length > 2 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a.join(' and ');
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const nm = q => q.site.name.replace(/^(\w)/, x => x.toLowerCase()) + (q.area ? ' area' : '');

  function calc() {
    const p = P(), o = O(), todo = [];
    if (!p.h || !p.w) { /* keep a typed BSA */ } else P.bsa = null, p.bsa = null;
    const b = Z.bsaFor(p), bm = Z.bsaFor(p, 'mosteller'), rs = results(p, o), done = rs.filter(q => q.z !== null), bad = done.filter(off);
    $('zs-bsa').textContent = p.bsa ? 'BSA ' + p.bsa + ' m2, as typed.' : b ? 'BSA ' + b.toFixed(2) + ' m2 (Haycock)' + (o.mod === 'mri' && o.set === 'auto' ? ', ' + bm.toFixed(2) + ' m2 (Mosteller)' : '') + '.' : '';
    $('zs-phasel').hidden = o.mod !== 'ct' || o.set === 'phn'; $('zs-viewl').hidden = o.mod !== 'mri' || o.set === 'phn'; $('zs-phnrow').hidden = o.mod === 'echo' || o.set === 'phn';
    { const ct = o.mod === 'ct' && o.set === 'auto'; $('zs-stat').hidden = !ct; $('zs-stath').textContent = ct ? HINT[stat] + (stat === 'mean' ? '' : (Object.keys(M).some(k => k !== 'root' && M[k].d1 && !M[k].d2) ? ' A single number is taken as the ' + (stat === 'max' ? 'longest' : 'shortest') + '.' : '') + (M.root ? ' The root has mean normals only, so it stays on the mean.' : '')) : o.mod === 'mri' && o.set === 'auto' ? 'MRI: the shorter diameter is used for the aorta, because its normals were built that way.' : ''; }
    Z.SITES.forEach(s => {
      const row = $('z-' + s.k), q = rs.find(x => x.k === s.k && !x.area), a = rs.find(x => x.k === s.k && x.area), res = row.querySelector('.res'), bar = row.querySelector('.zb');
      row.classList.toggle('off', !!(q && off(q) || a && off(a))); res.replaceChildren(); bar.hidden = !(q && q.z !== null);
      const line = x => { if (x.z === null) return res.append(el('span', '', (x.area ? 'Area ' + x.x + ' mm2: ' : '') + (b ? 'no normal value for this site and age' : 'needs height and weight'))); res.append(el('b', '', (x.area ? 'Area ' + x.x + ' mm2, ' : '') + 'Z ' + zt(x.z)), el('span', '', 'normal ' + (dn(x) ? dn(x) + ' ' : '') + (x.area ? Math.round(x.lo) + '-' + Math.round(x.hi) : f1(x.lo) + '-' + f1(x.hi)) + ', ' + Z.REFS[x.ref].short + (x.phn ? '. PHN Z ' + zt(x.phn.z) : ''))); };
      if (q) line(q); if (a) line(a);
      if (q && q.z !== null) bar.querySelector('.d').style.left = Math.max(2, Math.min(98, 50 + q.z * 10)) + '%';
    });
    // notes
    if (rs.length && !b) todo.push('Add height and weight, or a BSA.');
    if (rs.length && p.age === null) todo.push('Age is missing, so it was not checked against the ages in the reference.');
    if (p.age !== null && p.age >= 19 && done.length < rs.length) todo.push('These are normal values for children. They do not cover this age.');
    if (o.mod === 'ct' && o.set === 'auto' && !o.phase && done.some(q => q.ref === 'ctao' || q.ref === 'ctpa')) { const d = results(p, Object.assign({}, o, { phase: 'd' })), df = done.filter(q => /^ct/.test(q.ref) && !q.area).map(q => d.find(x => x.k === q.k && !x.area).z - q.z); todo.push('Cardiac phase is not stated. Systolic normals were used. Diastolic normals would raise the Z-scores by up to ' + f1(Math.max(...df)) + '.'); }
    if (b && (b < 0.16 || b > 2.8) && done.length) todo.push('This body size is outside the range that was studied.');
    else if (done.some(q => (q.ref === 'kaiser' || q.ref === 'knobel') && (bm < Z.REFS[q.ref].bsaR[0] || bm > Z.REFS[q.ref].bsaR[1]))) todo.push('This body size is outside the range of the MR angiography studies.');
    const fb = done.filter(q => q.fallback); if (fb.length) todo.push('PHN echo values were used for ' + join(fb.map(nm)) + (o.mod === 'mri' && p.age !== null && p.age < 2 ? ', because the MRI studies start at 2 years.' : ', because there is no ' + MODN[o.mod] + ' reference here.'));
    done.filter(q => Math.abs(q.z) > 6).forEach(q => todo.push('Z ' + zt(q.z) + ' for the ' + nm(q) + ' is extreme. Check the number and its unit.'));
    notes.forEach(n => todo.push(n)); if (unread.length) todo.push('Numbers without a vessel name were ignored: ' + unread.join(', ') + '.');
    $('zs-todo').replaceChildren(...todo.map(t => el('li', '', t)));
    // headline
    const code = $('zs-code'); code.classList.toggle('idle', !done.length);
    code.textContent = !rs.length ? 'Waiting for measurements' : !done.length ? 'Needs height and weight' : bad.length ? bad.length + ' of ' + done.length + ' outside normal' : done.length === 1 ? 'Within normal' : 'All ' + done.length + ' within normal';
    if (rs.length && !done.length && b) code.textContent = 'No normal values for this age';
    $('zs-list').replaceChildren(...bad.sort((x, y) => Math.abs(y.z) - Math.abs(x.z)).map(q => { const li = el('li'); li.append(el('span', '', q.site.name + (q.area ? ' area' : '')), el('b', '', 'Z ' + zt(q.z))); return li; }));
    $('zs-copy').disabled = $('zs-copyi').disabled = !done.length; $('zs-repwrap').hidden = !done.length;
    last = { p, o, b, bm, done, bad: done.filter(off), rs }; if (!edited) $('zs-rep').value = done.length ? report(last) : '';
  }

  // the report shows the BSA that was actually used
  function bsaText(r) { if (r.p.bsa) return 'BSA ' + r.p.bsa + ' m2'; const f = new Set(r.done.map(q => Z.REFS[q.ref].bsa).filter(Boolean)); return 'BSA ' + (f.has('haycock') || !f.size ? r.b.toFixed(2) + ' m2 (Haycock)' : r.bm.toFixed(2) + ' m2 (Mosteller)'); }
  function head(r) {
    const a = r.p.age, yrs = a === null ? '' : a < 60 / 365.25 ? Math.round(a * 365.25) + '-day-old' : a < 2 ? Math.round(a * 12) + '-month-old' : Math.floor(a + 1e-6) + '-year-old';
    const who = [yrs + (r.p.sex ? (yrs ? ' ' : '') + (r.p.sex === 'f' ? 'female' : 'male') : ''), r.p.h ? $('zs-h').value + ' cm' : '', r.p.w ? $('zs-w').value + ' kg' : '', bsaText(r)].filter(Boolean).join(', ');
    return ['Aorta and pulmonary artery dimensions, ' + MODN[r.o.mod] + (r.o.mod !== 'ct' ? '' : r.o.phase ? ', ' + PH[r.o.phase] : r.done.some(q => q.dia) ? ' (phase not stated, systolic normals)' : '') + (r.done.some(q => q.dia) ? ', ' + ({ max: 'longest', min: 'shortest' }[r.o.stat] || 'mean') + ' diameters' : ''), cap(who)];
  }
  const dn = q => stat !== 'mean' && q.dia && q.stat !== stat ? q.dia : ''; // the heading names the diameter, so only an exception is named again
  const range = q => (dn(q) ? dn(q) + ' ' : '') + (q.area ? Math.round(q.lo) + '-' + Math.round(q.hi) + ' mm2' : f1(q.lo) + '-' + f1(q.hi) + ' mm');
  const showPHN = r => $('zs-phn').checked && r.o.mod !== 'echo' && r.o.set !== 'phn';
  const refs = r => [...new Set(r.done.map(q => q.ref).concat(showPHN(r) && r.done.some(q => q.phn) ? ['phn'] : []))].map(k => Z.REFS[k]);
  function rows(r) { return r.rs.map(q => [q.site.name + (q.area ? ' area' : ''), size(q), q.z === null ? 'n/a' : zt(q.z), q.z === null ? 'n/a' : range(q), q.phn ? zt(q.phn.z) : '', q]); }
  function impression(r) {
    const big = r.bad.filter(q => q.z > 0), small = r.bad.filter(q => q.z < 0), one = q => nm(q) + ' (' + size(q) + ', Z ' + zt(q.z) + ')', l = [];
    if (big.length) l.push('Enlarged ' + join(big.map(one)) + '.'); if (small.length) l.push('Small ' + join(small.map(one)) + '.');
    const ok = r.done.filter(q => !off(q)); if (ok.length) l.push(r.bad.length ? 'Other measured segments are within normal limits for body size.' : cap(join(ok.map(nm))) + (ok.length > 1 ? ' are' : ' is') + ' within normal limits for body size.');
    if (r.o.stat !== 'mean' && r.done.some(q => q.stat === r.o.stat)) l.push('Z-scores are for the ' + (r.o.stat === 'max' ? 'longest' : 'shortest') + ' diameter' + (r.done.some(q => q.k === 'root' && !q.area) ? ' (root: mean).' : '.'));
    return l.join(' ');
  }
  function report(r) {
    const L = head(r), rs = rows(r), ph = showPHN(r);
    if ($('zs-fmt').value === 'table') { L.push('', ['Site', 'Size', 'Z-score', 'Normal range'].concat(ph ? ['PHN echo Z'] : []).join('\t')); rs.forEach(x => L.push(x.slice(0, ph ? 5 : 4).join('\t'))); }
    else [['a', 'Aorta'], ['p', 'Pulmonary arteries']].forEach(([g, t]) => { const s = rs.filter(x => x[5].site.g === g); if (!s.length) return; L.push('', t); s.forEach(x => L.push(x[0] + ': ' + x[1] + (x[5].z === null ? ', no normal value available' : ', Z ' + x[2] + ' (normal ' + x[3] + ')' + (off(x[5]) ? (x[5].z > 0 ? ', enlarged' : ', small') : '') + (ph && x[4] ? ', PHN echo Z ' + x[4] : '')))); });
    L.push('', 'Impression: ' + impression(r), '', 'Normal range is Z -2 to +2. References: ' + refs(r).map(x => x.cite + ' (' + x.name + ')').join('; ') + '.');
    return L.join('\n');
  }
  function html(r) {
    const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), ph = showPHN(r), td = (x, t) => '<' + (t || 'td') + ' style="border:1px solid #999;padding:3px 8px;text-align:left">' + x + '</' + (t || 'td') + '>', h = head(r);
    return '<p>' + h.map(e).join('<br>') + '</p><table style="border-collapse:collapse"><tr>' + ['Site', 'Size', 'Z-score', 'Normal range'].concat(ph ? ['PHN echo Z'] : []).map(x => td(x, 'th')).join('') + '</tr>' + rows(r).map(x => '<tr>' + x.slice(0, ph ? 5 : 4).map((c, i) => td(i === 2 && off(x[5]) ? '<b>' + e(c) + '</b>' : e(c))).join('') + '</tr>').join('') + '</table><p>Impression: ' + e(impression(r)) + '</p><p>Normal range is Z -2 to +2. References: ' + e(refs(r).map(x => x.cite + ' (' + x.name + ')').join('; ')) + '.</p>';
  }
  function copy(btn, text, rich) {
    const done = ok => { const o = btn.dataset.l || (btn.dataset.l = btn.textContent); btn.textContent = ok ? 'Copied' : 'Select the text and copy'; setTimeout(() => { btn.textContent = o; }, 1600); };
    const plain = () => { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(() => done(true), old); old(); };
    const old = () => { const a = el('textarea'); a.value = text; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) {} a.remove(); done(ok); };
    if (rich && window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([rich], { type: 'text/html' }) })]).then(() => done(true), plain); else plain();
  }

  let timer; $('zs-text').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(fromText, 250); });
  $('zs-ex').addEventListener('click', () => { $('zs-text').value = EX; fromText(); });
  $('zs-clear').addEventListener('click', () => { $('zs-text').value = ''; $('zs-phase').value = ''; setStat('mean'); fromText(); });
  ['zs-age', 'zs-h', 'zs-w'].forEach(i => $(i).addEventListener('input', () => { edited = false; calc(); }));
  ['zs-ageu', 'zs-sex', 'zs-mod', 'zs-phase', 'zs-view', 'zs-set', 'zs-fmt', 'zs-phn'].forEach(i => $(i).addEventListener('change', () => { edited = false; if (i === 'zs-mod') notes = notes.filter(n => !/^No modality|^The CT ref/.test(n)); calc(); }));
  $('zs-rep').addEventListener('input', () => { edited = true; });
  $('zs-copy').addEventListener('click', e => copy(e.target, $('zs-rep').value, !edited && $('zs-fmt').value === 'table' ? html(last) : null));
  $('zs-copyi').addEventListener('click', e => copy(e.target, impression(last)));

  document.querySelectorAll('#zs-stat button').forEach(b => b.addEventListener('click', () => { setStat(b.dataset.s); edited = false; calc(); }));

  // reference table
  [['CT, aorta', 'ctao', '100, 0 to 18 years', 'ECG-gated, systole and diastole, double-oblique. Longest, shortest and mean diameters each have their own normals. The root has only the mean of three sinus-to-commissure diameters.'],
   ['CT, pulmonary arteries', 'ctpa', '100, 0 to 18 years', 'ECG-gated, systole and diastole, double-oblique. Main PA midway between the valve and the bifurcation, branches just past the bifurcation.'],
   ['MRI, aorta', 'kaiser', '53, 2 to 20 years', 'Contrast MR angiography, shortest diameter. With two diameters, the shorter one is used.'],
   ['MRI, pulmonary arteries', 'knobel', '69, 2 to 20 years', 'Contrast MR angiography, width across the proximal branches, axial or oblique plane.'],
   ['MRI, aortic area', 'voges', '71, 2 to 28 years', 'Cine MRI at maximum distension, by age and sex.'],
   ['Echo', 'phn', '3,566 enrolled, up to 18 years', 'Two-dimensional echo, one diameter, inner edge to inner edge, at its largest in systole.']
  ].forEach(([a, k, n, h]) => { const tr = el('tr'); [a, Z.REFS[k].short, n, h].forEach(x => tr.append(el('td', '', x))); $('zs-refs').append(tr); });
  ['ctao', 'ctpa', 'kaiser', 'knobel', 'voges', 'phn'].forEach(k => { const a = el('a', '', 'doi.org/' + Z.REFS[k].doi); a.href = 'https://doi.org/' + Z.REFS[k].doi; $('zs-cites').append(Z.REFS[k].cite + '. ', a, el('br')); });
  { const a = el('a', '', 'doi.org/10.1007/s00431-024-05454-1'); a.href = 'https://doi.org/10.1007/s00431-024-05454-1'; $('zs-cites').append('The 2024 correction to the CT pulmonary artery paper (183:1195-1197) replaced three figures. The tables used here did not change. ', a, el('br')); }
  $('zs-cites').append('MRI equations were checked against the tables reproduced in the SCMR reference values, 2025 update.');
  calc();
})();
