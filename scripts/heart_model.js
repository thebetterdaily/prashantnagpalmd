/* Builds the 3D heart point cloud (run offline with Node; output: heart.bin).
   Patient coordinates in cm: x = patient's left (viewer's right), y = up, z = anterior.
   Each structure is a signed-distance primitive; the surface is their smooth union.
   Points are Poisson-disk samples of that surface with a normal, a colour (left heart /
   right heart) and an ambient-occlusion value. Coronaries are curves pinned to the grooves. */
const fs = require('fs');
let seed = 20261127;
const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
};
const RED = 0, BLUE = 1;

/* ---------- primitives ---------- */
function ellipsoid(c, r, ax1, ax2hint) {
  const a1 = V.norm(ax1 || [1, 0, 0]); let a2 = ax2hint || [0, 1, 0];
  a2 = V.norm(V.sub(a2, V.mul(a1, V.dot(a2, a1)))); const a3 = V.cross(a1, a2);
  const rmax = Math.max(...r);
  return {
    bb: [V.sub(c, [rmax, rmax, rmax]), V.add(c, [rmax, rmax, rmax])],
    d(p) {
      const q = V.sub(p, c), x = V.dot(q, a1) / r[0], y = V.dot(q, a2) / r[1], z = V.dot(q, a3) / r[2];
      const k0 = Math.hypot(x, y, z), k1 = Math.hypot(x / r[0], y / r[1], z / r[2]);
      return k0 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
    },
  };
}
function catmull(pts, n) {           // pts: [x,y,z,r]
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const u = k / n, u2 = u * u, u3 = u2 * u;
      out.push(p1.map((_, j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * u3)));
    }
  }
  out.push(pts[pts.length - 1].slice()); return out;
}
function tube(ctrl, sub = 8) {
  const pts = catmull(ctrl, sub);
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of pts) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], p[j] - p[3]); hi[j] = Math.max(hi[j], p[j] + p[3]); }
  return {
    bb: [lo, hi],
    d(p) {
      let best = 1e9;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2], apx = p[0] - a[0], apy = p[1] - a[1], apz = p[2] - a[2];
        let t = (apx * abx + apy * aby + apz * abz) / (abx * abx + aby * aby + abz * abz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = apx - abx * t, dy = apy - aby * t, dz = apz - abz * t;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) - (a[3] + (b[3] - a[3]) * t);
        if (d < best) best = d;
      }
      return best;
    },
  };
}

/* ---------- the heart ---------- */
const LAX = V.norm([0.62, -0.62, 0.48]);                    // LV long axis, base to apex
const P = [];
const add = (name, col, grp, prim) => { prim.name = name; prim.col = col; prim.grp = grp; P.push(prim); return prim; };
// ventricles
add('LV', RED, 'LV', ellipsoid([2.0, -1.6, 0.0], [4.7, 2.95, 2.95], LAX));
add('RV', BLUE, 'RV', ellipsoid([0.35, -1.75, 1.75], [3.95, 2.75, 2.15], [0.80, -0.52, 0.30], [0.45, 0.85, 0.2]));
add('RVOT', BLUE, 'RV', tube([[0.3, -0.4, 2.2, 1.7], [0.75, 1.4, 2.05, 1.55], [1.15, 2.9, 1.6, 1.36]], 6));
// atria
add('RA', BLUE, 'RA', ellipsoid([-3.0, 0.1, -0.5], [2.3, 2.9, 2.45], [0.25, 1, 0.1], [1, 0, 0]));
add('RAA', BLUE, 'RA', ellipsoid([-2.05, 2.2, 1.35], [1.45, 0.9, 0.9], [0.75, 0.35, 0.55], [0, 1, 0]));
add('LA', RED, 'LA', ellipsoid([0.5, 2.2, -3.5], [3.2, 2.2, 2.0], [1, 0, 0], [0, 1, 0]));
// appendage: a small curved finger from the lateral LA wall, just in front of the left superior
// pulmonary vein (the fold between the two is the left lateral ridge), tip toward the pulmonary trunk
add('LAA', RED, 'LA', tube([[2.95, 2.75, -2.75, 0.78], [3.6, 2.7, -1.85, 0.72], [3.85, 2.55, -0.85, 0.6], [3.55, 2.35, 0.0, 0.4]], 6));
// aorta: root with sinuses, ascending, arch, descending
add('AoRoot', RED, 'Ao', ellipsoid([-0.55, 2.25, 0.25], [1.75, 1.6, 1.75], [0, 1, 0], [1, 0, 0]));
add('Ao', RED, 'Ao', tube([[-0.55, 2.5, 0.25, 1.5], [-1.15, 4.2, 0.95, 1.44], [-1.3, 5.9, 0.9, 1.42], [-0.75, 7.2, 0.1, 1.38], [0.45, 7.8, -1.3, 1.32],
  [1.65, 7.4, -2.85, 1.26], [2.2, 6.1, -4.3, 1.2], [2.3, 3.8, -5.3, 1.15], [2.2, 0.4, -5.8, 1.1], [2.15, -2.9, -5.8, 1.06]]));
