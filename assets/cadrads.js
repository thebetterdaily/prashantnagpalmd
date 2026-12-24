/* CAD-RADS 2.0: reads pasted coronary CT findings, then applies fixed rules.
   Runs in the browser only. Nothing is sent anywhere.
   Rules: Cury RC et al. CAD-RADS 2.0, 2022. doi:10.1148/ryct.220183 */
(function (root) {
  'use strict';
  const VESSELS = ['LM', 'LAD', 'LCX', 'RCA', 'RI', 'GRAFT'];
  const NAMES = { LM: 'left main', LAD: 'LAD', LCX: 'LCx', RCA: 'RCA', RI: 'ramus', GRAFT: 'bypass graft' };
  const GRADE = ['No stenosis', 'Minimal (1-24%)', 'Mild (25-49%)', 'Moderate (50-69%)', 'Severe (70-99%)', 'Occluded (100%)'];

  // ---------- small helpers ----------
  const norm = s => s.replace(/\r/g, '').replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\u2264/g, '<=').replace(/\u2265/g, '>=')
    .replace(/\u00a0/g, ' ').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\bper ?cent\b/gi, '%').replace(/\s*(?:\u2192|=>|->)\s*/g, ' to ').replace(/\b([RL])-(PDA|PL[VB]?)\b/gi, '$1$2');
  function sentences(text) {
    const out = [];
    norm(text).split('\n').forEach((line, li) => {
      if (!line.trim()) { out.push({ t: '', li, blank: true }); return; }
      // full stop ends a sentence unless it sits inside a number
      line.split(/(?<=[^\d\s][.;!?])\s+|(?<=\d[.;])\s+(?=[A-Z])|(?<=;)\s*/).forEach(s => { if (s && s.trim()) out.push({ t: s.trim(), li }); });
    });
    return out;
  }
  const BREAK = /\b(?:but|however|although|though|otherwise|except|aside from|apart from)\b|;/gi;
  // is the text at idx inside the reach of a "no / without" earlier in the same clause?
  function negated(s, idx) {
    let start = 0, m; BREAK.lastIndex = 0;
    while ((m = BREAK.exec(s)) && m.index < idx) start = m.index + m[0].length;
    const before = s.slice(start, idx);
    const neg = [...before.matchAll(/\b(?:no(?! (?:more|greater|higher|worse) than)|without|absence of|absent|negative for|free of|not(?! (?:more|greater|exceeding))|nor|neither|excludes?|rules? out)\b/gi)].pop();
    if (!neg) return false;
    const between = before.slice(neg.index + neg[0].length);
    // "no stenosis, with moderate plaque": the negation has ended
    return !/\b(?:with|there (?:is|are)|shows?|demonstrates?|has|have|causing|resulting in|in the setting of|due to|secondary to)\b/i.test(between) && !/,\s*(?:mild|minimal|moderate|severe|calcified|mixed|non-?calcified|\d)/i.test(between);
  }

  const V_RE = [
    ['LM', /\bleft main(?:stem)?(?: coronary(?: artery)?)?\b|\bLMCA\b|\bLM\b/gi, 0],
    ['LAD', /\bleft anterior descending(?: coronary)?(?: artery)?\b|\bLAD\b/gi, 0],
    ['LAD', /\b(?:first |second |third )?diagonals?(?: branch(?:es)?)?\b|\bD[1-4]\b/gi, 1],
    ['LCX', /\b(?:left )?circumflex(?: coronary)?(?: artery)?\b|\bL?CX\b/gi, 0],
    ['LCX', /\b(?:first |second |third )?obtuse marginals?(?: branch(?:es)?)?\b|\bOM ?-?[1-4]?\b|\bLPDA\b|\bLPL[VB]?\b/gi, 1],
    ['RCA', /\bright coronary(?: artery)?\b|\bRCA\b/gi, 0],
    ['RCA', /\bposterior descending(?: artery)?\b|\bR?PDA\b|\bRPL\b|\bposterolateral(?: branch(?:es)?)?\b|\bposterior left ventricular(?: branch)?\b|\bR?PL[VB]\b|\bacute marginal\b/gi, 1],
    ['RI', /\bramus(?: intermedius| intermediate)?\b/gi, 0]
  ];
  const GRAFT_RE = /\b(?:LIMA|RIMA|SVG|vein grafts?|saphenous(?: vein)?(?: grafts?)?|bypass grafts?|arterial graft|radial (?:artery )?graft|internal (?:mammary|thoracic)(?: artery)? (?:graft|to)|jump graft|sequential graft|grafts?)\b/i;
  function vesselsIn(s) {
    const v = [];
    V_RE.forEach(([k, re, branch]) => { re.lastIndex = 0; let m; while ((m = re.exec(s))) v.push({ k, i: m.index, e: m.index + m[0].length, branch, txt: m[0] }); });
    v.sort((a, b) => a.i - b.i);
    // drop overlaps such as "circumflex" within "left circumflex"
    const out = []; v.forEach(x => { if (!out.length || x.i >= out[out.length - 1].e) out.push(x); });
    out.forEach(x => {
      const pre = s.slice(Math.max(0, x.i - 34), x.i);
      const m = pre.match(/\b((?:ostial|proximal|mid|middle|distal)(?:\s*(?:to|and|-|\/)\s*(?:mid|middle|distal))?)(?:[- ]?segment(?: of)?)?(?: (?:the|portion of the|of the))?\s*$/i);
      x.seg = m ? m[1].toLowerCase() : '';
      if (!x.seg) { const p = s.slice(x.e, x.e + 26).match(/^\s*[,(:-]?\s*((?:ostial|proximal|mid|distal))\b/i); if (p) x.seg = p[1].toLowerCase(); }
    });
    return out;
  }

  // ---------- bypass grafts ----------
  const CONDUIT = /\b(?:(?:free |left |right |in[- ]situ )*(?:LIMA|RIMA|LITA|RITA|internal (?:mammary|thoracic)(?: artery)?)|SVG|(?:reversed )?saphenous(?: vein)?|vein graft|radial(?: artery)?(?= ?(?:graft|to\b|-))|RAG?(?= graft)|arterial graft|jump graft|bypass graft|graft(?= (?:to|supplying)\b))s?(?:\s*(?:bypass )?(?:grafts?|conduit|bypass))?\b/gi;
  const LINK = /^\s*(?:\(|(?:is )?(?:anastomosed |going |running |extending |attached |inserting )?(?:to|onto|into|supplying)\b|[-\/:])\s*(?:the\s+)?(?:(?:ostial|proximal|mid|middle|distal|large|small|first|second|third|a)[\s-]+)*$/i;
  const NEXT_TARGET = /^\s*(?:,|and|&|\/|-|then|,\s*and|and then|to|sequentially to)\s*(?:to\s+)?(?:the\s+)?(?:(?:ostial|proximal|mid|distal|first|second|third)\s+)*$/i;
  // "proximal to the graft" is a place on the native vessel, not a graft
  const PLACE = /\b(proximal|upstream|distal|beyond|downstream|past)(?:ly)?\s*(?:to|of|from)?\s*(?:the\s+)?(?:(?:patent|bypass|graft|LIMA|RIMA|SVG|vein|its|their|site|of|coronary|distal|respective)\s+)*(?:grafts?(?:\s+(?:anastomos[ie]s|insertion|touch-?down)(?:\s+sites?)?)?|anastomos[ie]s|insertion(?: sites?)?|touch-?down|bypass(?:es)?|LIMA|RIMA|SVG)\b/gi;
  const kindOf = x => /LIMA|LITA|left internal/i.test(x) ? 'LIMA' : /RIMA|RITA|right internal/i.test(x) ? 'RIMA' : /internal/i.test(x) ? 'IMA' : /SVG|saphen|vein/i.test(x) ? 'SVG' : /radial|\bRA/i.test(x) ? 'Radial graft' : 'Graft';
  function graftsIn(s) {
    const places = []; let m, masked = s;
    PLACE.lastIndex = 0;
    while ((m = PLACE.exec(s))) { places.push({ i: m.index, e: PLACE.lastIndex, beyond: /distal|beyond|downstream|past/i.test(m[1]) }); }
    places.forEach(p => { masked = masked.slice(0, p.i) + ' '.repeat(p.e - p.i) + masked.slice(p.e); });
    const all = vesselsIn(masked), units = [], used = new Set();
    if (/aort\w* (?:valve |root )?graft|endograft|stent[- ]?graft/i.test(s)) return { units, native: all, places };
    CONDUIT.lastIndex = 0; const cs = [];
    while ((m = CONDUIT.exec(masked))) cs.push({ i: m.index, e: CONDUIT.lastIndex, txt: m[0] });
    cs.forEach((c, j) => {
      const u = { i: c.i, e: c.e, kind: kindOf(c.txt), to: [], plural: /grafts$|SVGs|LIMAs/i.test(c.txt) }, end = j + 1 < cs.length ? cs[j + 1].i : s.length;
      const after = all.filter(v => v.i >= c.e && v.e <= end); let prev = c.e;
      for (let n = 0; n < after.length; n++) {
        const gap = masked.slice(prev, after[n].i);
        if (!(n === 0 ? LINK : NEXT_TARGET).test(gap) || /native/i.test(gap)) break;
        // "LIMA to LAD and LCx has mild stenosis": a vessel that starts its own statement is not a target
        if (n > 0 && /^\s*(?:has|shows|demonstrates|is|contains|with)\b/i.test(masked.slice(after[n].e)) && !after[n].branch) break;
        u.to.push(after[n]); used.add(after[n]); prev = after[n].e; u.e = after[n].e;
        const tail = masked.slice(u.e).match(/^\)?\s*(?:bypass(?: graft)?|grafts?|vein graft)\b/i); if (tail) u.e += tail[0].length;
      }
      // "LAD graft", "OM1 vein graft"
      if (!u.to.length) { const b = all.filter(v => v.e <= c.i && /^\s*(?:bypass\s*)?$/i.test(masked.slice(v.e, c.i))).pop(); if (b) { u.to.push(b); used.add(b); u.i = b.i; } }
      units.push(u);
    });
    return { units, native: all.filter(v => !used.has(v)), places, masked };
  }
  const short = v => { const x = v.txt.replace(/\s+/g, ' '); return /anterior desc/i.test(x) ? 'LAD' : /circumflex/i.test(x) ? 'LCx' : /^right coronary/i.test(x) ? 'RCA' : /posterior desc/i.test(x) ? 'PDA' : /^(first|second|third) diag/i.test(x) ? 'D' + { f: 1, s: 2, t: 3 }[x[0].toLowerCase()] : /diag/i.test(x) ? 'diagonal' : /^(first|second|third) obt/i.test(x) ? 'OM' + { f: 1, s: 2, t: 3 }[x[0].toLowerCase()] : /obtuse/i.test(x) ? 'OM' : /postero/i.test(x) ? 'PL branch' : /ramus/i.test(x) ? 'ramus' : /^l?cx$/i.test(x) ? 'LCx' : x.toUpperCase(); };

  const catOf = p => p <= 0 ? 0 : p < 25 ? 1 : p < 50 ? 2 : p < 70 ? 3 : p < 100 ? 4 : 5;
  const W = { minimal: 1, minor: 1, mild: 2, moderate: 3, intermediate: 3, severe: 4, critical: 4, 'high-grade': 4, 'high grade': 4, subtotal: 4, 'sub-total': 4 };
  const STEN = '(?:re)?stenos(?:is|es|ed)|stenotic|narrow(?:ing|ed)|luminal (?:loss|reduction|compromise)|obstruction';
  const OTHER_ORGAN = /\b(?:aortic|mitral|tricuspid|pulmon\w+|valv\w+|carotid|renal|subclavian|spinal|foraminal|celiac|mesenteric|LVOT|outflow)\b/i;
  const NOT_STEN = /ejection|\bL?VEF\b|\bEF\b|percentile|R-?R\b|cardiac cycle|phase|gating|reconstruct|oxygen|probability|risk|regurgitant|volume change|\bECV\b/i;

  // every statement of stenosis in a sentence, with the grade it means
  function stenosesIn(s, hasVessel) {
    const out = []; let m;
    const add = (i, e, cat, raw, note) => { if (!out.some(o => i < o.e && e > o.i)) out.push({ i, e, cat, raw: raw.trim(), note: note || '' }); };
    const stenRe = new RegExp(STEN, 'i');
    const okNum = (i, e) => {
      const near = s.slice(Math.max(0, i - 60), e + 60);
      if (stenRe.test(near) || /occlu/i.test(near)) return true;
      return hasVessel && !NOT_STEN.test(s) && !/%\s*(?:of|calcified|non)/i.test(s.slice(i, e + 14));
    };
    const range = /(\d{1,3})\s*%?\s*(?:-|to)\s*(\d{1,3})\s*%/gi;
    while ((m = range.exec(s))) {
      if (!okNum(m.index, range.lastIndex)) continue;
      const a = +m[1], b = +m[2]; if (b > 100 || a > b) continue;
      if (negated(s, m.index)) { add(m.index, range.lastIndex, null, m[0], 'negated'); continue; }
      const ca = catOf(a), cb = catOf(b);
      // 0-24, 1-25, 25-50, 50-70, 70-99/100 are the usual ways of writing one band
      const band = (b === 25 && a < 25) ? 1 : (b === 50 && a >= 25) ? 2 : (b === 70 && a >= 50) ? 3 : (b === 100 && a >= 70) ? 4 : Math.max(ca, cb);
      const straddle = !((a <= 1 && b <= 25) || ca === band || (b === 25 || b === 50 || b === 70 || b === 100) && ca === band);
      add(m.index, range.lastIndex, band, m[0], straddle ? `${a}-${b}% spans two grades, higher one used` : b === 50 && a > 26 ? `${a}-${b}% touches the 50% cut-off, graded as mild` : b === 70 && a > 51 ? `${a}-${b}% touches the 70% cut-off, graded as moderate` : '');
    }
    const single = /(<=|>=|<|>|less than|greater than|more than|at least|over|up to|under)?\s*(?:or equal to\s*)?(?:approximately|approx\.?|about|~|around|estimated at)?\s*(\d{1,3})\s*%/gi;
    while ((m = single.exec(s))) {
      const i = m.index + m[0].search(/\S/), e = single.lastIndex, v = +m[2]; if (v > 100 || !okNum(i, e)) continue;
      const op = (m[1] || '').toLowerCase(), less = /^(<|less|under|up to)/.test(op) && op !== '<=', more = /^(>|greater|more|at least|over)/.test(op);
      if (negated(s, i)) { const c = catOf(v); add(i, e, null, m[0], more || !op ? 'nonobs' : 'negated'); if (c < 3 && out.length) out[out.length - 1].note = 'negated'; continue; }
      let cat = catOf(v), note = '';
      if (less || op === '<=') { cat = v <= 25 ? 1 : v <= 50 ? 2 : v <= 70 ? 3 : 4; if (v > 25) note = `"${m[0].trim()}" does not give a lower bound`; }
      else if (more) { if (v < 70 && !(v === 50 && false)) note = `"${m[0].trim()}" does not give an upper bound`; if (op === '>' && v === 99) cat = 4; }
      add(i, e, cat, m[0], note);
    }
    // "no stenosis" and "no significant stenosis"
    const no = new RegExp('\\b(?:no(?! (?:more|greater|higher|worse) than)|not|without|absence of|free of|negative for)\\s+((?:[a-z-]+[ ,/]+){0,7}?)(?:' + STEN + ')', 'gi');
    while ((m = no.exec(s))) {
      const mid = m[1].toLowerCase();
      if (/\b(?:with|causing|but|has|and mild|and moderate)\b/.test(mid)) continue;
      const vague = /signific|obstruct|flow|hemodynam|haemodynam|high|severe|moderate|appreciable|critical|limiting/.test(mid);
      add(m.index, no.lastIndex, vague ? null : 0, m[0], vague ? 'nonobs' : '');
    }
    const word = new RegExp('\\b(minimal|minor|mild|moderate|intermediate|severe|critical|high[- ]grade|sub-?total)(?:ly)?(?:\\s*(?:to|-|\\/)\\s*(mild|moderate|severe)(?:ly)?)?\\s+(?:\\([^)]*\\)\\s*)?((?:[a-z-]+[ ,]+){0,4}?)(?:' + STEN + ')', 'gi');
    while ((m = word.exec(s))) {
      const mid = m[3].toLowerCase();
      if (/plaque|calcif|\b(?:with|without|no|causing|and|or)\b/.test(mid)) { word.lastIndex = m.index + m[1].length; continue; }
      const a = W[m[1].toLowerCase()], b = m[2] ? W[m[2].toLowerCase()] : a;
      if (negated(s, m.index)) { add(m.index, word.lastIndex, null, m[0], a >= 3 ? 'nonobs' : 'negated'); continue; }
      // the same lesion given in words and in numbers: keep the numbers
      const num = out.find(o => o.cat !== null && /%/.test(o.raw) && Math.abs(o.i - word.lastIndex) < 26 && o.i >= m.index);
      if (num) { if (num.cat !== Math.max(a, b) && !num.note) num.note = `"${m[1]}" and "${num.raw}" are different grades, the percentage was used`; continue; }
      add(m.index, word.lastIndex, Math.max(a, b), m[0], a !== b ? `"${m[1]} to ${m[2]}" spans two grades, higher one used` : '');
    }
    const occ = /\b(?:chronic(?:ally)? )?(?:total(?:ly)? |complete(?:ly)? )?(?:occluded|occlusion)\b|\bCTO\b/gi;
    while ((m = occ.exec(s))) {
      if (/sub-?total(?:ly)?\s*$/i.test(s.slice(0, m.index))) { add(m.index, occ.lastIndex, 4, 'subtotal occlusion', ''); continue; }
      if (/appendage|vein(?!\s+graft)|side ?branch|balloon/i.test(s) && !hasVessel) continue;
      if (negated(s, m.index)) continue;
      const near = out.find(o => o.cat !== null && Math.abs(o.i - m.index) < 30 && o.cat === 5); if (near) continue;
      add(m.index, occ.lastIndex, 5, m[0], '');
    }
    // aortic stenosis and the like are not coronary
    return out.filter(x => !OTHER_ORGAN.test(s.slice(Math.max(0, x.i - 16), x.e + 24))).sort((a, b) => a.i - b.i);
  }

  const LIST_GAP = /^[\s,/&]*(?:and|or|as well as)?[\s,]*(?:the\s+)?(?:(?:ostial|proximal|mid|middle|distal|to|and|native|segments?|of|vessels?|branch(?:es)?)[\s,/-]*)*(?:the\s+)?$/i;
  function vesselsFor(st, vs, s) {
    const within = vs.filter(v => v.i >= st.i && v.e <= st.e); if (within.length) return within;
    const next = vs.filter(v => v.i >= st.e), prev = vs.filter(v => v.e <= st.i);
    const grow = (list, dir) => { const g = [list[0]]; for (let j = 1; j < list.length; j++) { const a = dir > 0 ? list[j - 1] : list[j], b = dir > 0 ? list[j] : list[j - 1]; if (LIST_GAP.test(s.slice(a.e, b.i))) g.push(list[j]); else break; } return g; };
    if (next.length) {
      const gap = s.slice(st.e, next[0].i);
      if (next[0].unit && /^\s*(?:the\s+)?(?:native\s+)?$/i.test(gap)) return grow(next, 1); // "patent LIMA to LAD", "occluded SVG"
      const linked = /^[^,;.%]{0,70}\b(?:of|in|within|at|involving|along|affecting|throughout)\b[^,;.%]{0,40}$/i.test(gap);
      if (linked || !prev.length) return grow(next, 1);
    }
    return prev.length ? grow(prev.slice().reverse(), -1) : [];
  }

  // ---------- possible identifiers ----------
  function findPHI(text) {
    const hits = [], t = norm(text);
    [['a medical record number', /\b(?:MRN|medical record(?: number| no\.?)?|EMPI)\b/i], ['a date of birth', /\b(?:DOB|date of birth|born on)\b/i],
     ['an accession number', /\baccession\b/i], ['a patient name', /\b(?:patient(?:'s)? name|name:|pt name)\b|\b(?:Mr|Mrs|Ms)\.? [A-Z][a-z]+/],
     ['a date', /\b(?:0?[1-9]|1[0-2])[\/-](?:0?[1-9]|[12]\d|3[01])[\/-](?:19|20)?\d{2}\b|\b(?:19|20)\d{2}-\d{2}-\d{2}\b|\b(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.? \d{1,2},? (?:19|20)\d{2}\b/],
     ['a phone number', /\b\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/], ['a long ID number', /\b\d{7,}\b/], ['a social security number', /\b\d{3}-\d{2}-\d{4}\b/]
    ].forEach(([n, re]) => { if (re.test(t)) hits.push(n); });
    return hits;
  }

  // ---------- reader ----------
  function parse(text) {
    const r = { v: {}, plaque: false, noPlaque: false, amount: {}, cac: null, sis: null, pStated: null, visual: null, n: false, hrp: [], hrpStated: false,
      grafts: [], graftAll: null, beyondClear: false, bypassed: {}, ffr: null, ctp: null, s: false, g: false, e: false, eWhat: [], notes: [], src: {}, ignored: [] };
    VESSELS.forEach(k => { r.v[k] = { cat: null, seg: '', src: '', note: '', nonobs: false, plaque: false, list: [] }; });
    let ctxG = null;
    const graftFor = (u) => {
      const name = u.kind + (u.to.length ? ' to ' + u.to.map(short).join(' and ') : '');
      let g = r.grafts.find(x => x.name === name);
      if (!g && !u.to.length) { const same = r.grafts.filter(x => x.kind === u.kind); if (same.length === 1) g = same[0]; else if (same.length) return null; }
      if (!g) { g = { name, kind: u.kind, to: u.to.map(v => ({ k: v.k, branch: v.branch, txt: short(v) })), cat: null, src: '', note: '', raw: '' }; r.grafts.push(g); }
      return g;
    };
    const hrpByVessel = {};
    const S = sentences(text); let ctx = null, sec = '', ffrVals = [], secLine = -1;
    const src = (k, s) => { (r.src[k] = r.src[k] || []).includes(s) || r.src[k].push(s); };

    S.forEach((o, idx) => {
      if (o.blank) { ctx = null; if (sec !== 'cac') sec = ''; return; }
      let s = o.t; const low = s.toLowerCase();
      const first = idx === 0 || S[idx - 1].li !== o.li;
      const G = graftsIn(s); let vs = G.native;

      // headings: "LAD:" sets the vessel for what follows on that line and below it
      const hd = s.match(/^[\s\-*•\d.)]*([^:]{2,60}):/);
      if (first || (hd && vesselsIn(hd[1]).length)) {
        ctxG = null;
        if (hd) {
          const hg = graftsIn(hd[1]), hv = hg.native, rest = s.slice(hd[0].length).replace(/\(.*?\)/g, '');
          sec = /calcium|agatston|\bCAC\b/i.test(hd[1]) ? 'cac' : /\bFFR|fractional flow/i.test(hd[1]) ? 'ffr' : /perfusion|\bCTP\b/i.test(hd[1]) ? 'ctp' : hv.length ? (sec === 'cac' && /^[\s\d.,;]*$/.test(rest) || sec === 'ffr' && /\d?\.\d/.test(rest) && !/%|plaque|stenos/i.test(rest) ? sec : '') : /total/i.test(hd[1]) && sec === 'cac' ? 'cac' : /graft/i.test(hd[1]) ? 'graft' : /lung|chest|mediast|bone|abdom|extra-?cardiac|non-?cardiac|aorta|valve|pericard|chamber|myocard|ventric|atri|technique|history|indication|comparison|impression|conclusion/i.test(hd[1]) ? 'other' : '';
          ctx = hv.length === 1 ? hv[0].k : (hv.length ? null : ctx && /plaque|stenosis|segment|proximal|mid|distal/i.test(hd[1]) ? ctx : null);
          if (hg.units.length || GRAFT_RE.test(hd[1])) { ctx = null; ctxG = hg.units.length === 1 ? hg.units[0] : 'any'; }
        } else {
          const lead = vs[0]; // "LAD - ..." or a line that opens with the vessel name
          if (lead && lead.i < 5 && !lead.branch) ctx = lead.k; else if (lead) ctx = null;
          else if (idx > 0 && !S[idx - 1].blank && /[.;]$/.test(S[idx - 1].t)) { ctx = null; if (sec === 'cac' && !/total|\d/i.test(s)) sec = ''; }
        }
      } else {
        const main = [...new Set(vs.filter(v => !v.branch).map(v => v.k))];
        if (main.length === 1) { ctx = main[0]; ctxG = null; } else if (main.length > 1) { ctx = null; ctxG = null; }
        if (G.units.length === 1 && !main.length) { ctxG = G.units[0]; ctx = null; } else if (G.units.length > 1) { ctxG = null; if (!main.length) ctx = null; }
      }
      const isFFR = /\bFFR|fractional flow reserve/i.test(s) || sec === 'ffr';
      const isCTP = /\bCTP\b|(?:CT|stress|rest)[^.]{0,20}perfusion|perfusion (?:defect|CT)/i.test(s) || sec === 'ctp';
      const isCAC = /calcium scor|agatston|\bCAC(?:S| score|\b)|\bCAC-?DRS\b/i.test(s) || sec === 'cac';
      // a sentence about another structure ends the vessel we were in
      const elsewhere = !vs.length && /\baort|valve|annul|pericard|appendage|pulmon|carotid|\brenal|iliac|hepatic|\blungs?\b|pleur|esophag|hernia|mediastin|vertebr/i.test(s) && !/coronar|in-stent|\bstent|graft|bypass/i.test(s);
      if (elsewhere) ctx = null;
      const coronary = vs.length > 0 || ctx !== null || ctxG !== null || /coronar|in-stent|\bstent|graft|bypass/i.test(s);
      const aorticOnly = /\baort|valv|annul|pericard|appendage|atrial|ventric|septal|pulmonary|carotid|renal|iliac|hepatic/i.test(s) && !coronary;

      // calcium score
      if (isCAC) {
        const t = s.replace(/(\d),(\d{3})\b/g, '$1$2').replace(/\d+(?:st|nd|rd|th)?\s*percentile|percentile[^.\d]*\d+(?:st|nd|rd|th)?/gi, ' ').replace(/\d+\s*%/g, ' ').replace(/\b[LDO]?M?[1-4]\b/g, ' ');
        const tot = t.match(/\btotal\b[^\d.]{0,45}(\d+(?:\.\d+)?)/i) || t.match(/(\d+(?:\.\d+)?)\s*(?:AU\b|agatston units?)?\s*(?:in )?total\b/i);
        const val = t.match(/(?:calcium scor\w*|agatston(?: (?:calcium )?scor\w*| units?)?|\bCACS?(?: score)?\b)[^\d.]{0,40}(\d+(?:\.\d+)?)/i);
        const zero = /(?:calcium score|agatston|cac)[^.]{0,25}\bzero\b|no (?:coronary (?:artery )?)?calci(?:um|fication)/i.test(t);
        if (tot) { r.cac = Math.round(+tot[1]); r.cacTot = true; src('cac', s); }
        else if (val && !r.cacTot && !vs.some(x => t.indexOf(x.txt) > -1 && t.indexOf(x.txt) < t.indexOf(val[1]))) { r.cac = Math.round(+val[1]); src('cac', s); }
        else if (zero && r.cac === null) { r.cac = 0; src('cac', s); }
        if (!/stenos|narrow|occlu|%/.test(low)) return;
      }
      const sis = s.match(/\b(?:segment(?:al)? involvement score|SIS)\b[^\d]{0,15}(\d{1,2})\b/i);
      if (sis) { r.sis = +sis[1]; src('sis', s); }

      // CT-FFR
      if (isFFR) {
        const t = s.replace(/(?:<=|>=|<|>|=\s*(?=0?\.8 )|less than|greater than|above|below|threshold[^.]{0,10}|cut-?off[^.]{0,10}|delta|Δ|gradient[^.]{0,12}|change of)\s*(?:or equal to\s*)?(?:0|1)?\.\d+/gi, ' ');
        const vals = [...t.matchAll(/(?:^|[^\d.])((?:0|1)?\.\d{1,2})(?!\d)/g)].map(m => +m[1]).filter(x => x >= 0.3 && x <= 1);
        if (vals.length) { ffrVals.push(...vals); src('ffr', s); }
        else if (/\bFFR|fractional flow/i.test(s)) {
          let q = null;
          if (/borderline|gr[ae]y[- ]zone|indeterminate/i.test(s)) q = '±';
          else { const pos = [...s.matchAll(/ischemi\w*|ischaemi\w*|hemodynamically significant|flow-limiting|abnormal|positive|reduced/gi)].find(m => !/positive remodel/i.test(s.slice(m.index, m.index + 18)));
            if (/\bnegative\b|\bnormal\b|non-?isch|not (?:hemodynamically )?significant/i.test(s) && !/abnormal/i.test(s)) q = '-'; else if (pos) q = negated(s, pos.index) ? '-' : '+'; }
          if (q && !/not (?:performed|sent|obtained|available)|pending|recommend|consider|could|may be|will be|suggest/i.test(s)) { r.ffrQual = q; src('ffr', s); }
        }
        if (!/stenos|narrow|occlu|plaque|stent|%/.test(low)) return;
      }
      if (isCTP && !/not performed|recommend|consider/i.test(s)) {
        const d = s.search(/reversible|inducible|ischemi|perfusion defect|perfusion abnormal|hypoperfus/i);
        let q = null;
        if (/borderline|equivocal/i.test(s)) q = '±';
        else if (d >= 0) q = negated(s, d) || /\bfixed\b/i.test(s) && !/\breversible\b/i.test(s) ? '-' : '+';
        else if (/normal|negative/i.test(s)) q = '-';
        if (q) { r.ctp = (r.ctp === '+' || q === '+') ? '+' : (r.ctp === '±' || q === '±') ? '±' : '-'; src('ctp', s); }
        if (!/stenos|narrow|occlu|plaque|stent/.test(low)) return;
      }

      // grafts, stents, exceptions
      const gm = s.match(GRAFT_RE);
      if (gm && !/aort\w* (?:valve |root )?graft|endograft|stent[- ]?graft/i.test(s) && !(/^grafts?$/i.test(gm[0]) && !coronary) && !negated(s, gm.index) && !/^\W*(?:bypass )?grafts?\s*:\s*(?:none|n\/a|no\b)/i.test(s)) { r.g = true; src('g', s); }
      else if (/\bCABG\b|coronary (?:artery )?bypass/i.test(s) && !negated(s, s.search(/\bCABG\b|coronary (?:artery )?bypass/i))) { r.g = true; src('g', s); }
      const sm = s.match(/\bstent(?:s|ed|ing)?\b|\bin-stent\b/i);
      if (sm && !/aort\w* stent|stent[- ]?graft|carotid stent|biliary/i.test(s) && !negated(s, sm.index)) { r.s = true; src('s', s); }
      if (coronary || /\bcoronar/i.test(s)) {
        [['dissection', /\bdissect\w+/i], ['anomalous origin', /\banomal(?:ous|y|ies)\b/i], ['aneurysm', /\b(?:pseudo)?aneurysm\w*|\bectasia\b/i], ['fistula', /\bfistula\w*/i], ['extrinsic compression', /\bextrinsic(?:ally)? compress\w*/i], ['vasculitis', /\bvasculitis\b/i], ['arteriovenous malformation', /\barterio-?venous malformation\b/i]].forEach(([n, re]) => {
          const m = s.match(re); if (!m || negated(s, m.index)) return;
          if (/aort|septal|ventric|atrial|sinus of valsalva|cerebr/i.test(s.slice(Math.max(0, m.index - 30), m.index + 30)) && !/coronar/i.test(s.slice(Math.max(0, m.index - 30), m.index + 40)) && n !== 'anomalous origin') return;
          if (n === 'aneurysm' && /ectasia/i.test(m[0])) { r.notes.push('Coronary ectasia is mentioned. Add E yourself if you consider it an exception.'); return; }
          r.e = true; if (!r.eWhat.includes(n)) r.eWhat.push(n); src('e', s);
        });
        const br = s.search(/myocardial bridg|intramyocardial course/i);
        if (br >= 0 && !negated(s, br)) r.notes.push('Myocardial bridging is mentioned. It is not on the CAD-RADS list of exceptions, so E was not added.');
      }

      // non-diagnostic segments
      const nd = s.match(/non-?\s?diagnostic|non-?evaluable|not (?:be )?(?:evaluable|evaluated|assessable|assessed|interpretable|interpreted|well (?:seen|assessed|visualized))|un-?interpretable|un-?evaluable|(?:cannot|unable to|not possible to) (?:be )?(?:exclude|evaluate|assess|interpret|grade)\w*/i);
      if (nd && coronary && !isFFR && !isCTP) {
        const small = /(?:<|less than|under)\s*(?:1\.5|2) ?mm|small[- ]caliber/i.test(s);
        if (small) r.notes.push('A small vessel (under 1.5 mm) was called non-diagnostic. CAD-RADS does not apply to those, so N was not added.');
        else if (!/\bno (?:segments? (?:is|are|were) )?non-?diagnostic/i.test(s)) { r.n = true; src('n', s); }
      } else if (/\blimited (?:evaluation|assessment)|motion artifact|blooming/i.test(s) && coronary && !r.n) r.notes.push('Artifact or limited evaluation is mentioned. Add N if a segment over 1.5 mm could not be read.');

      // high-risk plaque
      const hv = vs.length ? vs[0].k : ctx || '?';
      [['positive remodeling', /positive(?:ly)? remodel\w*|remodel(?:l)?ing index/i], ['low-attenuation plaque', /low[- ]attenuation|low[- ]density plaque/i], ['napkin-ring sign', /napkin[- ]?ring/i], ['spotty calcification', /spotty(?: \w+)? calcif\w*|spotty calcium/i]].forEach(([n, re]) => {
        const m = s.match(re); if (!m || negated(s, m.index)) return;
        (hrpByVessel[hv] = hrpByVessel[hv] || new Set()).add(n); if (!r.hrp.includes(n)) r.hrp.push(n); src('hrp', s);
      });
      const hr = s.match(/high[- ]risk plaque|vulnerable plaque|high[- ]risk features?|\bHRP\b/i);
      if (hr && !negated(s, hr.index)) { r.hrpStated = true; src('hrp', s); }

      // plaque burden in words, for the whole tree
      const pb = s.match(/\b(mild|minimal|moderate|severe|extensive)\s+(?:overall |total |coronary |amount of |atherosclerotic )*plaque burden/i) || s.match(/plaque burden[^.\d]{0,25}\b(mild|minimal|moderate|severe|extensive)\b/i);
      const wholeTree = !!pb && !vs.length && (!ctx || /overall|total|global/i.test(s));
      if (wholeTree) { r.plaque = true; r.pStated = { minimal: 1, mild: 1, moderate: 2, severe: 3, extensive: 4 }[pb[1].toLowerCase()]; src('p', s); }
      const pc = s.match(/\bP([1-4])\b/); if (pc && /plaque|cad-?rads/i.test(s)) { r.pStated = +pc[1]; src('p', s); }

      if (aorticOnly || sec === 'other' && !vs.length) return;
      if (sec === 'other' && !/stenos|plaque|occlu/i.test(s)) return;

      // plaque present in which vessels, and how much
      const pMatches = [...s.matchAll(/\bplaques?\b|atheroscl\w+|\bcalcifi(?:ed|cations?)\b|\batheroma\b/gi)];
      const pOn = pMatches.filter(m => !negated(s, m.index) && !/aort|valv|annul|pericard|node|granuloma/i.test(s.slice(Math.max(0, m.index - 28), m.index + 28)) );
      const targets = vs.length ? (ctx && vs.every(v => v.branch) ? [{ k: ctx }] : vs) : ctx ? [{ k: ctx }] : [];
      if (pOn.length && !coronary && !aorticOnly && sec !== 'other' && !/lung|pleur|liver|gallbl|spine|carotid|\baort|valv|annul|pericard/i.test(s)) { r.plaque = true; src('plaque', s); }
      if (pOn.length && coronary && !wholeTree) {
        r.plaque = true; src('plaque', s);
        const am = s.match(/\b(minimal|small|mild|moderate|severe|large|heavy|heavily|extensive|bulky)\s+(?:amounts? of |burden of |volume of )?(?:(?:focal|diffuse|scattered|eccentric|mixed|predominantly|partially|non-?calcified|calcified|soft|and|or|coronary|,)[\s,-]*){0,5}(?:plaques?|atheroscl\w+|calcifi\w+|atheroma)/i);
        targets.forEach(t => { if (r.v[t.k]) { r.v[t.k].plaque = true; if (am && !negated(s, am.index)) { const a = /minimal|small|mild/i.test(am[1]) ? 1 : /moderate/i.test(am[1]) ? 2 : 3; r.amount[t.k] = Math.max(r.amount[t.k] || 0, a); } } });
      }
      if (/\bno (?:evidence of )?(?:[a-z-]+ ){0,4}(?:plaque|atherosclero\w+)/i.test(s) && !pOn.length && !vs.length && !ctx) r.noPlaque = true;

      // stenosis
      const units = G.units.filter(u => u.to.length || !u.plural), hasV = targets.length > 0 || G.units.length > 0 || ctxG !== null;
      const st = stenosesIn(s, hasV);
      const beyondAt = i => { if (!G.places.length) return null; const near = G.places.slice().sort((x, y) => Math.abs(x.i - i) - Math.abs(y.i - i))[0]; return near.beyond; };
      const put = (k, c, x, seg) => {
        const q = r.v[k]; if (!q) return;
        q.list.push({ cat: c, nonobs: c === null && x.note === 'nonobs', note: x.note, raw: x.raw, seg: seg || '', src: s, beyond: beyondAt(x.i || 0) });
        if (c === null) { if (x.note === 'nonobs') { q.nonobs = true; if (!q.src) q.src = s; } return; }
        if (q.cat === null || c > q.cat) { q.cat = c; q.src = s; q.seg = seg || ''; q.note = x.note; q.raw = x.raw; }
      };
      const putG = (u, x) => { const g = u && graftFor(u); if (!g) { r.ignored.push(s); return; } if (x.cat === null) { if (x.note !== 'nonobs') return; if (g.cat === null) { g.nonobs = true; g.src = s; } return; } if (g.cat === null || x.cat > g.cat) { g.cat = x.cat; g.src = s; g.note = x.note || ''; g.raw = x.raw; } };
      units.forEach(u => { if (u.to.length) { const g = graftFor(u); if (g && !g.src) g.src = s; } });
      const allGrafts = /\b(?:all|both|the|three|four|two|bypass|coronary)\b[^.]{0,30}\bgrafts\b/i.test(s) && !units.length;
      const items = [...vs.map(v => Object.assign({}, v)), ...units.map(u => ({ i: u.i, e: u.e, unit: u, k: 'G' }))].sort((x, y) => x.i - y.i);
      st.forEach(x => {
        let hit = items.length ? vesselsFor(x, items, G.masked || s) : [];
        const gs = hit.filter(h => h.unit); hit = hit.filter(h => !h.unit);
        if (gs.length) gs.forEach(h => putG(h.unit, x));
        else if (!hit.length && !items.length && allGrafts) { r.graftAll = Math.max(r.graftAll || 0, x.cat || 0); return; }
        else if (!hit.length && !items.length && ctxG && ctxG !== 'any') { putG(ctxG, x); return; }
        else if (!hit.length && G.places.some(p => p.beyond) && !vs.length) { if (x.cat === 0) r.beyondClear = true; else if (x.cat) r.ignored.push(s); return; }
        if (gs.length && !hit.length) return;
        if (ctx && hit.length && hit.every(v => v.branch)) hit = [{ k: ctx, seg: hit[0].txt }];
        if (!hit.length && ctx) { const sg = s.slice(Math.max(0, x.i - 90)).match(/\b(ostial|proximal|mid|distal)\b/i); hit = [{ k: ctx, seg: sg ? sg[1].toLowerCase() : '' }]; }
        if (!hit.length) {
          if (x.cat === null || x.cat === 0) { if (/coronar/i.test(s)) r.allNo = x.cat === 0 ? 'none' : 'nonobs'; }
          else if (coronary) r.ignored.push(s);
          return;
        }
        hit.forEach(v => put(v.k, x.cat, x, v.seg));
      });
      // "normal", "patent", "unremarkable"
      const okRe = /\b(?:normal(?! (?:origin|course|caliber|variant))|unremarkable|(?:widely |fully )?patent|no (?:plaque|disease|atherosc\w+|significant abnormality)|free of disease)\b/i, ok = s.match(okRe);
      const fine = ok && !/\babnormal\b|\b(?:not|non-?|no longer) ?patent\b/i.test(s) ? { cat: 0, raw: '', note: '', i: ok.index, e: ok.index + ok[0].length } : null;
      if (fine) {
        if (allGrafts) { if (r.graftAll === null) r.graftAll = 0; }
        else if (units.length) { let h = vesselsFor(fine, items, G.masked || s).filter(x => x.unit); if (h.length) h.forEach(x => putG(x.unit, fine)); }
        else if (ctxG && ctxG !== 'any' && !vs.length && !G.places.length) putG(ctxG, fine);
        if (G.places.some(p => p.beyond) && !vs.length && !st.some(x => x.cat)) r.beyondClear = true;
        else if (!units.length && !st.length && targets.length && !pOn.length) targets.forEach(v => { if (r.v[v.k].cat === null) put(v.k, 0, fine, ''); });
      }
      if (/\b(?:not|non-?|no longer) ?patent\b/i.test(s) && units.length === 1) putG(units[0], { cat: 5, raw: 'not patent', note: '' });
      if (/\batretic\b|string sign/i.test(s) && units.length) r.notes.push('An atretic graft is mentioned. Check that graft and the native vessel behind it.');
      if (!st.length && /\b(?:normal coronary arteries|coronary arteries are normal|no (?:evidence of )?coronary artery disease)\b/i.test(s)) r.allNo = 'none';
    });

    // Grafts: only the graft itself and the native vessel from the anastomosis on are scored
    if (r.graftAll !== null) { r.grafts.forEach(g => { if (g.cat === null || r.graftAll > g.cat && r.graftAll > 0) { g.cat = r.graftAll; g.src = g.src || 'Stated for all grafts.'; } }); if (!r.grafts.length) r.v.GRAFT.cat = r.graftAll; }
    const to = k => r.grafts.filter(g => g.to.some(x => x.k === k && !(k === 'LAD' && x.branch)));
    ['LAD', 'LCX', 'RCA', 'RI'].forEach(k => {
      const gs = to(k).filter(g => g.cat !== null), q = r.v[k]; if (!gs.length) { if (to(k).length) (r.unread = r.unread || []).push(to(k)[0].name); return; } // a graft whose state is unknown protects nothing
      const past = q.list.filter(x => x.beyond === true || x.beyond === null && /distal/.test(x.seg)), before = q.list.filter(x => !past.includes(x));
      const worst = l => l.reduce((a, x) => x.cat !== null && (a === null || x.cat > a.cat) ? x : a, null), b = worst(before), p = worst(past);
      const by = gs.map(g => g.name).join(', ');
      if (p && p.cat > 0) { q.cat = p.cat; q.src = p.src; q.seg = p.seg; q.raw = p.raw; q.note = p.beyond === null ? 'taken as beyond the graft, so it counts' : p.note; q.nonobs = false; if (b && b.cat > 0) r.leftOut = (r.leftOut || []).concat([{ k, cat: b.cat, by }]); }
      else { r.bypassed[k] = by; q.nonobs = false; if (b) { q.cat = b.cat; q.src = b.src; q.seg = b.seg; q.note = b.note; } }
    });
    if (r.bypassed.LAD || to('LAD').some(g => g.cat !== null) ? to('LCX').some(g => g.cat !== null) : false) r.bypassed.LM = 'grafts to both the LAD and LCx';
    const cats = r.grafts.filter(g => g.cat !== null);
    if (cats.length) { const w = cats.reduce((a, g) => g.cat > a.cat ? g : a); r.v.GRAFT = Object.assign(r.v.GRAFT, { cat: w.cat, src: w.src, note: w.note }); }

    if (ffrVals.length) { r.ffr = Math.min(...ffrVals); r.ffrAll = [...new Set(ffrVals)]; }
    const singles = Object.values(hrpByVessel).some(x => x.size >= 2);
    r.hrpSame = singles;
    // fill in from "no stenosis" said once for the whole tree, and from plaque without a stated stenosis
    VESSELS.slice(0, 4).forEach(k => {
      const q = r.v[k];
      if (q.cat === null && r.allNo === 'none' && !q.nonobs) { q.cat = q.plaque ? 1 : 0; q.src = 'No stenosis stated for all coronary arteries.'; }
      else if (q.cat === null && r.allNo === 'nonobs') q.nonobs = true;
    });
    VESSELS.forEach(k => { const q = r.v[k]; if (q.cat === 0 && q.plaque) { q.cat = 1; q.note = 'Plaque without stenosis counts as CAD-RADS 1'; } });
    // stenosis is taken as atherosclerotic unless an exception (E) explains it
    if (r.cac > 0 || r.sis > 0 || (!r.e && VESSELS.some(k => r.v[k].cat > 0))) r.plaque = true;
    // visual plaque amount, only when the report states an amount
    const am = ['LAD', 'LCX', 'RCA', 'LM'].filter(k => r.amount[k]);
    const three = ['LAD', 'LCX', 'RCA'].filter(k => r.v[k].plaque);
    if (am.length && am.length >= three.length) {
      const cnt = l => ['LAD', 'LCX', 'RCA', 'LM'].filter(k => r.amount[k] >= l).length;
      r.visual = cnt(3) >= 2 ? 4 : cnt(3) === 1 ? 3 : cnt(2) >= 3 ? 3 : cnt(2) >= 1 ? 2 : cnt(1) >= 3 ? 2 : 1;
    }
    r.notes = [...new Set(r.notes)];
    return r;
  }

  const pFromCAC = c => c === null || c === '' || isNaN(c) || c <= 0 ? null : c <= 100 ? 1 : c <= 300 ? 2 : c < 1000 ? 3 : 4;
  const pFromSIS = n => n === null || n === '' || isNaN(n) || n <= 0 ? null : n <= 2 ? 1 : n <= 4 ? 2 : n <= 7 ? 3 : 4;
  const iFromFFR = f => f === null || f === '' || isNaN(f) ? null : f <= 0.75 ? '+' : f <= 0.80 ? '±' : '-';

  // P category: which methods apply, best first. With a stent the calcium score is not used, because stent metal
  // and the stented segment make it unreliable; segments with plaque or a visual grade decide instead.
  function plaqueMethods(o) {
    return [[o.pStated, 'stated in the report'], o.s ? null : [pFromCAC(o.cac), 'calcium score ' + o.cac], [pFromSIS(o.sis), 'SIS ' + o.sis], [o.visual, 'plaque amounts described']].filter(x => x && x[0]);
  }

  // ---------- rules ----------
  // f: {v:{LM:cat..}, excluded:{LAD:true}, plaque, p, n, hrp, i, s, g, e}
  function score(f) {
    const why = [], miss = [], use = k => f.excluded && f.excluded[k] ? null : f.v[k];
    const known = VESSELS.filter(k => use(k) !== null && use(k) !== undefined);
    let max = -1, top = [];
    known.forEach(k => { const c = use(k); if (c > max) { max = c; top = [k]; } else if (c === max) top.push(k); });
    VESSELS.slice(0, 4).forEach(k => { if (!(f.excluded && f.excluded[k]) && (f.v[k] === null || f.v[k] === undefined)) miss.push(k); });
    const vague = VESSELS.filter(k => f.nonobs && f.nonobs[k] && !(f.excluded && f.excluded[k]) && (f.v[k] === null || f.v[k] === undefined));
    if (max < 0 && !f.n && !vague.length) return { code: null, why, miss, max, top, vague };
    if (vague.length && max < 2 && !f.n) return { code: null, needGrade: true, why, miss, max, top, vague };
    let cat;
    const hasPlaque = f.plaque;
    if (max === 5) { cat = '5'; why.push(`Total occlusion of the ${top.map(k => k === 'GRAFT' && f.graftName || NAMES[k]).join(' and ')}: CAD-RADS 5.`); }
    else if (use('LM') >= 3) { cat = '4B'; why.push('Left main stenosis of 50% or more: CAD-RADS 4B.'); }
    else if (max === 4 && ['LAD', 'LCX', 'RCA'].every(k => use(k) === 4)) { cat = '4B'; why.push('Stenosis of 70% or more in all three vessels: CAD-RADS 4B.'); }
    else if (max === 4) { cat = '4A'; why.push(`Worst stenosis is 70-99% (${top.map(k => k === 'GRAFT' && f.graftName || NAMES[k]).join(', ')}): CAD-RADS 4A.`); }
    else if (max >= 1) { cat = String(max); why.push(`Worst stenosis is ${['', '1-24%', '25-49%', '50-69%'][max]} (${top.map(k => k === 'GRAFT' && f.graftName || NAMES[k]).join(', ')}): CAD-RADS ${max}.`); }
    else { cat = hasPlaque ? '1' : '0'; why.push(hasPlaque ? 'Plaque without stenosis: CAD-RADS 1.' : 'No plaque and no stenosis: CAD-RADS 0.'); }
    let modN = false;
    if (f.n) {
      if (max >= 3) { modN = true; why.push('A segment is non-diagnostic, and another has 50% or more stenosis: keep the category and add N.'); }
      else { cat = 'N'; why.push('A segment is non-diagnostic and nothing readable reaches 50%: the category becomes N.'); }
    }
    const parts = [cat];
    if (cat !== '0' && hasPlaque) { if (f.p !== 'omit') parts.push(f.p ? 'P' + f.p : 'P?'); }
    if (modN) parts.push('N');
    if (f.hrp) parts.push('HRP');
    if (f.i) parts.push('I' + (f.i === '±' ? '+/-' : f.i));
    if (f.s) parts.push('S'); if (f.g) parts.push('G'); if (f.e) parts.push('E');
    return { code: parts.join('/'), cat, max, top, why, miss, vague, needP: cat !== '0' && hasPlaque && !f.p };
  }

  // short paraphrase of Tables 4 and 5
  function advice(cat, p, i, setting) {
    if (!setting || setting === 'none') return '';
    const hi = p >= 3, A = setting === 'acute';
    if (cat === 'N') return A ? 'ACS is not excluded. Additional or alternative evaluation is needed.' : 'Obstructive CAD is not excluded. Additional or alternative evaluation may be needed.';
    if (cat === '0') return A ? 'ACS is highly unlikely and needs no further evaluation. If troponin is positive, consider other causes.' : 'No further cardiac investigation. Consider non-atherosclerotic causes of symptoms.';
    if (cat === '1' || cat === '2') {
      if (A) return `ACS is ${cat === '1' ? 'unlikely' : 'less likely'} and needs no further evaluation${cat === '2' ? ', unless suspicion is high, troponin is positive or high-risk plaque is present' : ''}. Outpatient follow-up for ${hi ? 'aggressive ' : ''}risk factor modification and preventive pharmacotherapy.`;
      return `No further cardiac investigation. ${cat === '1' && p === 1 ? 'Consider risk' : hi ? 'Aggressive risk' : 'Risk'} factor modification and preventive pharmacotherapy.`;
    }
    const prev = 'Aggressive risk factor modification and preventive pharmacotherapy.';
    if (cat === '3') return (A ? 'ACS is possible. Consider admission with cardiology consultation and functional assessment.' : 'Consider functional assessment.') + (i === '+' ? ' With I+, consider invasive coronary angiography.' : '') + ' ' + prev;
    if (cat === '4A') return (A ? 'ACS is likely. Admission with cardiology consultation. ' : '') + 'Consider invasive coronary angiography or functional assessment. ' + prev;
    if (cat === '4B') return (A ? 'ACS is likely. Admission with cardiology consultation. ' : '') + 'Invasive coronary angiography is recommended. ' + prev;
    return A ? 'ACS is very likely. Admission with cardiology consultation, and expedited angiography and revascularization if acute occlusion is suspected. ' + prev : 'Consider invasive coronary angiography, functional and/or viability assessment. ' + prev;
  }

  const api = { parse, plaqueMethods, score, advice, findPHI, pFromCAC, pFromSIS, iFromFFR, VESSELS, NAMES, GRADE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CADRADS = api;
})(typeof window !== 'undefined' ? window : globalThis);
