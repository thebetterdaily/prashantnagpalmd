/* Dot-field heart: an anatomical heart (anterior view) rendered as glossy "voxels".
   Right heart in blue, left heart in red, coronary arteries in amber with a contrast
   bolus that starts at the aortic root. Dots spring in on load, the heart beats and
   turns slightly, and dots part around the cursor. Reduced motion gets a still frame. */
(function () {
  const host = document.querySelector('.heart');
  if (!host) return;
  const cv = host.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = 1000; // design space

  const RED = [232, 72, 85], BLUE = [76, 141, 246];

  /* ---------- 1. paint a shaded, colour-coded heart off-screen ---------- */
  function paintHeart() {
    const o = document.createElement('canvas'); o.width = o.height = S;
    const g = o.getContext('2d');
    g.lineCap = 'round'; g.lineJoin = 'round';
    const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
    const shade = (c, x, y, r, a1, a2) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(c, a1)); gr.addColorStop(1, rgba(c, a2)); return gr; };

    // descending aorta and arch (behind), red
    g.strokeStyle = shade(RED, 560, 190, 320, 0.95, 0.3);
    g.lineWidth = 76;
    g.beginPath(); g.moveTo(482, 430); g.bezierCurveTo(462, 320, 478, 205, 565, 160); g.bezierCurveTo(645, 122, 725, 170, 740, 255); g.lineTo(748, 420); g.stroke();
    g.lineWidth = 30;
    [[515, 186, 492, 70], [585, 148, 590, 46], [652, 152, 694, 60]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); });

    // venae cavae, blue
    g.strokeStyle = rgba(BLUE, 0.55); g.lineWidth = 58;
    g.beginPath(); g.moveTo(352, 440); g.lineTo(364, 205); g.stroke();
    g.beginPath(); g.moveTo(332, 690); g.lineTo(324, 805); g.stroke();

    // right atrium, blue
    g.fillStyle = shade(BLUE, 305, 505, 200, 0.85, 0.18);
    g.beginPath(); g.ellipse(332, 548, 126, 166, -0.12, 0, Math.PI * 2); g.fill();
    // left atrial appendage, red
    g.fillStyle = shade(RED, 772, 438, 85, 0.85, 0.3);
    g.beginPath(); g.ellipse(778, 446, 62, 40, 0.5, 0, Math.PI * 2); g.fill();

    // ventricles: whole outline in red (LV) ...
    const vent = new Path2D();
    vent.moveTo(385, 405);
    vent.bezierCurveTo(520, 352, 705, 362, 790, 478);
    vent.bezierCurveTo(850, 570, 810, 735, 712, 880);
    vent.quadraticCurveTo(690, 912, 660, 893);
    vent.bezierCurveTo(560, 825, 432, 722, 364, 602);
    vent.bezierCurveTo(330, 540, 338, 445, 385, 405);
    g.fillStyle = shade(RED, 640, 560, 380, 1, 0.2);
    g.fill(vent);
    // ... then the right ventricle (left of the interventricular groove) in blue
    g.save();
    g.clip(vent);
    const rv = new Path2D();
    rv.moveTo(0, 0); rv.lineTo(575, 0); rv.lineTo(575, 445);
    rv.bezierCurveTo(612, 560, 642, 700, 694, 900); rv.lineTo(0, 1000); rv.closePath();
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(rv);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = shade(BLUE, 500, 560, 360, 1, 0.24);
    g.fill(rv);
    g.restore();

    // aortic root with its sinuses, red, sitting just right of the pulmonary trunk
    g.fillStyle = shade(RED, 478, 420, 70, 1, 0.55);
    g.beginPath(); g.ellipse(485, 432, 52, 46, 0, 0, Math.PI * 2); g.fill();

    // pulmonary trunk and branch, blue, in front of the aorta
    const pa = (style) => {
      g.strokeStyle = style;
      g.lineWidth = 74; g.beginPath(); g.moveTo(585, 455); g.bezierCurveTo(590, 350, 620, 295, 668, 268); g.stroke();
      g.lineWidth = 38; g.beginPath(); g.moveTo(662, 266); g.lineTo(772, 272); g.stroke();
    };
    g.globalCompositeOperation = 'destination-out'; pa('#000');
    g.globalCompositeOperation = 'source-over'; pa(shade(BLUE, 600, 320, 220, 0.95, 0.55));

    // grooves: thin valleys between chambers
    g.globalCompositeOperation = 'destination-out';
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 18;
    g.beginPath(); g.moveTo(572, 470); g.bezierCurveTo(612, 590, 642, 710, 692, 878); g.stroke();
    g.beginPath(); g.moveTo(455, 450); g.bezierCurveTo(395, 525, 372, 640, 470, 795); g.stroke();
    g.globalCompositeOperation = 'source-over';
    return g.getImageData(0, 0, S, S).data;
  }

  /* ---------- 2. glossy bead sprites ---------- */
  const SPR = 32;
  function bead(c) {
    const s = document.createElement('canvas'); s.width = s.height = SPR;
    const g = s.getContext('2d');
    const gr = g.createRadialGradient(SPR * 0.38, SPR * 0.36, 0, SPR / 2, SPR / 2, SPR / 2);
    const lift = (k) => `rgb(${Math.min(255, c[0] + k)},${Math.min(255, c[1] + k)},${Math.min(255, c[2] + k)})`;
    gr.addColorStop(0, lift(110)); gr.addColorStop(0.35, lift(25)); gr.addColorStop(0.85, `rgb(${c[0] * 0.62 | 0},${c[1] * 0.62 | 0},${c[2] * 0.62 | 0})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(SPR / 2, SPR / 2, SPR / 2, 0, 6.283); g.fill();
    return s;
  }
  const spriteCache = new Map();
  function spriteFor(r, gr, b) {
    const key = ((r >> 4) << 8) | ((gr >> 4) << 4) | (b >> 4);
    let s = spriteCache.get(key);
    if (!s) { s = bead([(r >> 4) * 16 + 8, (gr >> 4) * 16 + 8, (b >> 4) * 16 + 8]); spriteCache.set(key, s); }
    return s;
  }
  const AMBER = bead([245, 176, 52]), GOLD = bead([255, 214, 110]);
  const glow = (() => {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const g = s.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,196,80,.55)'); gr.addColorStop(1, 'rgba(255,196,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return s;
  })();

  /* ---------- 3. sample into dots ---------- */
  const STEP = 11;
  const dots = [];
  const img = paintHeart();
  for (let row = 0, y = STEP / 2; y < S; y += STEP * 0.866, row++) {
    for (let x = (row % 2 ? STEP / 2 : 0) + STEP / 2; x < S; x += STEP) {
      const i = ((y | 0) * S + (x | 0)) * 4;
      const a = img[i + 3] / 255;
      if (a < 0.07) continue;
      // un-premultiplied colour, brightened by density
      const k = 0.55 + a * 0.55;
      const r = Math.min(255, img[i] * k), gg = Math.min(255, img[i + 1] * k), b = Math.min(255, img[i + 2] * k);
      dots.push({ tx: x, ty: y, z: Math.sqrt(a) * 170 - 60, x: 0, y: 0, vx: 0, vy: 0, r: 1.6 + a * 4.2, a: 0.35 + a * 0.65, spr: spriteFor(r, gg, b), d: 0 });
    }
  }

  /* ---------- 4. coronary arteries, from the aortic root ---------- */
  // t0 = when contrast reaches the start of each vessel (fraction of the fill sweep)
  const vessels = [
    { t0: 0.00, pts: [[455, 446], [418, 482], [388, 560], [380, 650], [418, 742], [488, 812], [560, 856]] }, // RCA from right sinus
    { t0: 0.00, pts: [[516, 440], [545, 446], [572, 455]] },                                                  // left main from left sinus
    { t0: 0.10, pts: [[572, 455], [598, 520], [617, 610], [646, 710], [676, 800], [696, 874]] },             // LAD
    { t0: 0.10, pts: [[572, 455], [630, 446], [700, 454], [764, 490], [806, 548]] },                         // circumflex
    { t0: 0.30, pts: [[606, 560], [660, 598], [714, 648], [748, 704]] },                                     // diagonal
    { t0: 0.42, pts: [[766, 492], [790, 560], [794, 626]] },                                                 // obtuse marginal
    { t0: 0.46, pts: [[382, 642], [450, 680], [522, 704]] },                                                 // acute marginal
  ];
  const cor = [];
  vessels.forEach(v => {
    const raw = v.pts, pts = [];
    for (let i = 0; i < raw.length - 1; i++) {
      const p0 = raw[Math.max(0, i - 1)], p1 = raw[i], p2 = raw[i + 1], p3 = raw[Math.min(raw.length - 1, i + 2)];
      for (let u = 0; u < 1; u += 0.1) {
        const u2 = u * u, u3 = u2 * u;
        pts.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * u3)));
      }
    }
    pts.push(raw[raw.length - 1]);
    let total = 0; const seg = [];
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); total += l; }
    const n = Math.max(2, Math.round(total / 7.5));
    for (let k = 0; k <= n; k++) {
      let dist = (k / n) * total, i = 0;
      while (i < seg.length - 1 && dist > seg[i]) { dist -= seg[i]; i++; }
      const t = seg[i] ? dist / seg[i] : 0, p = pts[i], q = pts[i + 1] || p;
      cor.push({ tx: p[0] + (q[0] - p[0]) * t, ty: p[1] + (q[1] - p[1]) * t, z: 130, s: v.t0 + (k / n) * (total / 520) * 0.55, x: 0, y: 0, vx: 0, vy: 0, d: 0 });
    }
  });

  /* ---------- 5. layout and input ---------- */
  let W = 0, H = 0, scale = 1, ox = 0, oy = 0, dpr = 1;
  const all = dots.concat(cor);
  function layout() {
    const r = host.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    scale = Math.min(W, H) / S * 0.95; ox = (W - S * scale) / 2; oy = (H - S * scale) / 2 + H * 0.005;
  }
  layout();
  const cx = S * 0.56, cy = S * 0.6;
  all.forEach(p => {
    const ang = Math.random() * Math.PI * 2, rad = 0.55 + Math.random() * 0.5;
    p.x = cx + Math.cos(ang) * S * rad; p.y = cy + Math.sin(ang) * S * rad;
    p.d = Math.hypot(p.tx - cx, p.ty - cy) / S;
  });
  if (reduce) all.forEach(p => { p.x = p.tx; p.y = p.ty; });

  const mouse = { x: -1e4, y: -1e4 };
  host.addEventListener('pointermove', e => { const r = host.getBoundingClientRect(); mouse.x = (e.clientX - r.left - ox) / scale; mouse.y = (e.clientY - r.top - oy) / scale; });
  host.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; });
  addEventListener('resize', () => { layout(); if (reduce) draw(10); });

  /* ---------- 6. animate ---------- */
  const t0 = performance.now();
  const BEAT = 1.05, BOLUS = 4.4;
  let visible = true, running = false;
  new IntersectionObserver(es => {
    visible = es[0].isIntersecting;
    if (visible && !reduce && !running) { running = true; requestAnimationFrame(frame); }
  }).observe(host);

  function beat(t) {
    const ph = (t % BEAT) / BEAT;
    return ph < 0.18 ? Math.sin(ph / 0.18 * Math.PI / 2) : Math.max(0, Math.cos((ph - 0.18) / 0.5 * Math.PI / 2));
  }
  const ROT = { c: 1, s: 0 };
  function step(p, t, k, stiff) {
    const ready = Math.max(0, Math.min(1, (t - 0.15 - p.d * 1.3) / 0.9));
    if (ready <= 0) return 0;
    const tx = cx + ((p.tx - cx) * ROT.c + p.z * ROT.s) * k, ty = cy + (p.ty - cy) * k;
    const dx = p.x - mouse.x, dy = p.y - mouse.y, dd = dx * dx + dy * dy;
    if (dd < 11000) { const f = (1 - dd / 11000) * 9, m = Math.sqrt(dd) || 1; p.vx += dx / m * f; p.vy += dy / m * f; }
    p.vx += (tx - p.x) * stiff; p.vy += (ty - p.y) * stiff;
    p.vx *= 0.8; p.vy *= 0.8; p.x += p.vx; p.y += p.vy;
    return ready;
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.translate(ox, oy); ctx.scale(scale, scale);
    const th = reduce ? 0.08 : 0.24 * Math.sin(t * 0.32) + (mouse.x > -1e3 ? (mouse.x / S - 0.5) * 0.25 : 0);
    ROT.c = Math.cos(th); ROT.s = Math.sin(th);
    const b = reduce ? 0 : beat(t);
    const k = 1 - b * 0.03;
    if (reduce) all.forEach(p => { p.x = cx + ((p.tx - cx) * ROT.c + p.z * ROT.s); p.y = p.ty; });

    for (const p of dots) {
      const ready = reduce ? 1 : step(p, t, k, 0.06);
      if (!ready) continue;
      const r = p.r * (0.94 + b * 0.06);
      ctx.globalAlpha = p.a * ready;
      ctx.drawImage(p.spr, p.x - r, p.y - r, r * 2, r * 2);
    }

    // contrast bolus: fills from the aortic root outwards, holds, then washes out
    const ph = reduce ? 1.2 : ((t - 1.2) % BOLUS) / BOLUS * 1.7;
    const wash = ph > 1.3 ? Math.max(0.15, 1 - (ph - 1.3) / 0.35) : 1;
    ctx.globalCompositeOperation = 'lighter';
    for (const p of cor) {
      const ready = reduce ? 1 : step(p, t, k, 0.08);
      if (!ready) continue;
      const lead = ph - p.s;
      const front = lead >= 0 && lead < 0.05;
      const lit = (lead < 0 ? 0 : front ? 1 : 0.6) * wash;
      if (lit > 0.05) { ctx.globalAlpha = ready * lit * 0.55; const gr = front ? 15 : 9; ctx.drawImage(glow, p.x - gr, p.y - gr, gr * 2, gr * 2); }
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const p of cor) {
      if (p.x === 0 && p.y === 0) continue;
      const ready = reduce ? 1 : Math.max(0, Math.min(1, (t - 0.15 - p.d * 1.3) / 0.9));
      if (!ready) continue;
      const lead = ph - p.s, front = lead >= 0 && lead < 0.05;
      const filled = lead >= 0 ? wash : 0;
      ctx.globalAlpha = ready * (0.38 + 0.62 * filled);
      const r = front ? 5.2 : 3.9;
      ctx.drawImage(front ? GOLD : AMBER, p.x - r, p.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    if (!visible) { running = false; return; }
    draw((now - t0) / 1000);
    requestAnimationFrame(frame);
  }
  if (reduce) draw(10);
})();