add('BCA', RED, 'Ao', tube([[-0.85, 7.0, 0.1, 0.72], [-1.2, 8.4, 0.15, 0.63], [-1.55, 9.7, 0.2, 0.58]], 4));
add('LCCA', RED, 'Ao', tube([[0.4, 7.6, -1.25, 0.54], [0.45, 8.8, -1.2, 0.47], [0.55, 9.9, -1.1, 0.44]], 4));
add('LSCA', RED, 'Ao', tube([[1.6, 7.2, -2.75, 0.58], [2.0, 8.5, -2.75, 0.5], [2.55, 9.7, -2.7, 0.47]], 4));
// pulmonary trunk and branches (the trunk leans left and back, and splits under the arch)
add('PA', BLUE, 'PA', tube([[1.15, 2.9, 1.6, 1.36], [1.85, 4.2, 0.65, 1.3], [2.2, 5.1, -0.8, 1.22], [2.1, 5.45, -1.7, 1.1]], 6));
add('LPA', BLUE, 'PA', tube([[2.1, 5.45, -1.7, 1.02], [3.4, 5.7, -2.65, 0.92], [4.35, 5.65, -3.15, 0.86]], 5));
add('RPA', BLUE, 'PA', tube([[2.1, 5.45, -1.7, 1.02], [0.2, 5.2, -2.55, 0.95], [-2.0, 5.0, -2.75, 0.9], [-3.9, 4.9, -2.7, 0.84]], 5));
// systemic veins
add('SVC', BLUE, 'RA', tube([[-3.0, 7.9, -0.85, 0.9], [-3.0, 5.6, -0.85, 0.96], [-3.0, 2.6, -0.8, 1.15]], 5));
add('IVC', BLUE, 'RA', tube([[-2.85, -2.0, -1.5, 1.25], [-2.8, -3.4, -1.75, 1.12], [-2.75, -4.35, -1.9, 1.06]], 4));
// pulmonary veins
add('RSPV', RED, 'LA', tube([[-1.6, 3.1, -3.9, 0.7], [-2.9, 3.4, -4.1, 0.6], [-3.9, 3.6, -4.2, 0.55]], 3));
add('RIPV', RED, 'LA', tube([[-1.6, 1.5, -3.9, 0.7], [-2.9, 1.3, -4.1, 0.6], [-3.9, 1.1, -4.2, 0.55]], 3));
add('LSPV', RED, 'LA', tube([[2.6, 3.15, -3.75, 0.72], [3.8, 3.4, -3.65, 0.62], [4.75, 3.6, -3.7, 0.55]], 3));
add('LIPV', RED, 'LA', tube([[2.7, 1.6, -3.9, 0.7], [3.8, 1.4, -3.9, 0.6], [4.7, 1.2, -4.0, 0.55]], 3));

const K = 0.11;
const dists = new Float64Array(P.length);
function sdf(p) {
  let m = 1e9;
  for (let i = 0; i < P.length; i++) { const d = P[i].d(p); dists[i] = d; if (d < m) m = d; }
  let s = 0; for (let i = 0; i < P.length; i++) s += Math.exp(-(dists[i] - m) / K);
  return m - K * Math.log(s);
}
function owner(p) { let m = 1e9, k = 0; for (let i = 0; i < P.length; i++) { const d = P[i].d(p); if (d < m) { m = d; k = i; } } return P[k]; }
const grpD = (p, g) => { let m = 1e9; for (const q of P) if (q.grp === g) { const d = q.d(p); if (d < m) m = d; } return m; };
const E = 0.01;
function grad(f, p) {
  return [(f([p[0] + E, p[1], p[2]]) - f([p[0] - E, p[1], p[2]])) / (2 * E), (f([p[0], p[1] + E, p[2]]) - f([p[0], p[1] - E, p[2]])) / (2 * E), (f([p[0], p[1], p[2] + E]) - f([p[0], p[1], p[2] - E])) / (2 * E)];
}
function project(p, it = 7) {
  for (let i = 0; i < it; i++) { const d = sdf(p); if (Math.abs(d) < 1e-4) break; const g = grad(sdf, p), l2 = V.dot(g, g) || 1; p = V.sub(p, V.mul(g, d / l2)); }
  return p;
}
function pin(p, gA, gB) {            // slide along the surface to where groups A and B meet
  const f = q => grpD(q, gA) - grpD(q, gB);
  for (let i = 0; i < 40; i++) {
    p = project(p);
    const n = V.norm(grad(sdf, p)), g = grad(f, p), t = V.sub(g, V.mul(n, V.dot(g, n))), l2 = V.dot(t, t);
    const v = f(p); if (Math.abs(v) < 2e-3 || l2 < 1e-6) break;
    let step = v / l2; const sl = Math.abs(step) * Math.sqrt(l2); if (sl > 0.25) step *= 0.25 / sl;
    p = V.sub(p, V.mul(t, step));
  }
  return project(p);
}

