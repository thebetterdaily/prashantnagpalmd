/* Z-score tab. No network calls. Measurements are never stored, only the report choices are remembered in this browser. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), Z = window.ZSCORE, C = window.CADRADS;
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x !== undefined) n.textContent = x; return n; };
  const num = v => v === '' || isNaN(+v) || +v <= 0 ? null : +v, f1 = x => x.toFixed(1), mm = x => String(Math.round(x * 10) / 10), zt = z => { const a = Math.abs(z).toFixed(1); return (a === '0.0' ? '' : z > 0 ? '+' : '-') + a; };
  const MODN = { ct: 'CT', mri: 'MRI', echo: 'echocardiography' }, SETN = { ct: 'CT', mri: 'MR angiography', echo: 'PHN echo' }, PH = { s: 'systole', d: 'diastole' }, F = ['d1', 'd2', 'avg', 'area'];
  const EX = '7 y F, 120 cm, 22 kg, CT diastole\nright sinus 21, left sinus 21, non-coronary sinus 20\nSTJ 17 x 16, ascending 18 x 17\nprox arch 13 x 12, distal arch 11 x 10, isthmus 8 x 7\ndiaphragm 10 x 9, MPA 20 x 18, RPA 11 x 10, LPA 12 x 10';
  let M = {}, man = {}, from = {}, notes = [], unread = [], edited = false, last = null;

  // what the reader wants in the report, remembered between visits
  const sel = { max: true, min: true, mean: false, area: false }, OPT = { 'zs-orange': true, 'zs-oimp': true, 'zs-oref': true, 'zs-phn': false };
  try { const s = JSON.parse(localStorage.getItem('zs.choices') || '{}'); Object.keys(sel).forEach(k => { if (typeof (s.sel || {})[k] === 'boolean') sel[k] = s.sel[k]; }); Object.keys(OPT).forEach(k => { if (typeof (s.opt || {})[k] === 'boolean') $(k).checked = s.opt[k]; }); if (s.fmt === 'table') $('zs-fmt').value = 'table'; if (s.open === false) $('zs-form').open = false; } catch (x) {}
  if (!sel.max && !sel.min && !sel.mean) sel.max = sel.min = true;
  const keep = () => { try { const opt = {}; Object.keys(OPT).forEach(k => { opt[k] = $(k).checked; }); localStorage.setItem('zs.choices', JSON.stringify({ sel, opt, fmt: $('zs-fmt').value, open: $('zs-form').open })); } catch (x) {} };

  // one row per site, in anatomical order
  let grp = ''; const heads = [], CELL = [['z1', 'longest or only diameter in mm'], ['z2', 'perpendicular diameter in mm'], ['z3', 'mean diameter in mm'], ['z4', 'area in mm2']];
  Z.SITES.forEach(s => {
    if (s.g !== grp) { grp = s.g; const h = el('div', 'zr zh'); h.append(el('h3', '', grp === 'a' ? 'Aorta' : 'Pulmonary arteries')); const c = el('span', 'zc'); CELL.forEach((q, i) => c.append(el('span', 'c' + i))); h.append(c); heads.push(c); $('zs-grid').append(h); }
    const r = el('div', 'zr'), nm = el('div', 'zn'), lab = el('label', '', s.name), c = el('span', 'zc'), one = Z.SINUS.includes(s.k); r.id = 'z-' + s.k; lab.htmlFor = 'z1-' + s.k; nm.append(lab, el('span', 'zi'));
    CELL.forEach(([id, n], j) => {
      const w = el('span', 'c' + j); if (one && j) { c.append(w); return; }
      const i = el('input'); i.type = 'number'; i.min = '0'; i.step = 'any'; i.inputMode = 'decimal'; i.id = id + '-' + s.k; i.setAttribute('aria-label', s.name + ', ' + (one ? 'cusp to opposite commissure in mm' : n));
      i.addEventListener('input', () => { const m = {}; F.forEach((f, q) => { const x = $(CELL[q][0] + '-' + s.k), v = x ? num(x.value) : null; if (v) m[f] = v; }); if (Object.keys(m).length) M[s.k] = m; else delete M[s.k]; man[s.k] = Object.assign({}, m); edited = false; calc(); });
      w.append(i, el('b', 'zv')); c.append(w);
    });
    r.append(nm, c); $('zs-grid').append(r);
  });

  const P = () => { const a = num($('zs-age').value), typed = num($('zs-bsai').value); return { age: $('zs-age').value === '' ? null : (a || 0) / +$('zs-ageu').value, sex: $('zs-sex').value || null, h: num($('zs-h').value), w: num($('zs-w').value), bsa: typed }; };
  const O = () => ({ mod: $('zs-mod').value, phase: $('zs-phase').value || null, view: $('zs-view').value, set: $('zs-set').value });

  // The box fills the fields. A field changed by hand stays, unless the box later says something different about it.
  const same = (a, b) => F.every(f => ((a || {})[f] || null) === ((b || {})[f] || null));
  function fromText() {
    const t = $('zs-text').value, w = $('zs-phi'); w.hidden = true; edited = false;
    const hits = C.findPHI(t); if (hits.length) { w.textContent = 'This looks like it contains ' + hits.join(', ') + '. Remove it to continue.'; w.hidden = false; M = {}; man = {}; from = {}; fill(); calc(); return; }
    const r = Z.read(t), was = from; notes = r.notes; unread = r.unread; from = r;
    Object.keys(man).forEach(k => { if (!same(r.m[k], (was.m || {})[k])) delete man[k]; });
    M = Object.assign({}, r.m); Object.keys(man).forEach(k => { if (Object.keys(man[k]).length) M[k] = man[k]; else delete M[k]; });
    const ch = k => (r[k] === undefined ? null : r[k]) !== (was[k] === undefined ? null : was[k]);
    if (ch('age')) { if (r.age !== null) { const d = r.age * 365.25, u = d < 60 ? [365.25, Math.round(d)] : r.age < 2 && Math.abs(r.age * 12 - Math.round(r.age * 12)) < 0.02 ? [12, Math.round(r.age * 12)] : [1, Math.round(r.age * 100) / 100]; $('zs-ageu').value = String(u[0]); $('zs-age').value = u[1]; } else $('zs-age').value = ''; }
    if (ch('sex')) $('zs-sex').value = r.sex || ''; if (ch('h')) $('zs-h').value = r.h ? Math.round(r.h * 10) / 10 : ''; if (ch('w')) $('zs-w').value = r.w ? (r.w >= 10 ? Math.round(r.w * 10) / 10 : Math.round(r.w * 100) / 100) : ''; if (ch('bsa')) $('zs-bsai').value = r.bsa || '';
    if (r.mod && ch('mod')) $('zs-mod').value = r.mod; if (ch('phase')) $('zs-phase').value = r.phase || ''; if (r.view && ch('view')) $('zs-view').value = r.view;
    if (!r.mod && /\d/.test(t)) notes.push('No modality was given. ' + $('zs-mod').selectedOptions[0].text + ' is selected.');
    fill(); calc();
  }
  function fill() { Z.SITES.forEach(s => { const c = M[s.k] || {}; CELL.forEach(([id], j) => { const i = $(id + '-' + s.k); if (i) i.value = c[F[j]] || ''; }); }); }

  const off = x => x.z !== null && Math.abs(x.z) > 2, bad = r => r.parts.some(off), scored = r => r.parts.some(x => x.z !== null);
  const join = a => a.length > 2 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a.join(' and '), cap = t => t.charAt(0).toUpperCase() + t.slice(1);
  const name = r => r.site.name + (r.derived ? ', mean of three sinuses' : ''), low = r => name(r).replace(/^(\w)/, x => x.toLowerCase());
  const range = x => x.w === 'area' ? Math.round(x.lo) + '-' + Math.round(x.hi) : f1(x.lo) + '-' + f1(x.hi);
  const dir = r => { const o = r.parts.filter(off); return !o.length ? '' : o[0].z > 0 ? 'enlarged' : 'small'; };
  const get = (r, w) => r.parts.find(x => x.w === w);

  // Arch levels that pass by Z-score but sit at the low end, Z -1.5 to -2. The reader's own word on coarctation is asked for, never assumed.
  const ARCH = ['parch', 'darch', 'isth'], lowEnd = r => ARCH.includes(r.k) && !bad(r) && r.parts.some(x => x.z !== null && Math.round(x.z * 10) / 10 <= -1.5);
  const phnOff = r => r.phn && Math.round(Math.abs(r.phn.z) * 10) / 10 > 2 && !bad(r) && !r.derived;
  let who = ''; const coa = $('zs-coa') || { value: '', addEventListener() {} }, coal = $('zs-coal') || {}; // an older cached page has no coarctation menu

  function calc() {
    const p = P(), o = O(), use = Z.normals(o), ct = use === 'ct', b = Z.bsaFor(p), bm = Z.bsaFor(p, 'mosteller'), todo = [];
    const rows = Z.scores(p, o, sel, M), done = rows.filter(scored), out = done.filter(bad), cnt = done.filter(r => !r.derived), cout = cnt.filter(bad), parts = done.flatMap(r => r.parts.filter(x => x.z !== null).map(x => Object.assign({ r }, x)));
    // the coarctation line belongs to one patient: it clears when the patient changes or the isthmus is removed
    const isth = rows.find(r => r.k === 'isth'), id = [p.age, p.sex, p.h, p.w, p.bsa].join('|'); if (id !== who || !isth) coa.value = ''; who = id; coal.hidden = !isth;
    const any = f => Object.values(M).some(m => m[f]), cols = [true, true, ct && (sel.mean || any('avg')), sel.area || any('area')];
    $('zs-bsa').textContent = p.bsa ? 'BSA ' + p.bsa + ' m2 is used, as typed.' : b ? 'BSA ' + b.toFixed(2) + ' m2 (Haycock)' + (use === 'mri' ? ', ' + bm.toFixed(2) + ' m2 (Mosteller, for the MR angiography normals)' : '') + '.' : '';
    $('zs-bsai').placeholder = b && !p.bsa ? b.toFixed(2) : ''; $('zs-phasel').hidden = !ct; $('zs-viewl').hidden = use !== 'mri'; $('zs-phnrow').hidden = use === 'echo';
    // which diameters
    $('zs-statl').textContent = ct ? 'CT Z-scores to report' : 'Diameter used'; $('zs-stat').hidden = !ct; document.querySelectorAll('#zs-stat button').forEach(q => q.setAttribute('aria-pressed', String(sel[q.dataset.s])));
    $('zs-stath').textContent = ct ? 'Pick one or more. Each is compared with its own normal values. A single number counts as the longest.' : use === 'mri' ? 'The MR angiography normals give one Z-score per vessel. The aorta uses your shorter diameter, because its normals were built that way.' : 'PHN gives one Z-score per vessel. If you enter two diameters, their mean is used.';
    // grid
    const T = ct ? ['Longest', 'Perpendic.', 'Mean', 'Area, mm2'] : ['Diameter', 'Second', 'Mean', 'Area, mm2'];
    heads.forEach(h => [...h.children].forEach((c, i) => { c.textContent = T[i]; })); $('zs-grid').style.setProperty('--n', cols.filter(Boolean).length); $('zs-grid').classList.toggle('no2', !cols[2]); $('zs-grid').classList.toggle('no3', !cols[3]);
    Z.SITES.forEach(s => {
      const row = $('z-' + s.k), r = rows.find(x => x.k === s.k), info = [], put = (j, x) => { const c = row.querySelector('.c' + j + ' .zv'); if (!c) return false; c.textContent = x.z === null ? '' : 'Z ' + zt(x.z); c.classList.toggle('hot', off(x)); return true; };
      row.querySelectorAll('.zv').forEach(c => { c.textContent = ''; c.classList.remove('hot'); }); row.classList.toggle('off', !!r && bad(r)); const m3 = $('z3-' + s.k); if (m3) m3.placeholder = r && r.avg && !r.typedMean ? mm(r.avg) : '';
      if (r) r.parts.forEach(x => {
        if (x.z === null) { info.push(b ? 'no normal value here' : 'needs height and weight'); return; }
        if (x.w === 'mean' && !cols[2]) info.push((r.derived ? 'mean of three ' : 'mean ') + mm(x.x) + ' mm, Z ' + zt(x.z)); else put({ max: 0, min: 1, mean: 2, area: 3, one: r.L ? 0 : r.S ? 1 : 2 }[x.w], x);
        info.push((r.parts.length > 1 ? { max: 'longest ', min: 'perp. ', mean: 'mean ', area: 'area ', one: '' }[x.w] : 'normal ') + range(x));
      });
      const t = [...new Set(info)].join(', '); row.querySelector('.zi').textContent = (r && r.parts.filter(x => x.z !== null).length > 1 ? 'normal ' : '') + t || (Z.SINUS.includes(s.k) ? 'cusp to commissure' : '');
    });
    // notes
    if (rows.length && !b) todo.push('Add height and weight, or a BSA.');
    if (rows.length && p.age === null) todo.push('Age is missing, so it was not checked against the ages in the reference.');
    if (p.age !== null && p.age >= 19 && done.length < rows.length) todo.push('These are normal values for children. They do not cover this age.');
    if (use !== o.mod && done.length) todo.push(SETN[use] + ' normals are being used for ' + (o.mod === 'echo' ? 'an echo' : o.mod === 'mri' ? 'an MRI' : 'a CT') + ' measurement, as you chose.');
    if (ct && !o.phase && parts.some(x => /^ct/.test(x.ref))) { const d = Z.scores(p, Object.assign({}, o, { phase: 'd' }), sel, M), df = parts.filter(x => /^ct/.test(x.ref) && x.w !== 'area').map(x => get(d.find(q => q.k === x.r.k), x.w).z - x.z); if (df.length) todo.push('Cardiac phase is not stated. Systolic normals were used. Diastolic normals would raise the Z-scores by up to ' + f1(Math.max(...df)) + '.'); }
    if (b && (b < 0.16 || b > 2.8) && done.length) todo.push('This body size is outside the range that was studied.');
    else if (parts.some(x => (x.ref === 'kaiser' || x.ref === 'knobel') && (bm < Z.REFS[x.ref].bsaR[0] || bm > Z.REFS[x.ref].bsaR[1]))) todo.push('This body size is outside the range of the MR angiography studies.');
    if (!ct && rows.some(r => Z.SINUS.includes(r.k))) todo.push('Only the CT study has normals for each sinus. For MRI or echo, enter one aortic root diameter.');
    const fb = done.filter(r => r.parts.some(x => x.fallback)); if (fb.length) todo.push('PHN echo values were used for ' + join(fb.map(low)) + (use === 'mri' && p.age !== null && p.age < 2 ? ', because the MRI studies start at 2 years.' : ', because there is no ' + SETN[use] + ' reference here.'));
    const nn = ct ? rows.filter(r => /^(dao|bca)$/.test(r.k)) : []; if (nn.length) todo.push('There are no CT normals for the ' + join(nn.map(low)) + ', so ' + (nn.length > 1 ? 'they are' : 'it is') + ' listed without a Z-score.' + (nn.some(r => r.k === 'dao') && !M.dia ? ' If you measured at the diaphragm, write "diaphragm".' : ''));
    if (isth && !coa.value && done.some(r => ARCH.includes(r.k) && (lowEnd(r) || dir(r) === 'small'))) todo.push('The arch or isthmus is small or at the low end of normal. Check the images for coarctation, then choose the wording under "Include in the report".');
    if (on('zs-phn') && use !== 'echo') done.filter(phnOff).forEach(r => todo.push('The ' + low(r) + ' is normal by ' + SETN[use] + ' but outside the range by PHN echo (Z ' + zt(r.phn.z) + ').'));
    rows.forEach(r => { const m = M[r.k] || {}; if (ct && r.k !== 'root' && m.d1 && m.d2 && m.d2 > m.d1) todo.push(r.site.name + ': the second diameter is larger, so it was taken as the longest.'); });
    parts.filter(x => Math.abs(x.z) > 6).forEach(x => todo.push('Z ' + zt(x.z) + ' for the ' + low(x.r) + ' is extreme. Check the number and its unit.'));
    notes.forEach(n => todo.push(n)); if (unread.length) todo.push('Numbers without a vessel name were ignored: ' + unread.join(', ') + '.');
    $('zs-todo').replaceChildren(...[...new Set(todo)].map(t => el('li', '', t)));
    // headline
    const code = $('zs-code'); code.classList.toggle('idle', !done.length);
    code.textContent = !rows.length ? 'Waiting for measurements' : !done.length ? (b ? 'No normal values here' : 'Needs height and weight') : out.length ? (cout.length || 1) + ' of ' + cnt.length + ' outside normal' : cnt.length === 1 ? 'Within normal' : 'All ' + cnt.length + ' within normal';
    const peak = r => Math.max(...r.parts.filter(x => x.z !== null).map(x => Math.abs(x.z)));
    $('zs-list').replaceChildren(...(cout.length ? cout : out).slice().sort((x, y) => peak(y) - peak(x)).map(r => { const li = el('li'); li.append(el('span', '', name(r)), el('b', '', 'Z ' + zs(r))); return li; }));
    $('zs-copy').disabled = $('zs-copyi').disabled = !done.length; $('zs-repwrap').hidden = !done.length;
    last = { p, o, use, b, bm, rows, done, out, parts }; if (!edited) $('zs-rep').value = done.length ? report(last) : '';
  }

  // ---------- report ----------
  const on = id => $(id).checked, zs = r => { const q = r.parts.filter(x => x.z !== null); return q.filter(x => x.w !== 'area' || q.length === 1).map(x => zt(x.z)).join(' and '); };
  function bsaText(r) { if (r.p.bsa) return 'BSA ' + r.p.bsa + ' m2'; const f = new Set(r.parts.map(x => Z.REFS[x.ref].bsa).filter(Boolean)); return 'BSA ' + (f.has('haycock') || !f.size ? r.b.toFixed(2) + ' m2 (Haycock)' : r.bm.toFixed(2) + ' m2 (Mosteller)'); }
  function head(r) {
    const a = r.p.age, yrs = a === null ? '' : a < 60 / 365.25 ? Math.round(a * 365.25) + '-day-old' : a < 2 ? Math.round(a * 12) + '-month-old' : Math.floor(a + 1e-6) + '-year-old';
    const who = [yrs + (r.p.sex ? (yrs ? ' ' : '') + (r.p.sex === 'f' ? 'female' : 'male') : ''), r.p.h ? $('zs-h').value + ' cm' : '', r.p.w ? $('zs-w').value + ' kg' : '', bsaText(r)].filter(Boolean).join(', ');
    return ['Aorta and pulmonary artery dimensions, ' + MODN[r.o.mod] + (r.use !== 'ct' ? '' : r.o.phase ? ', ' + PH[r.o.phase] : r.parts.some(x => /^ct/.test(x.ref)) ? ' (phase not stated, systolic normals)' : ''), cap(who)];
  }
  const echoed = q => q.parts.some(x => x.fallback); // no matched normals, so PHN was already used
  const showPHN = r => on('zs-phn') && r.use !== 'echo';
  const refs = r => [...new Set(r.parts.map(x => x.ref).concat(showPHN(r) && r.done.some(q => q.phn) ? ['phn'] : []))].map(k => Z.REFS[k]);
  const zp = x => x.z === null ? '' : ' (Z ' + zt(x.z) + ')';
  // "20 mm (Z +1.5) x 18 mm (Z +1.5)"
  function sizes(r) {
    const mx = get(r, 'max'), mn = get(r, 'min'), me = get(r, 'mean'), one = get(r, 'one'), ar = get(r, 'area'), l = [];
    if (one) l.push((r.L && r.S ? mm(r.L) + ' x ' + mm(r.S) : mm(r.L || r.S || r.avg)) + ' mm' + zp(one));
    else if (r.L && r.S) l.push(mx || mn ? mm(r.L) + ' mm' + (mx ? zp(mx) : '') + ' x ' + mm(r.S) + ' mm' + (mn ? zp(mn) : '') : mm(r.L) + ' x ' + mm(r.S) + ' mm');
    else if (r.L) l.push(mm(r.L) + ' mm' + (mx ? zp(mx) : '')); else if (r.S) l.push('shortest ' + mm(r.S) + ' mm' + (mn ? zp(mn) : ''));
    if (me) l.push((r.derived ? '' : 'mean ') + mm(me.x) + ' mm' + zp(me)); if (ar) l.push('area ' + ar.x + ' mm2' + zp(ar));
    return l.join(', ');
  }
  function normal(r) {
    const mx = get(r, 'max'), mn = get(r, 'min'), l = [], d = [get(r, 'one'), mx, mn].filter(x => x && x.z !== null); if (d.length) l.push(d.map(range).join(' x ') + ' mm');
    const me = get(r, 'mean'), ar = get(r, 'area'); if (me && me.z !== null) l.push((d.length ? 'mean ' : '') + range(me) + ' mm'); if (ar && ar.z !== null) l.push((l.length ? 'area ' : '') + range(ar) + ' mm2'); return l.join(', ');
  }
  function impression(r) {
    const one = q => low(q) + ' (' + (q.derived ? mm(q.avg || get(q, 'mean').x) : q.L && q.S ? mm(q.L) + ' x ' + mm(q.S) : q.L || q.S || q.avg ? mm(q.L || q.S || q.avg) : get(q, 'area').x) + (q.L || q.S || q.avg || q.derived ? ' mm' : ' mm2') + ', Z ' + zs(q) + ')', l = [];
    // the three sinuses read as one finding, and their mean is named only when no single sinus is outside
    const isS = q => Z.SINUS.includes(q.k), sn = { rs: 'right', ls: 'left', ns: 'non-coronary' }, pick = r.out.filter(q => !(q.derived && r.out.some(isS)));
    const say = (w, list) => { const s = list.filter(isS), rest = list.filter(q => !isS(q)).map(one); if (s.length > 1) rest.unshift('sinuses of Valsalva (' + s.map(q => sn[q.k] + ' ' + mm(q.parts[0].x) + ' mm, Z ' + zs(q)).join('; ') + ')'); else if (s.length) rest.unshift(one(s[0])); if (rest.length) l.push(w + ' ' + join(rest) + '.'); };
    say('Enlarged', pick.filter(q => dir(q) === 'enlarged')); say('Small', pick.filter(q => dir(q) === 'small'));
    const lo = r.done.filter(lowEnd); if (lo.length) l.push(cap(join(lo.map(one))) + (lo.length > 1 ? ' are' : ' is') + ' at the low end of normal.');
    if (coa.value) l.push(coa.value === 'no' ? 'No focal narrowing or shelf at the isthmus to suggest coarctation.' : 'Focal narrowing at the isthmus, consistent with coarctation.');
    const ok = r.done.filter(q => !bad(q) && !q.derived && !lowEnd(q)); if (ok.length) l.push(r.out.length || lo.length ? 'Other ' + (r.rows.length > r.done.length ? 'segments that have reference values' : 'measured segments') + ' are within normal limits for body size.' : cap(join(ok.map(low))) + (ok.length > 1 ? ' are' : ' is') + ' within normal limits for body size.');
    const pd = showPHN(r) ? r.done.filter(phnOff) : []; if (pd.length) l.push('By PHN echo normals, the ' + join(pd.map(q => low(q) + ' (Z ' + zt(q.phn.z) + ')')) + (pd.length > 1 ? ' are' : ' is') + ' outside the normal range.');
    return l.length > 1 ? l.map((x, i) => (i + 1) + '. ' + x).join('\n') : l.join('');
  }
  function foot(r) {
    const n = [], ct = r.parts.some(x => /^ct/.test(x.ref)), has = w => r.parts.some(x => x.w === w && /^ct/.test(x.ref));
    if (ct && has('max') && has('min')) n.push('Paired diameters are longest x perpendicular, each with its own Z-score.'); else if (has('min')) n.push('Z-scores are for the shortest diameter.');
    if (r.done.some(q => Z.SINUS.includes(q.k))) n.push('Sinuses of Valsalva are measured from cusp to opposite commissure.');
    if (r.parts.some(x => x.ref === 'kaiser') && r.done.some(q => q.L && q.S)) n.push('Aortic Z-scores use the shorter diameter.');
    if ((showPHN(r) || r.parts.some(x => x.ref === 'phn')) && r.done.some(q => q.L && q.S && (q.phn || q.parts.some(x => x.ref === 'phn')))) n.push('PHN echo Z-scores use the mean of the two diameters.');
    n.push('Normal range is Z -2 to +2.'); return n.join(' ');
  }
  const cite = r => refs(r).map(x => x.cite + ' (' + x.name + ')').join('; ') + '.';
  function tail(r) { const l = []; if (on('zs-oimp')) { const t = impression(r); l.push('Impression:' + (/\n/.test(t) ? '\n' : ' ') + t); } l.push(foot(r) + (on('zs-oref') ? ' References: ' + cite(r) : '')); return l; }
  // table rows: the diameters on one line, a mean or an area on its own line
  function table(r) {
    const ph = showPHN(r), nr = on('zs-orange'), h = ['Site', 'Size', 'Z-score'].concat(nr ? ['Normal range'] : [], ph ? ['PHN echo Z'] : []), b = [];
    r.rows.forEach(q => {
      const add = (n, s, ps, u, first) => { const g = ps.filter(x => x.z !== null); b.push({ hot: ps.some(off), c: [n, s, g.length ? g.map(x => zt(x.z)).join(' x ') : 'n/a'].concat(nr ? [g.length ? g.map(range).join(' x ') + u : 'n/a'] : [], ph ? [first && q.phn ? zt(q.phn.z) : ''] : []) }); };
      const d = q.parts.filter(x => /max|min|one/.test(x.w)), me = get(q, 'mean'), ar = get(q, 'area'); let first = true;
      if (d.length) { add(name(q), (q.L && q.S ? mm(q.L) + ' x ' + mm(q.S) : mm(q.L || q.S || q.avg)) + ' mm', d, ' mm', true); first = false; }
      if (me) { add(name(q) + (q.derived ? '' : ', mean'), mm(me.x) + ' mm', [me], ' mm', first); first = false; } if (ar) add(name(q) + ', area', ar.x + ' mm2', [ar], ' mm2', first);
    });
    return { h, b };
  }
  function report(r) {
    const L = head(r), ph = showPHN(r);
    if ($('zs-fmt').value === 'table') { const t = table(r); L.push('', t.h.join('\t')); t.b.forEach(x => L.push(x.c.join('\t'))); }
    else [['a', 'Aorta'], ['p', 'Pulmonary arteries']].forEach(([g, t]) => { const s = r.rows.filter(q => q.site.g === g); if (!s.length) return; L.push('', t); s.forEach(q => L.push(name(q) + ': ' + sizes(q) + (!scored(q) ? ', no normal value available' : (dir(q) ? ', ' + dir(q) : '') + (on('zs-orange') ? '; normal ' + normal(q) : '') + (echoed(q) && r.use !== 'echo' ? ' (PHN echo normals)' : '')) + (ph && q.phn && !echoed(q) ? '; PHN echo Z ' + zt(q.phn.z) : ''))); });
    const t = tail(r); L.push('', t[0]); if (t[1]) L.push('', t[1]); return L.join('\n');
  }
  function html(r) {
    const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), td = (x, t) => '<' + (t || 'td') + ' style="border:1px solid #999;padding:3px 8px;text-align:left">' + x + '</' + (t || 'td') + '>', t = table(r);
    return '<p>' + head(r).map(e).join('<br>') + '</p><table style="border-collapse:collapse"><tr>' + t.h.map(x => td(x, 'th')).join('') + '</tr>' + t.b.map(x => '<tr>' + x.c.map((c, i) => td(i === 2 && x.hot ? '<b>' + e(c) + '</b>' : e(c))).join('') + '</tr>').join('') + '</table>' + tail(r).map(x => '<p>' + e(x).replace(/\n/g, '<br>') + '</p>').join('');
  }
  function copy(btn, text, rich) {
    const done = ok => { const o = btn.dataset.l || (btn.dataset.l = btn.textContent); btn.textContent = ok ? 'Copied' : 'Select the text and copy'; setTimeout(() => { btn.textContent = o; }, 1600); };
    const plain = () => { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(() => done(true), old); old(); };
    const old = () => { const a = el('textarea'); a.value = text; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (x) {} a.remove(); done(ok); };
    if (rich && window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([rich], { type: 'text/html' }) })]).then(() => done(true), plain); else plain();
  }

  let timer; $('zs-text').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(fromText, 250); });
  const reset = t => { M = {}; man = {}; from = {}; ['zs-age', 'zs-h', 'zs-w', 'zs-bsai', 'zs-sex', 'zs-phase'].forEach(i => { $(i).value = ''; }); $('zs-ageu').value = '1'; $('zs-set').value = 'auto'; $('zs-text').value = t; fromText(); };
  $('zs-ex').addEventListener('click', () => reset(EX)); $('zs-clear').addEventListener('click', () => reset(''));
  ['zs-age', 'zs-h', 'zs-w', 'zs-bsai'].forEach(i => $(i).addEventListener('input', () => { edited = false; calc(); }));
  ['zs-ageu', 'zs-sex', 'zs-mod', 'zs-phase', 'zs-view', 'zs-set'].forEach(i => $(i).addEventListener('change', () => { edited = false; if (i === 'zs-mod') notes = notes.filter(n => !/^No modality/.test(n)); calc(); }));
  ['zs-fmt', ...Object.keys(OPT)].forEach(i => $(i).addEventListener('change', () => { edited = false; keep(); calc(); }));
  document.querySelectorAll('#zs-stat button').forEach(b => b.addEventListener('click', () => { const k = b.dataset.s; if (k !== 'area' && sel[k] && ['max', 'min', 'mean'].filter(q => sel[q]).length === 1) return; sel[k] = !sel[k]; edited = false; keep(); calc(); }));
  coa.addEventListener('change', () => { edited = false; calc(); });
  $('zs-form').addEventListener('toggle', keep);
  $('zs-rep').addEventListener('input', () => { edited = true; });
  $('zs-copy').addEventListener('click', e => copy(e.target, $('zs-rep').value, !edited && $('zs-fmt').value === 'table' ? html(last) : null));
  $('zs-copyi').addEventListener('click', e => copy(e.target, impression(last)));

  // reference table
  [['CT, aorta', 'ctao', '100, 0 to 18 years', 'ECG-gated, systole and diastole, double-oblique. Longest, shortest and mean diameters each have their own normals. Each sinus of Valsalva has its own, from cusp to opposite commissure, and so does the mean of the three.'],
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
