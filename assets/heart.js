/* Stippled heart, anterior view, drawn as a 3D point cloud.
   Left heart red, right heart blue, coronaries amber with a contrast bolus from the
   aortic root. The surface is lit by a fixed light, so turning it changes the shading.
   Hover or drag to turn it; it drifts slowly on its own. Reduced motion gets a still frame. */
(function () {
  const host = document.querySelector('.heart');
  if (!host) return;
  const cv = host.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const S = 1000;
  const RED = [236, 84, 92], BLUE = [86, 150, 250], AMB = [255, 184, 70];

  /* ---------- 1. flat, opaque colour map of the heart (back to front) ---------- */
  function paint() {
    const o = document.createElement('canvas'); o.width = o.height = S;
    const g = o.getContext('2d');
    g.lineCap = 'round'; g.lineJoin = 'round';
    const R = 'rgb(255,0,0)', B = 'rgb(0,0,255)';
    const line = (w, p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 6) g.bezierCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]); g.stroke(); };
    g.strokeStyle = R; line(70, [744, 290, 746, 340, 748, 390, 750, 430]);               // descending aorta (behind)
    g.strokeStyle = B; line(56, [364, 200, 360, 280, 356, 360, 352, 450]);               // SVC
    line(56, [334, 690, 330, 730, 327, 770, 324, 810]);                                   // IVC
    g.fillStyle = R; g.beginPath(); g.ellipse(778, 446, 62, 40, 0.5, 0, 7); g.fill();     // LA appendage
    g.fillStyle = B; g.beginPath(); g.ellipse(332, 548, 126, 166, -0.12, 0, 7); g.fill(); // RA
    const vent = new Path2D();
    vent.moveTo(385, 405); vent.bezierCurveTo(520, 352, 705, 362, 790, 478);
    vent.bezierCurveTo(850, 570, 810, 735, 712, 880); vent.quadraticCurveTo(690, 912, 660, 893);
    vent.bezierCurveTo(560, 825, 432, 722, 364, 602); vent.bezierCurveTo(330, 540, 338, 445, 385, 405);
    g.fillStyle = R; g.fill(vent);                                                        // LV
    g.save(); g.clip(vent);
    const rv = new Path2D(); rv.moveTo(0, 0); rv.lineTo(575, 0); rv.lineTo(575, 445);
    rv.bezierCurveTo(612, 560, 642, 700, 694, 900); rv.lineTo(0, 1000); rv.closePath();
    g.fillStyle = B; g.fill(rv); g.restore();                                             // RV
    g.strokeStyle = B; line(72, [585, 458, 590, 350, 620, 295, 668, 268]);                // PA trunk
    line(38, [655, 270, 675, 268, 692, 270, 712, 274]);                                   // LPA, under the arch
    g.strokeStyle = g.fillStyle = R;                                                      // aorta, one piece, in front
    line(26, [515, 186, 508, 140, 498, 100, 492, 66]);
    line(26, [585, 150, 587, 110, 589, 80, 590, 44]);
    line(26, [652, 154, 668, 120, 684, 90, 696, 58]);
    line(74, [485, 438, 464, 330, 476, 205, 565, 162]);
    line(74, [565, 162, 645, 124, 728, 168, 742, 250]);
    line(70, [742, 250, 744, 270, 744, 285, 744, 300]);
    g.beginPath(); g.ellipse(485, 434, 54, 48, 0, 0, 7); g.fill();
    const col = g.getImageData(0, 0, S, S).data;
    // grooves (AV and interventricular) as a separate mask: fewer dots there
    g.clearRect(0, 0, S, S); g.strokeStyle = '#000'; g.lineWidth = 14;
    g.beginPath(); g.moveTo(576, 470); g.bezierCurveTo(614, 590, 643, 710, 692, 878); g.stroke();
    g.beginPath(); g.moveTo(432, 476); g.bezierCurveTo(390, 535, 372, 645, 470, 795); g.stroke();
    const grv = g.getImageData(0, 0, S, S).data;
    return { col, grv };
  }

  /* ---------- 2. height field: a soft dome from the distance to the outline ---------- */
  const { col, grv } = paint();
  const M = 250, F = S / M;
  const dist = new Float32Array(M * M);
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const i = ((y * F + 2) * S + (x * F + 2)) * 4;
    dist[y * M + x] = col[i + 3] > 128 ? 1e4 : 0;
  }
  for (let y = 1; y < M - 1; y++) for (let x = 1; x < M - 1; x++) {           // chamfer 3-4, forward
    const k = y * M + x; if (!dist[k]) continue;
    dist[k] = Math.min(dist[k], dist[k - 1] + 3, dist[k - M] + 3, dist[k - M - 1] + 4, dist[k - M + 1] + 4);
  }
  for (let y = M - 2; y > 0; y--) for (let x = M - 2; x > 0; x--) {           // backward
    const k = y * M + x; if (!dist[k]) continue;
    dist[k] = Math.min(dist[k], dist[k + 1] + 3, dist[k + M] + 3, dist[k + M + 1] + 4, dist[k + M - 1] + 4);
  }
  let zf = new Float32Array(M * M);
  for (let k = 0; k < M * M; k++) { const d = Math.min(dist[k] / 3, 34) / 34; zf[k] = d > 0 ? 150 * Math.sqrt(1 - (1 - d) * (1 - d)) : 0; }
  for (let pass = 0; pass < 3; pass++) {                                        // smooth
    const n = new Float32Array(M * M);
    for (let y = 2; y < M - 2; y++) for (let x = 2; x < M - 2; x++) {
      let s = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) s += zf[(y + dy) * M + x + dx];
      n[y * M + x] = s / 25;
    }
    zf = n;
  }
  const zAt = (x, y) => { const gx = Math.max(1, Math.min(M - 2, x / F | 0)), gy = Math.max(1, Math.min(M - 2, y / F | 0)); return zf[gy * M + gx]; };
  const normAt = (x, y) => {
    const gx = Math.max(1, Math.min(M - 2, x / F | 0)), gy = Math.max(1, Math.min(M - 2, y / F | 0)), k = gy * M + gx;
    const dx = (zf[k + 1] - zf[k - 1]) / (2 * F), dy = (zf[k + M] - zf[k - M]) / (2 * F);
    const l = Math.hypot(dx, dy, 1); return [-dx / l, -dy / l, 1 / l];
  };

  /* ---------- 3. stipple: jittered points, sparser in the grooves ---------- */
  const small = host.getBoundingClientRect().width < 480;
  const STEP = small ? 5.6 : 4.5;
  const cx = 560, cy = 520;
  const dots = [];
  for (let y = STEP / 2; y < S; y += STEP) for (let x = STEP / 2; x < S; x += STEP) {
    const jx = x + (Math.random() - 0.5) * STEP * 0.95, jy = y + (Math.random() - 0.5) * STEP * 0.95;
    if (jx < 0 || jy < 0 || jx >= S || jy >= S) continue;
    const i = ((jy | 0) * S + (jx | 0)) * 4;
    if (!(col[i + 3] >= 128)) continue;
    const groove = grv[i + 3] > 60;
    if (Math.random() > (groove ? 0.3 : 0.92)) continue;
    const n = normAt(jx, jy);
    dots.push({ px: jx - cx, py: jy - cy, pz: zAt(jx, jy), nx: n[0], ny: n[1], nz: n[2],
      hue: col[i] > col[i + 2] ? 0 : 1, r: STEP * (0.27 + Math.random() * 0.17), x: 0, y: 0, vx: 0, vy: 0, d: 0 });
  }

  /* ---------- 4. coronary arteries from the aortic root, lying on the surface ---------- */
  const vessels = [
    { t0: 0.00, pts: [[455, 446], [418, 482], [388, 560], [380, 650], [418, 742], [488, 812], [560, 856]] },   // RCA
    { t0: 0.00, pts: [[516, 440], [545, 446], [572, 455]] },                                                    // left main
    { t0: 0.10, pts: [[572, 455], [598, 520], [617, 610], [646, 710], [676, 800], [696, 874]] },               // LAD
    { t0: 0.10, pts: [[572, 455], [630, 446], [700, 454], [764, 490], [806, 548]] },                           // circumflex
    { t0: 0.30, pts: [[606, 560], [660, 598], [714, 648], [748, 704]] },                                       // diagonal
    { t0: 0.42, pts: [[766, 492], [790, 560], [794, 626]] },                                                   // obtuse marginal
    { t0: 0.46, pts: [[382, 642], [450, 680], [522, 704]] },                                                   // acute marginal
  ];
  const cor = [];
  vessels.forEach(v => {
    const raw = v.pts, pts = [];
    for (let i = 0; i < raw.length - 1; i++) {
      const p0 = raw[Math.max(0, i - 1)], p1 = raw[i], p2 = raw[i + 1], p3 = raw[Math.min(raw.length - 1, i + 2)];
      for (let u = 0; u < 1; u += 0.05) {
        const u2 = u * u, u3 = u2 * u;
        pts.push([0, 1].map(j => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * u3)));
      }
    }
    pts.push(raw[raw.length - 1]);
    let total = 0; const seg = [];
    for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); total += l; }
    const n = Math.round(total / 1.6);
    for (let k = 0; k <= n; k++) {
      let dd = (k / n) * total, i = 0;
      while (i < seg.length - 1 && dd > seg[i]) { dd -= seg[i]; i++; }
      const t = seg[i] ? dd / seg[i] : 0, p = pts[i], q = pts[i + 1] || p;
      const ux = (q[0] - p[0]) / (seg[i] || 1), uy = (q[1] - p[1]) / (seg[i] || 1), w = (Math.random() - 0.5) * 7;
      const x = p[0] + (q[0] - p[0]) * t - uy * w, y = p[1] + (q[1] - p[1]) * t + ux * w;
      const nn = normAt(x, y);
      cor.push({ px: x - cx, py: y - cy, pz: zAt(x, y) + 6, nx: nn[0], ny: nn[1], nz: nn[2],
        s: v.t0 + (k / n) * (total / 520) * 0.55, r: 1.5 + Math.random() * 1.1, x: 0, y: 0, vx: 0, vy: 0, d: 0 });
    }
  });

  /* ---------- 5. sprites: flat, slightly soft dots in a few shades ---------- */
  const SPR = 16, LV = 12;
  function disc(c) {
    const s = document.createElement('canvas'); s.width = s.height = SPR;
    const g = s.getContext('2d'); const gr = g.createRadialGradient(SPR / 2, SPR / 2, 0, SPR / 2, SPR / 2, SPR / 2);
    const rgb = `${c[0] | 0},${c[1] | 0},${c[2] | 0}`;
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(0.62, `rgba(${rgb},1)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, SPR, SPR); return s;
  }
  const shade = (c, k) => c.map(v => Math.min(255, v * k + (k > 1 ? (k - 1) * 120 : 0)));
  const spr = [RED, BLUE, AMB].map(c => Array.from({ length: LV }, (_, i) => disc(shade(c, 0.32 + i / (LV - 1) * 0.98))));
  const glow = (() => {
    const s = document.createElement('canvas'); s.width = s.height = 64;
    const g = s.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,190,80,.6)'); gr.addColorStop(1, 'rgba(255,190,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return s;
  })();

  /* ---------- 6. layout, pointer ---------- */
  let W = 0, H = 0, scale = 1, ox = 0, oy = 0, dpr = 1;
  function layout() {
    const r = host.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    scale = Math.min(W, H) / S * 0.96; ox = (W - S * scale) / 2; oy = (H - S * scale) / 2;
  }
  layout();
  const all = dots.concat(cor);
  all.forEach(p => {
    const a = Math.random() * 6.283, rad = 0.5 + Math.random() * 0.45;
    p.x = cx + Math.cos(a) * S * rad; p.y = cy + Math.sin(a) * S * rad;
    p.d = Math.hypot(p.px, p.py) / S;
  });

  const view = { yaw: 0, pitch: 0, ty: 0, tp: 0 };
  const ptr = { on: false, drag: false, lx: 0, ly: 0, t: 0 };
  const local = e => { const r = host.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  host.addEventListener('pointermove', e => {
    const [x, y] = local(e);
    if (ptr.drag) { view.ty = Math.max(-1, Math.min(1, view.ty + (x - ptr.lx) * 2.4)); view.tp = Math.max(-0.45, Math.min(0.45, view.tp + (y - ptr.ly) * 1.2)); }
    else if (e.pointerType === 'mouse') { view.ty = (x - 0.5) * 1.0; view.tp = (y - 0.5) * 0.5; }
    ptr.lx = x; ptr.ly = y; ptr.on = true; ptr.t = performance.now();
  });
  host.addEventListener('pointerdown', e => { const [x, y] = local(e); ptr.drag = true; ptr.lx = x; ptr.ly = y; ptr.on = true; ptr.t = performance.now(); host.setPointerCapture?.(e.pointerId); });
  const up = () => { ptr.drag = false; ptr.t = performance.now(); };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  host.addEventListener('pointerleave', () => { if (!ptr.drag) ptr.on = false; });
  addEventListener('resize', () => { layout(); if (reduce) draw(10); });

  /* ---------- 7. draw ---------- */
  const L = (() => { const v = [-0.5, -0.62, 0.62], l = Math.hypot(...v); return v.map(x => x / l); })();
  const BEAT = 1.05, BOLUS = 4.6;
  function beat(t) { const ph = (t % BEAT) / BEAT; return ph < 0.16 ? Math.sin(ph / 0.16 * Math.PI / 2) : Math.max(0, Math.cos((ph - 0.16) / 0.5 * Math.PI / 2)); }

  function project(p, cyw, syw, cp, sp, k) {
    const x1 = p.px * cyw + p.pz * syw, z1 = -p.px * syw + p.pz * cyw;
    const y2 = p.py * cp - z1 * sp;
    const nx = p.nx * cyw + p.nz * syw, nz1 = -p.nx * syw + p.nz * cyw;
    const ny = p.ny * cp - nz1 * sp, nz = p.ny * sp + nz1 * cp;
    const lit = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]);
    return [cx + x1 * k, cy + y2 * k, lit];
  }

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const idle = !ptr.on || (!ptr.drag && performance.now() - ptr.t > 2500);
    if (idle && !reduce) { view.ty = 0.32 * Math.sin(t * 0.22); view.tp = 0.07 * Math.sin(t * 0.17); }
    const ease = ptr.drag ? 0.35 : 0.06;
    view.yaw += (view.ty - view.yaw) * ease; view.pitch += (view.tp - view.pitch) * ease;
    if (reduce) { view.yaw = 0.18; view.pitch = 0.05; }
    const b = reduce ? 0 : beat(t), k = 1 - b * 0.022;
    const cyw = Math.cos(view.yaw), syw = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);

    // warm halo that breathes with the beat
    const hx = ox + (cx + view.yaw * 40) * scale, hy = oy + cy * scale, hr = 470 * scale;
    const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hr);
    hg.addColorStop(0, `rgba(236,84,92,${0.2 + b * 0.09})`); hg.addColorStop(0.5, 'rgba(110,100,220,.07)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hg; ctx.fillRect(0, 0, W, H);

    ctx.translate(ox, oy); ctx.scale(scale, scale);
    for (const p of dots) {
      const ready = reduce ? 1 : Math.max(0, Math.min(1, (t - 0.1 - p.d * 1.2) / 0.8));
      if (!ready) continue;
      const [tx, ty, lit] = project(p, cyw, syw, cp, sp, k);
      if (reduce) { p.x = tx; p.y = ty; }
      else if (t > 3.2) { p.x = tx; p.y = ty; }
      else { p.vx += (tx - p.x) * 0.075; p.vy += (ty - p.y) * 0.075; p.vx *= 0.78; p.vy *= 0.78; p.x += p.vx; p.y += p.vy; }
      const lv = Math.min(LV - 1, (0.3 + lit * 0.8) * (LV - 1) | 0);
      ctx.globalAlpha = ready * (0.68 + lit * 0.32);
      const r = p.r * (1 + b * 0.04);
      ctx.drawImage(spr[p.hue][lv], p.x - r, p.y - r, r * 2, r * 2);
    }

    // contrast bolus: fills from the aortic root, holds, washes out
    const ph = reduce ? 1.2 : ((t - 1.4) % BOLUS) / BOLUS * 1.7;
    const wash = ph > 1.3 ? Math.max(0.12, 1 - (ph - 1.3) / 0.35) : 1;
    const pos = [];
    for (const p of cor) {
      const ready = reduce ? 1 : Math.max(0, Math.min(1, (t - 0.1 - p.d * 1.2) / 0.8));
      const [tx, ty, lit] = project(p, cyw, syw, cp, sp, k);
      if (reduce) { p.x = tx; p.y = ty; }
      else { p.vx += (tx - p.x) * 0.085; p.vy += (ty - p.y) * 0.085; p.vx *= 0.78; p.vy *= 0.78; p.x += p.vx; p.y += p.vy; }
      pos.push([ready, lit]);
    }
    ctx.globalCompositeOperation = 'lighter';
    cor.forEach((p, i) => {
      const lead = ph - p.s; if (lead < 0 || !pos[i][0]) return;
      const front = lead < 0.04, a = (front ? 0.38 : 0.16) * wash * pos[i][0];
      if (a < 0.02) return;
      const gr = front ? 10 : 8; ctx.globalAlpha = a; ctx.drawImage(glow, p.x - gr, p.y - gr, gr * 2, gr * 2);
    });
    ctx.globalCompositeOperation = 'source-over';
    cor.forEach((p, i) => {
      const [ready, lit] = pos[i]; if (!ready) return;
      const lead = ph - p.s, filled = lead >= 0 ? wash : 0, front = lead >= 0 && lead < 0.04;
      const lv = front ? LV - 1 : Math.min(LV - 1, (0.25 + lit * 0.5 + filled * 0.35) * (LV - 1) | 0);
      ctx.globalAlpha = ready * (0.35 + 0.65 * filled);
      const r = p.r * (front ? 1.2 : 1);
      ctx.drawImage(spr[2][lv], p.x - r, p.y - r, r * 2, r * 2);
    });
    ctx.globalAlpha = 1;
  }

  /* ---------- 8. run only while visible ---------- */
  let visible = true, running = false;
  let start = 0;
  function frame(now) { if (!visible) { running = false; return; } if (!start) start = now; draw((now - start) / 1000); requestAnimationFrame(frame); }
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible && !reduce && !running) { running = true; requestAnimationFrame(frame); } }).observe(host);
  if (reduce) draw(10);
})();