/* ---------- surface samples ---------- */
const SP = +process.argv[2] || 0.115;
const cand = [];
for (const q of P) {
  const [lo, hi] = q.bb, vol = (hi[0] - lo[0]) * (hi[1] - lo[1]) * (hi[2] - lo[2]);
  const tries = Math.ceil(vol * 900);
  for (let i = 0; i < tries; i++) {
    let p = [lo[0] + rnd() * (hi[0] - lo[0]), lo[1] + rnd() * (hi[1] - lo[1]), lo[2] + rnd() * (hi[2] - lo[2])];
    if (Math.abs(q.d(p)) > 0.12) continue;
    const d0 = sdf(p); if (Math.abs(d0) > 0.2) continue;
    p = project(p, 6); if (Math.abs(sdf(p)) > 2e-3) continue;
    cand.push(p);
  }
}
for (let i = cand.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [cand[i], cand[j]] = [cand[j], cand[i]]; }
const cell = new Map(), key = (a, b, c) => a * 73856093 ^ b * 19349663 ^ c * 83492791;
const pts = [];
for (const p of cand) {
  const a = Math.floor(p[0] / SP), b = Math.floor(p[1] / SP), c = Math.floor(p[2] / SP); let ok = true;
  for (let i = -1; i <= 1 && ok; i++) for (let j = -1; j <= 1 && ok; j++) for (let k = -1; k <= 1 && ok; k++) {
    const l = cell.get(key(a + i, b + j, c + k)); if (!l) continue;
    for (const q of l) if ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2 < SP * SP) { ok = false; break; }
  }
  if (!ok) continue;
  const kk = key(a, b, c); if (!cell.has(kk)) cell.set(kk, []); cell.get(kk).push(p); pts.push(p);
}
const out = [];
for (const p of pts) {
  const n = V.norm(grad(sdf, p));
  const ao = Math.max(0, Math.min(1, sdf(V.add(p, V.mul(n, 0.8))) / 0.8));
  out.push({ p, n, kind: owner(p).col, ao, s: 0 });
}
const nSurf = out.length;

