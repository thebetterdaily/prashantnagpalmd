/* Tools page. No network calls and nothing typed is stored; only a site's own ECV mean and SD are remembered in this browser. */
(function () {
  'use strict';
  const $ = id => document.getElementById(id), C = window.CADRADS, E = window.ECV;
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x !== undefined) n.textContent = x; return n; };
  function copy(btn, text) {
    const done = ok => { const o = btn.dataset.l || (btn.dataset.l = btn.textContent); btn.textContent = ok ? 'Copied' : 'Select the text and copy'; setTimeout(() => { btn.textContent = o; }, 1600); };
    const old = () => { const a = el('textarea'); a.value = text; a.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} a.remove(); done(ok); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => done(true), old); else old();
  }

  // ================= CAD-RADS =================
  const EX = `Calcium score: LM 0, LAD 312, LCx 45, RCA 95, total 452.
Left main: Patent without plaque or stenosis.
LAD: Mixed plaque in the proximal LAD causing severe (70-99%) stenosis, with positive remodeling and low-attenuation plaque. First diagonal has mild (25-49%) stenosis.
LCx: Calcified plaque with minimal (1-24%) stenosis.
RCA: Dominant. Calcified plaque in the mid RCA with mild (25-49%) stenosis.
CT-FFR: 0.72 distal to the proximal LAD lesion.`;
  const LONG = { LM: 'Left main', LAD: 'LAD, diagonals', LCX: 'LCx, marginals', RCA: 'RCA, PDA, PLV', RI: 'Ramus', GRAFT: 'Bypass grafts' };
  const GN = ['no', 'minimal', 'mild', 'moderate', 'severe', 'occluded'];
  const MODS = [['n', 'N', 'A segment over 1.5 mm is non-diagnostic'], ['hrp', 'HRP', 'High-risk plaque, two or more features'], ['s', 'S', 'Coronary stent'], ['g', 'G', 'Bypass graft'], ['e', 'E', 'Exception, such as an anomaly, dissection or aneurysm']];
  let R = null, F = null, edited = false, last = null;

  C.VESSELS.forEach(k => {
    const row = el('div', 'tl-v'); row.id = 'v-' + k;
    const lab = el('label', '', LONG[k]); lab.htmlFor = 'g-' + k;
    const sel = el('select'); sel.id = 'g-' + k;
    [['', k === 'RI' || k === 'GRAFT' ? 'Not present or not mentioned' : 'Not stated, please choose']].concat(C.GRADE.map((g, i) => [i, g])).forEach(([v, t]) => { const o = el('option', '', t); o.value = v; sel.append(o); });
    const why = el('p', 'tl-src why'), src = el('p', 'tl-src');
    row.append(lab, sel, why, src);
    if (['LM', 'LAD', 'LCX', 'RCA'].includes(k)) {
      const t = el('label', 'tl-tick ex'); const c = el('input'); c.type = 'checkbox'; c.id = 'x-' + k; t.append(c, el('span', '', 'Leave out: proximal to a bypass graft')); t.hidden = true; row.append(t);
      c.addEventListener('change', () => { F.excluded[k] = c.checked; update(); });
    }
    if (k === 'GRAFT') { const box = el('div'); box.id = 'cr-grafts'; $('cr-vessels').append(row, box); }
    sel.addEventListener('change', () => { F.v[k] = sel.value === '' ? null : +sel.value; F.nonobs[k] = false; F.touched[k] = true; update(); });
    if (k !== 'GRAFT') $('cr-vessels').append(row);
  });
  MODS.forEach(([k, code, text]) => {
    const m = el('div', 'tl-m'), l = el('label', 'tl-tick'), c = el('input'); c.type = 'checkbox'; c.id = 'm-' + k;
    const sp = el('span'); sp.append(el('b', '', code), document.createTextNode('  ' + text)); l.append(c, sp);
    const s = el('p', 'tl-src'); s.id = 'ms-' + k; m.append(l, s); $('cr-mods').append(m);
    c.addEventListener('change', () => { F[k] = c.checked; if (k === 's') pickP(); update(); });
    if (k === 'g') { const t = el('label', 'tl-tick'), b = el('input'); b.type = 'checkbox'; b.id = 'g-ok'; t.id = 'g-okrow'; t.hidden = true; t.style.margin = '8px 0 0 30px'; t.append(b, el('span', '', 'The native stenoses kept above are not bypassed by a patent graft')); m.append(t); b.addEventListener('change', () => { F.gOK = b.checked; update(); }); }
  });

  const clip = s => s.length > 170 ? s.slice(0, 167) + '...' : s;
  const quote = a => a && a.length ? 'Read from: ' + clip(a.join(' ')) : '';

  // one row for each graft that was read
  function graftRows() {
    $('cr-grafts').replaceChildren(...R.grafts.map((g, i) => {
      const row = el('div', 'tl-v'), lab = el('label', '', g.name), sel = el('select'); sel.id = 'gr-' + i; lab.htmlFor = sel.id;
      [['', 'Not stated, please choose'], [0, 'Patent, no stenosis']].concat(C.GRADE.map((x, j) => [j, x]).slice(1)).forEach(([v, t]) => { const o = el('option', '', t); o.value = v; sel.append(o); });
      sel.value = F.grafts[i] === null ? '' : F.grafts[i]; row.classList.toggle('flag', F.grafts[i] === null);
      sel.addEventListener('change', () => { F.grafts[i] = sel.value === '' ? null : +sel.value; row.classList.toggle('flag', sel.value === ''); syncGraft(); update(); });
      row.append(lab, sel, el('p', 'tl-src', g.src ? 'Read from: ' + clip(g.src) : '')); return row;
    }));
    $('v-GRAFT').hidden = R.grafts.length > 0;
  }
  function syncGraft() {
    if (!R.grafts.length) return; let w = null, n = '';
    F.grafts.forEach((c, i) => { if (c !== null && (w === null || c > w)) { w = c; n = R.grafts[i].name; } });
    F.v.GRAFT = w; F.graftName = n;
  }

  function read() {
    const text = $('cr-text').value, w = $('cr-phi'); w.hidden = true;
    if (!text.trim()) { w.textContent = 'Paste the findings first.'; w.hidden = false; return; }
    const hits = C.findPHI(text);
    if (hits.length) { reset(); w.textContent = 'This looks like it contains ' + hits.join(', ') + '. Remove it and try again.'; w.hidden = false; $('cr-text').focus(); return; }
    if (!$('cr-ack').checked) { reset(); w.textContent = 'Please confirm that you have removed all patient information, then try again.'; w.hidden = false; $('cr-ack').focus(); return; }
    R = C.parse(text); edited = false; $('cr-segs').querySelectorAll('input').forEach(c => { c.checked = false; });
    F = { v: {}, excluded: {}, nonobs: {}, touched: {}, plaque: R.plaque, n: R.n, hrp: R.hrpSame || R.hrpStated, s: R.s, g: R.g, e: R.e, cac: R.cac, sis: R.sis, ffr: R.ffr, p: null, pBy: '', i: null };
    C.VESSELS.forEach(k => { F.v[k] = R.v[k].cat; F.nonobs[k] = R.v[k].nonobs && R.v[k].cat === null; });
    F.excluded = Object.fromEntries(Object.keys(R.bypassed).map(k => [k, true])); F.grafts = R.grafts.map(g => g.cat); syncGraft(); graftRows();
    pickP(); F.i = C.iFromFFR(F.ffr) || R.ffrQual || R.ctp || '';
    $('cr-check').hidden = false; $('cr-impwrap').hidden = false; update();
  }
  function pickP() {
    const o = C.plaqueMethods({ pStated: R.pStated, cac: F.cac, sis: F.sis, visual: R.visual, s: F.s });
    F.p = o.length ? o[0][0] : null; F.pBy = o.length ? o[0][1] : '';
    F.pAll = o; F.pHigh = o.length ? Math.max(...o.map(x => x[0])) : null;
  }

  function impression(s) {
    const lines = [], L = k => C.NAMES[k];
    const seg = k => { const q = R.v[k]; return (F.touched[k] || !q.seg || /diagonal|marginal|D\d|OM|PDA|posterior|PL/i.test(q.seg) ? '' : q.seg + ' ') + L(k); };
    const g = ['no', 'minimal (1-24%)', 'mild (25-49%)', 'moderate (50-69%)', 'severe (70-99%)', 'total occlusion'];
    const by = {}; C.VESSELS.forEach(k => { if (k === 'GRAFT' && R.grafts.length) return; if (!F.excluded[k] && F.v[k] > 0) (by[F.v[k]] = by[F.v[k]] || []).push(seg(k)); });
    F.grafts.forEach((c, i) => { if (c > 0) (by[c] = by[c] || []).push(R.grafts[i].name); });
    const join = a => a.length > 2 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a.join(' and ');
    const st = Object.keys(by).sort((a, b) => b - a).map(c => c === '5' ? 'total occlusion of the ' + join(by[c]) : g[c] + ' stenosis in the ' + join(by[c]));
    const cap = t => t.charAt(0).toUpperCase() + t.slice(1);
    lines.push('CAD-RADS ' + s.code + '.');
    if (st.length) lines.push(cap(st.join('; ')) + '.');
    else if (s.cat === '0') lines.push('No coronary plaque or stenosis.');
    else if (s.cat !== 'N') lines.push(F.g ? 'No stenosis in the grafts or in the native segments that count.' : 'Coronary plaque without stenosis.');
    const open = R.grafts.filter((g, i) => F.grafts[i] === 0).map(g => g.name); if (open.length) lines.push(join(open) + (open.length > 1 ? ' are' : ' is') + ' patent.');
    const left = ['LM', 'LAD', 'LCX', 'RCA'].filter(k => F.excluded[k] && F.v[k] > 0);
    if (left.length) lines.push(cap(join(left.map(k => (F.v[k] === 5 ? 'occlusion' : GN[F.v[k]] + ' stenosis') + ' of the native ' + L(k)))) + (left.length > 1 ? ' are' : ' is') + ' proximal to the bypass grafts and not counted in the score.');
    if (F.n) lines.push(s.cat === 'N' ? 'One or more coronary segments are non-diagnostic, and obstructive disease cannot be excluded.' : 'One or more coronary segments are non-diagnostic.');
    if (F.plaque && +F.p) lines.push(['', 'Mild', 'Moderate', 'Severe', 'Extensive'][F.p] + ' overall plaque burden (P' + F.p + (F.s && F.sis ? ', segment involvement score ' + F.sis : '') + ')' + (F.cac > 0 && !F.s ? ', calcium score ' + F.cac : '') + '.');
    if (F.hrp) lines.push('High-risk plaque features' + (R.hrp.length ? ': ' + join(R.hrp) : '') + '.');
    if (F.i) lines.push((F.ffr ? 'Lesion-specific CT-FFR ' + (+F.ffr).toFixed(2) + ', ' : 'CT ischemia testing ') + { '+': F.ffr ? 'consistent with ischemia.' : 'is positive for ischemia.', '-': F.ffr ? 'without evidence of lesion-specific ischemia.' : 'is negative for ischemia.', '±': F.ffr ? 'borderline.' : 'is borderline.' }[F.i]);
    if (F.s) lines.push('Coronary stent present.'); if (F.g && !R.grafts.length) lines.push('Bypass graft present.');
    if (F.e) lines.push(R.eWhat.length ? cap(join(R.eWhat)) + ' (modifier E).' : 'Non-atherosclerotic coronary abnormality (modifier E).');
    const a = C.advice(s.cat, +F.p || 0, F.i, $('cr-setting').value); if (a) lines.push(a);
    return lines.join('\n');
  }

  function update() {
    const s = C.score(F), todo = []; last = s;
    C.VESSELS.forEach(k => {
      const row = $('v-' + k), q = R.v[k], main = !['RI', 'GRAFT'].includes(k), blank = F.v[k] === null && !F.excluded[k];
      $('g-' + k).value = F.v[k] === null ? '' : F.v[k];
      if (main) $('g-' + k).options[0].textContent = F.excluded[k] ? 'Not stated' : 'Not stated, please choose';
      const why = row.querySelector('.why');
      why.textContent = F.touched[k] ? '' : F.excluded[k] && R.bypassed[k] ? 'Left out, proximal to ' + R.bypassed[k] + '.' : F.nonobs[k] ? 'The text only rules out a significant stenosis. Choose the grade.' : main && blank ? 'Not found in the text.' : q.note || '';
      row.querySelector('.tl-src:not(.why)').textContent = !F.touched[k] && q.src ? 'Read from: ' + clip(q.src) : '';
      row.classList.toggle('flag', !F.touched[k] && !F.excluded[k] && ((main && blank) || !!(q.note && !/counts as/.test(q.note))));
      const ex = row.querySelector('.ex'); if (ex) { ex.hidden = !F.g; if (!F.g) F.excluded[k] = false; $('x-' + k).checked = !!F.excluded[k]; }
    });
    MODS.forEach(([k]) => { $('m-' + k).checked = !!F[k]; $('ms-' + k).textContent = quote(R.src[k]); });
    $('cr-cac').value = F.cac ?? ''; $('cr-sis').value = F.sis ?? ''; $('cr-ffr').value = F.ffr ?? ''; $('cr-p').value = F.p || ''; $('cr-i').value = F.i || ''; $('cr-plaque').checked = F.plaque;
    $('cr-psrc').textContent = F.p && F.pBy ? 'P' + F.p + ' from ' + F.pBy + '.' : '';
    $('cr-isrc').textContent = quote(R.src.ffr || R.src.ctp);

    // what still needs a look
    if (s.needGrade || s.vague && s.vague.length) todo.push('Only "no significant stenosis" or similar is stated for the ' + s.vague.map(k => C.NAMES[k]).join(', ') + '. Choose the grade.');
    const missing = s.miss.filter(k => !F.nonobs[k]); if (missing.length) todo.push('Nothing was found for the ' + missing.map(k => C.NAMES[k]).join(', ') + '. Check before you copy.');
    const cp = F.s ? C.pFromCAC(F.cac) : null;
    if (s.needP) todo.push(F.s ? 'Stent present, so the calcium score is not used for plaque burden. Count the segments with plaque below, or choose P1 to P4 by eye.' : 'Plaque is present but its amount is not stated. Choose P1 to P4.');
    else if (cp && F.pBy) todo.push('Stent present: P' + F.p + ' comes from ' + F.pBy + '. The calcium score alone would give P' + cp + '.');
    C.VESSELS.forEach(k => { const q = R.v[k]; if (q.note && !F.touched[k] && !F.excluded[k] && F.v[k] !== null && !/counts as/.test(q.note)) todo.push(C.NAMES[k] + ': ' + q.note + '.'); });
    if (F.pAll && F.pBy && new Set(F.pAll.map(x => x[0])).size > 1) todo.push('Plaque methods disagree: ' + F.pAll.map(x => 'P' + x[0] + ' by ' + x[1]).join(', ') + '. Using P' + F.p + '.');
    if (R.hrpStated && !R.hrpSame && F.hrp && R.hrp.length < 2) todo.push('High-risk plaque is stated without two named features. Confirm HRP.');
    if (!F.hrp && R.hrp.length) todo.push(R.hrp.length === 1 ? 'One high-risk feature was found (' + R.hrp[0] + '). HRP needs two.' : 'High-risk features are in different vessels. Add HRP only if two are in the same plaque.');
    if (F.ffr !== null && F.ffr !== '' && R.ffr !== null) todo.push((R.ffrAll.length > 1 ? 'CT-FFR values found: ' + R.ffrAll.join(', ') + '. The lowest was used. Confirm it' : 'CT-FFR ' + (+F.ffr).toFixed(2) + ': confirm this') + ' is the lesion-specific value, not the distal vessel value.');
    const native = F.g && !F.gOK && !R.grafts.some(g => g.to.length) && ['LM', 'LAD', 'LCX', 'RCA'].some(k => F.v[k] >= 3 && !F.excluded[k]);
    if (native) todo.push('It is not clear which vessels are grafted. Leave out any native stenosis proximal to a graft, or tick the box under G to keep them.');
    const lo = ['LM', 'LAD', 'LCX', 'RCA'].filter(k => F.excluded[k] && F.v[k] > 0);
    if (lo.length) todo.push('Left out as proximal to a graft: ' + lo.map(k => C.NAMES[k] + ' (' + GN[F.v[k]] + ')').join(', ') + '. Untick below if a lesion lies beyond the graft.');
    if (F.grafts.includes(null)) todo.push('The state of the ' + R.grafts.filter((g, i) => F.grafts[i] === null).map(g => g.name).join(', ') + ' was not read. Choose it.');
    $('g-okrow').hidden = !F.g || R.grafts.some(g => g.to.length); $('g-ok').checked = !!F.gOK;
    if (R.noPlaque && R.plaque) todo.push('The text says both that there is plaque and that there is none. Check plaque.');
    if (R.ignored.length) todo.push('A stenosis could not be matched to a vessel: "' + clip(R.ignored[0]) + '"');
    R.notes.forEach(n => todo.push(n));
    const ul = $('cr-todo'); ul.replaceChildren(...todo.map(t => el('li', '', t)));

    const ready = !!s.code && !s.needP && !native && !F.grafts.includes(null), code = $('cr-code');
    code.textContent = s.code ? 'CAD-RADS ' + s.code : 'Needs your input'; code.classList.toggle('idle', !s.code);
    $('cr-copy').disabled = $('cr-copyi').disabled = !ready;
    $('cr-why').replaceChildren(...s.why.map(t => el('li', '', t)));
    if (!edited) $('cr-imp').value = ready ? impression(s) : '';
  }
  function reset() { R = F = last = null; $('cr-check').hidden = $('cr-impwrap').hidden = true; $('cr-code').textContent = 'Waiting for findings'; $('cr-code').classList.add('idle'); $('cr-todo').replaceChildren(); $('cr-copy').disabled = $('cr-copyi').disabled = true; $('cr-imp').value = ''; }

  const num = v => v === '' || isNaN(+v) ? null : +v;
  $('cr-read').addEventListener('click', read);
  $('cr-text').addEventListener('input', () => { if (R) reset(); $('cr-phi').hidden = true; });
  // every newly pasted report needs its own confirmation
  $('cr-text').addEventListener('paste', () => { $('cr-ack').checked = false; });
  $('cr-ex').addEventListener('click', () => { $('cr-text').value = EX; $('cr-ack').checked = true; read(); });
  $('cr-clear').addEventListener('click', () => { $('cr-text').value = ''; $('cr-ack').checked = false; $('cr-phi').hidden = true; reset(); });
  $('cr-cac').addEventListener('change', e => { F.cac = num(e.target.value); if (F.cac > 0) F.plaque = true; pickP(); update(); });
  $('cr-sis').addEventListener('change', e => { F.sis = num(e.target.value); if (F.sis > 0) F.plaque = true; pickP(); update(); });
  // segment counter fills the SIS
  const SEG = ['Left main', 'Proximal LAD', 'Mid LAD', 'Distal LAD', 'D1', 'D2', 'Proximal LCx', 'Mid or distal LCx', 'OM1', 'OM2', 'Ramus', 'Proximal RCA', 'Mid RCA', 'Distal RCA', 'PDA', 'PL branch'];
  SEG.forEach(n => { const l = el('label', 'tl-tick'), c = el('input'); c.type = 'checkbox'; l.append(c, el('span', '', n)); $('cr-segs').append(l); });
  $('cr-segs').addEventListener('change', () => { const n = $('cr-segs').querySelectorAll('input:checked').length; F.sis = n || null; if (n) F.plaque = true; pickP(); update(); });
  $('cr-p').addEventListener('change', e => { F.p = e.target.value === 'omit' ? 'omit' : +e.target.value || null; F.pBy = ''; update(); });
  $('cr-plaque').addEventListener('change', e => { F.plaque = e.target.checked; update(); });
  $('cr-ffr').addEventListener('change', e => { F.ffr = num(e.target.value); F.i = C.iFromFFR(F.ffr) || ''; update(); });
  $('cr-i').addEventListener('change', e => { F.i = e.target.value; update(); });
  $('cr-setting').addEventListener('change', () => { edited = false; if (F) update(); });
  $('cr-imp').addEventListener('input', () => { edited = true; });
  document.querySelector('.tl-check').addEventListener('change', () => { if (edited) { edited = false; update(); } });
  $('cr-copy').addEventListener('click', e => copy(e.target, 'CAD-RADS ' + last.code));
  $('cr-copyi').addEventListener('click', e => copy(e.target, $('cr-imp').value));
  reset();

  // ================= ECV =================
  let mode = 'mri'; const KEY = 'ecv-site-range';
  const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} } };
  const LAB = { mri: ['T1 values, ms', 'Before contrast', 'After contrast'], ct: ['Attenuation, HU', 'Before contrast', 'After contrast'], iodine: ['Iodine, mg/mL', '', 'Late phase'] };
  E.MRI.forEach(r => { const tr = el('tr'); [r.fs + ' T', r.v, r.q, r.n, r.m ? r.m.toFixed(1) + ' ± ' + r.sd.toFixed(1) : 'Median ' + r.med, r.m ? (r.m - 2 * r.sd).toFixed(1) + '-' + (r.m + 2 * r.sd).toFixed(1) : 'IQR ' + r.q1 + '-' + r.q3].forEach(x => tr.append(el('td', '', x))); $('ev-table').tBodies[0].append(tr); });

  const siteKey = () => $('ev-vendor').value + $('ev-fs').value;
  function fillRefs() {
    const fs = $('ev-fs').value, v = $('ev-vendor').value, sel = $('ev-ref'), own = store.get()[siteKey()]; sel.replaceChildren();
    const add = (val, t) => { const o = el('option', '', t); o.value = val; sel.append(o); };
    E.MRI.forEach((r, i) => { if (r.fs === fs && r.v === v) add(i, r.q + (r.m ? ', ' + r.m.toFixed(1) + ' ± ' + r.sd.toFixed(1) + '%' : ', median ' + r.med + '%')); });
    const has = sel.options.length > 0;
    if (!has) add('none', 'No published range for ' + v + ' at ' + fs + ' T in the SCMR table');
    add('own', "My own site's normal values" + (own ? ', ' + own.m + ' ± ' + own.s + '%' : ''));
    if (own) sel.value = 'own';
    $('ev-om').value = own ? own.m : ''; $('ev-os').value = own ? own.s : ''; ecv();
  }
  const val = id => num($(id).value);
  function ref() {
    if (mode !== 'mri') return null; const k = $('ev-ref').value;
    if (k === 'own') { const m = val('ev-om'), s = val('ev-os'); return m > 0 && s > 0 ? { m, sd: s, own: true } : null; }
    return E.MRI[k] || null;
  }
  function ecv() {
    $('ev-own').hidden = $('ev-ref').value !== 'own';
    const v = { m1: val('ev-m1'), m2: val('ev-m2'), b1: val('ev-b1'), b2: val('ev-b2'), h: val('ev-h') }, todo = [];
    const need = mode === 'iodine' ? ['m2', 'b2', 'h'] : ['m1', 'm2', 'b1', 'b2', 'h'], code = $('ev-code');
    const stop = msg => { code.textContent = msg; code.classList.add('idle'); $('ev-bar').hidden = $('ev-txtwrap').hidden = true; $('ev-line').textContent = ''; $('ev-copy').disabled = true; $('ev-todo').replaceChildren(...todo.map(t => el('li', '', t))); };
    if (need.some(k => v[k] === null)) return stop(need.every(k => v[k] === null) ? 'Waiting for values' : 'Fill in the remaining values');
    const h = E.hct(v.h); if (!(h > 0.1 && h < 0.75)) { todo.push('Hematocrit should be between 10 and 75%.'); return stop('Check the hematocrit'); }
    if (need.some(k => k !== 'm1' && k !== 'b1' && v[k] <= 0) || mode === 'mri' && need.some(k => v[k] <= 0)) return stop('Values must be above zero');
    let x;
    if (mode === 'mri') { if (v.m2 >= v.m1 || v.b2 >= v.b1) { todo.push('T1 after contrast should be shorter than before contrast.'); return stop('Check the T1 values'); } x = E.mri({ myoPre: v.m1, myoPost: v.m2, bloodPre: v.b1, bloodPost: v.b2, hct: v.h }); if (v.m1 < 600 || v.m1 > 1800 || v.b1 < 1000 || v.b1 > 2600) todo.push('A native T1 value is outside the usual range. Check that values are in ms and in the right box.'); if (v.b2 >= v.m2) todo.push('Post-contrast blood T1 is usually shorter than myocardial T1. Check the entries.'); }
    else if (mode === 'ct') { if (v.m2 <= v.m1 || v.b2 <= v.b1) { todo.push('HU after contrast should be higher than before contrast.'); return stop('Check the HU values'); } x = E.ct({ myoPre: v.m1, myoPost: v.m2, bloodPre: v.b1, bloodPost: v.b2, hct: v.h }); }
    else x = E.iodine({ myo: v.m2, blood: v.b2, hct: v.h });
    if (!(x.ecv > 5 && x.ecv <= 100)) { todo.push('The result would be ' + x.ecv.toFixed(1) + '%, which is not plausible.'); return stop('Check the values'); }
    if (x.ecv < 15 || x.ecv > 75) todo.push('This is an unusual ECV. Check the entries.');
    const e1 = x.ecv.toFixed(1), r = ref(), hp = (h * 100).toFixed(h * 1000 % 10 > .01 && h * 1000 % 10 < 9.99 ? 1 : 0);
    code.textContent = 'ECV ' + e1 + '%'; code.classList.remove('idle');
    let line = '', txt = 'Myocardial extracellular volume (ECV) is ' + e1 + '% (' + { mri: 'T1 mapping', ct: 'CT, HU method', iodine: 'CT, iodine map' }[mode] + ', hematocrit ' + hp + '%).';
    let lo = null, hi = null;
    if (r && r.m) {
      lo = r.m - 2 * r.sd; hi = r.m + 2 * r.sd; const z = (x.ecv - r.m) / r.sd, zt = (z >= 0 ? '+' : '-') + Math.abs(z).toFixed(1);
      const st = x.ecv > hi ? 'above' : x.ecv < lo ? 'below' : 'within', where = r.own ? 'site normal values' : r.fs + ' T ' + r.v + ' ' + r.q.split(',')[0] + ', SCMR 2025';
      line = st.charAt(0).toUpperCase() + st.slice(1) + ' the normal range of ' + lo.toFixed(1) + '-' + hi.toFixed(1) + '%. Z-score ' + zt + '.';
      txt += ' This is ' + st + ' the normal range of ' + lo.toFixed(1) + '-' + hi.toFixed(1) + '% (' + where + '), Z-score ' + zt + '.';
      if (r.sd > 5) todo.push('This published range is very wide (SD 5.9%), so a normal result is less reassuring.');
    } else if (r) { lo = r.q1; hi = r.q3; line = 'Published median is ' + r.med + '% (IQR ' + r.q1 + '-' + r.q3 + '%). An IQR is narrower than a normal range, so no Z-score is given.'; txt += ' Published median for 3 T Siemens MOLLI is ' + r.med + '% (IQR ' + r.q1 + '-' + r.q3 + '%).'; }
    else if (mode === 'mri') { const p = E.POOL[$('ev-fs').value]; line = 'For context, the pooled mean in healthy adults at ' + $('ev-fs').value + ' T is ' + p.mean + '%.'; todo.push("No matching normal range. Choose your own site's values to get a range and Z-score."); }
    else { line = 'For context, the pooled mean CT ECV in healthy adults is ' + E.CT.mean + '% (95% CI ' + E.CT.ci[0] + '-' + E.CT.ci[1] + '%). This varies widely between protocols and is not a normal range.'; }
    $('ev-line').textContent = line; $('ev-todo').replaceChildren(...todo.map(t => el('li', '', t)));
    const bar = $('ev-bar'); bar.hidden = lo === null;
    if (lo !== null) { const a = Math.min(10, x.ecv - 3), b = Math.max(50, x.ecv + 5), pc = q => (100 * (q - a) / (b - a)) + '%'; const nb = bar.querySelector('.norm'); nb.style.left = pc(lo); nb.style.width = (100 * (hi - lo) / (b - a)) + '%'; bar.querySelector('.dot').style.left = pc(x.ecv); $('ev-lo').style.left = pc(lo); $('ev-hi').style.left = pc(hi); $('ev-lo').textContent = (+lo).toFixed(1) + '%'; $('ev-hi').textContent = (+hi).toFixed(1) + '%'; }
    $('ev-txtwrap').hidden = false; $('ev-txt').value = txt; $('ev-copy').disabled = false;
  }
  document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => {
    if (mode === b.dataset.mode) return; mode = b.dataset.mode;
    document.querySelectorAll('[data-mode]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    document.querySelector('[data-for=mri]').hidden = mode !== 'mri';
    $('ev-mh').textContent = LAB[mode][0]; $('ev-c1').textContent = LAB[mode][1]; $('ev-c2').textContent = LAB[mode][2];
    ['ev-m1', 'ev-b1'].forEach(i => { $(i).closest('td').hidden = mode === 'iodine'; }); $('ev-c1').hidden = mode === 'iodine';
    ['m1', 'm2', 'b1', 'b2'].forEach(k => { $('ev-' + k).value = ''; }); ecv();
  }));
  ['ev-fs', 'ev-vendor'].forEach(i => $(i).addEventListener('change', fillRefs)); $('ev-ref').addEventListener('change', ecv);
  ['ev-om', 'ev-os'].forEach(i => $(i).addEventListener('input', () => { const m = val('ev-om'), s = val('ev-os'), a = store.get(); if (m > 0 && s > 0) { a[siteKey()] = { m, s }; store.set(a); } ecv(); }));
  ['ev-m1', 'ev-m2', 'ev-b1', 'ev-b2', 'ev-h'].forEach(i => $(i).addEventListener('input', ecv));
  const EXV = { mri: [1010, 470, 1550, 330, 42], ct: [45, 78, 42, 108, 40], iodine: ['', 1.1, '', 2.3, 40] };
  $('ev-ex').addEventListener('click', () => { ['ev-m1', 'ev-m2', 'ev-b1', 'ev-b2', 'ev-h'].forEach((i, j) => { $(i).value = EXV[mode][j]; }); if (mode === 'mri') { $('ev-fs').value = '1.5'; $('ev-vendor').value = 'Siemens'; fillRefs(); } ecv(); });
  $('ev-clear').addEventListener('click', () => { ['ev-m1', 'ev-m2', 'ev-b1', 'ev-b2', 'ev-h'].forEach(i => { $(i).value = ''; }); ecv(); });
  $('ev-copy').addEventListener('click', e => copy(e.target, $('ev-txt').value));
  fillRefs();
})();