/* ---------- coronary arteries ---------- */
function vessel(ctrl, mode, s0, r, sub = 14) {
  const fix = mode ? (q => pin(q, mode[0], mode[1])) : (q => project(q));
  const cp = ctrl.map(c => { const q = fix(c); return [q[0], q[1], q[2], 0]; });
  const line = catmull(cp, sub).map(q => fix([q[0], q[1], q[2]]));
  let L = 0; const res = { pts: [], at: [] };
  for (let i = 0; i < line.length; i++) {
    if (i) L += V.len(V.sub(line[i], line[i - 1]));
    res.at.push([line[i], s0 + L / 34]);
  }
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], seg = V.len(V.sub(b, a)), n = Math.max(1, Math.round(seg / 0.016));
    for (let k = 0; k < n; k++) {
      const t = (k + rnd()) / n, c = V.add(a, V.mul(V.sub(b, a), t));
      const nn = V.norm(grad(sdf, c)), dir = V.norm(V.sub(b, a)), side = V.cross(nn, dir);
      const w = (rnd() - 0.5) * 2 * r, taper = 1 - 0.45 * (i + t) / line.length;
      const q = V.add(V.add(c, V.mul(side, w * taper)), V.mul(nn, 0.07 + 0.05 * Math.sqrt(Math.max(0, 1 - (w / r) ** 2))));
      out.push({ p: q, n: nn, kind: 2, ao: 1, s: res.at[i][1] + (res.at[i + 1][1] - res.at[i][1]) * t });
    }
  }
  res.sAt = q => { let best = 1e9, s = s0; for (const [pp, ss] of res.at) { const d = V.len(V.sub(pp, q)); if (d < best) { best = d; s = ss; } } return s; };
  res.near = q => { let best = 1e9, bp = q; for (const [pp] of res.at) { const d = V.len(V.sub(pp, q)); if (d < best) { best = d; bp = pp; } } return bp; };
  return res;
}
const G = ['RA', 'RV'], IV = ['RV', 'LV'], LAV = ['LA', 'LV'];
// right coronary: right AV groove, round the acute margin to the crux, then posterior descending
const rca = vessel([[-1.2, 1.7, 2.0], [-2.0, 0.6, 2.1], [-2.6, -0.8, 1.9], [-2.9, -2.2, 1.3], [-2.9, -3.2, 0.2], [-2.3, -3.6, -1.0], [-1.3, -3.4, -2.2]], G, 0.0, 0.1);
const crux = rca.at[rca.at.length - 1];
vessel([crux[0], [0.4, -4.2, -1.9], [1.9, -4.9, -0.9], [3.2, -5.3, 0.2]], IV, crux[1], 0.08);
const am0 = rca.near([-2.9, -2.4, 1.2]);
vessel([am0, [-1.7, -3.2, 2.4], [-0.1, -3.9, 3.0], [1.5, -4.4, 3.1]], null, rca.sAt(am0), 0.07);
// left main (behind the pulmonary trunk), LAD in the anterior interventricular groove, diagonals
const lad = vessel([[2.35, 1.35, 1.95], [2.4, 0.5, 2.45], [2.6, -0.8, 2.9], [3.1, -2.4, 3.1], [3.8, -3.8, 2.8], [4.5, -4.9, 1.8], [4.6, -5.2, 0.6]], IV, 0.05, 0.1);
const d1o = lad.near([2.5, -0.2, 2.7]);
vessel([d1o, [3.5, -0.9, 2.5], [4.5, -1.9, 1.8], [5.2, -3.0, 0.9]], null, lad.sAt(d1o), 0.075);
const d2o = lad.near([3.2, -2.5, 3.1]);
vessel([d2o, [4.1, -3.2, 2.5], [4.9, -3.9, 1.6]], null, lad.sAt(d2o), 0.065);
// circumflex in the left AV groove, obtuse marginal down the lateral wall
const lcx = vessel([lad.at[0][0], [3.1, 1.35, 0.9], [3.8, 1.35, -0.1], [4.25, 1.0, -1.2], [4.2, 0.5, -2.3], [3.5, 0.0, -3.3], [2.4, -0.5, -4.0]], null, 0.05, 0.095);
const omo = lcx.near([4.25, 0.9, -1.4]);
vessel([omo, [4.9, -0.4, -1.0], [5.4, -1.9, -0.6], [5.5, -3.3, 0.0]], null, lcx.sAt(omo), 0.075);
let smax = 0; for (let i = nSurf; i < out.length; i++) smax = Math.max(smax, out[i].s);

/* ---------- pack: uint32 (10+10+10 bit position, 2 bit kind), oct normal 2 bytes, ao, s ---------- */
let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (const o of out) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], o.p[j]); hi[j] = Math.max(hi[j], o.p[j]); }
const ext = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
const buf = Buffer.alloc(32 + out.length * 8);
buf.write('PNH1', 0); buf.writeUInt32LE(out.length, 4);
buf.writeFloatLE(lo[0], 8); buf.writeFloatLE(lo[1], 12); buf.writeFloatLE(lo[2], 16); buf.writeFloatLE(ext, 20); buf.writeUInt32LE(nSurf, 24);
const oct = n => { const l = Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]); let x = n[0] / l, y = n[1] / l; if (n[2] < 0) { const ox = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(ox)) * (y >= 0 ? 1 : -1); } return [Math.round((x * 0.5 + 0.5) * 255), Math.round((y * 0.5 + 0.5) * 255)]; };
out.forEach((o, i) => {
  const q = o.p.map((v, j) => Math.max(0, Math.min(1023, Math.round((v - lo[j]) / ext * 1023))));
  buf.writeUInt32LE(((q[0] | q[1] << 10 | q[2] << 20) | o.kind << 30) >>> 0, 32 + i * 8);
  const [a, b] = oct(o.n); buf[32 + i * 8 + 4] = a; buf[32 + i * 8 + 5] = b;
  buf[32 + i * 8 + 6] = Math.round(o.ao * 255); buf[32 + i * 8 + 7] = Math.round(Math.min(1, o.s / smax) * 255);
});
fs.writeFileSync(process.argv[3] || 'heart.bin', buf);
console.log('candidates', cand.length, 'surface', nSurf, 'coronary', out.length - nSurf, 'bytes', buf.length, 'lo', lo.map(v => v.toFixed(2)), 'ext', ext.toFixed(2), 'smax', smax.toFixed(2));
