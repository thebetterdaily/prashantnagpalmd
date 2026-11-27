/* The heart in the hero: a 3D point cloud (assets/heart.bin, built by scripts/heart_model.js)
   drawn with WebGL. Left heart red, right heart blue, coronaries amber with a contrast
   bolus from the aortic root. Drag to turn it. Falls back to a still image without WebGL. */
(function () {
  const host = document.querySelector('.heart');
  if (!host) return;
  const cv = host.querySelector('canvas');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, depth: true, antialias: false, powerPreference: 'high-performance' });
  const fallback = () => host.classList.add('still');
  if (!gl) return fallback();

  const VS = `
attribute vec3 aP; attribute vec3 aN; attribute vec3 aA;
uniform mat3 uR; uniform vec3 uC; uniform vec2 uS; uniform float uPx, uBeat, uPhase, uWash, uIntro; uniform mediump float uPass;
varying vec3 vCol; varying float vA;
const vec3 LAX = vec3(0.62, -0.62, 0.48) / 1.0006; const vec3 BASE = vec3(-0.9, 1.3, -2.25);
void main() {
  vec3 p = aP;
  // systole: the ventricles squeeze toward their long axis and shorten a little
  float t = dot(p - BASE, LAX); float v = smoothstep(0.8, 3.2, t) * step(aA.x, 2.5);
  vec3 ax = BASE + LAX * t;
  p -= ((p - ax) * 0.065 + LAX * 0.028 * t) * uBeat * v;
  p -= uC;
  // dots gather on load
  float h = fract(sin(dot(aP, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float k = clamp(uIntro * 1.7 - h * 0.7, 0.0, 1.0); k = 1.0 - pow(1.0 - k, 3.0);
  vec3 away = normalize(p + vec3(h - 0.5, fract(h * 7.3) - 0.5, fract(h * 13.7) - 0.5) * 6.0);
  p = mix(p * 1.25 + away * (5.0 + h * 9.0), p, k);
  vec3 q = uR * p; vec3 n = uR * aN;
  float w = 1.0 - q.z * 0.02;
  gl_Position = vec4(q.xy * uS / w, -q.z / 14.0 + (uPass > 0.5 && uPass < 1.5 ? 0.022 : 0.0), 1.0);
  float kind = aA.x, ao = aA.y, s = aA.z;
  float size = uPx / w;
  vec3 L = normalize(vec3(-0.5, 0.62, 0.6));
  float diff = max(dot(n, L), 0.0);
  float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.5);
  float fog = mix(0.7, 1.0, smoothstep(-7.0, 3.0, q.z));
  if (kind < 1.5) {
    vec3 base = kind < 0.5 ? vec3(0.97, 0.36, 0.41) : vec3(0.36, 0.63, 1.0);
    vec3 hi = kind < 0.5 ? vec3(1.0, 0.72, 0.68) : vec3(0.72, 0.9, 1.0);
    float shade = (0.5 + 0.72 * diff) * mix(0.42, 1.0, ao);
    vCol = (base * shade + hi * (pow(diff, 6.0) * 0.35 + rim * 0.22 * ao)) * fog;
    vA = k * (0.82 + 0.18 * diff);
    size *= 0.82 + 0.4 * h;
    if (uPass > 0.5) size = uPx * 4.9 / w;
  } else {
    float lead = uPhase - s;
    float filled = step(0.0, lead) * uWash;
    float front = step(0.0, lead) * (1.0 - smoothstep(0.0, 0.045, lead));
    vec3 amber = vec3(1.0, 0.71, 0.26);
    vCol = mix(amber * 0.5, amber, filled) * (0.75 + 0.25 * diff) * fog + vec3(1.0, 0.95, 0.75) * front * 0.6;
    vA = k * (0.5 + 0.5 * filled);
    size *= 0.78;
    if (uPass > 1.5) { size = uPx * (3.2 + 3.0 * front) / w; vCol = amber * (0.07 * filled + 0.3 * front) * fog; vA = k; }
  }
  gl_PointSize = max(size, 1.0);
}`;
  const FS = `
precision mediump float; varying vec3 vCol; varying float vA; uniform float uPass;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  if (uPass > 1.5) { float g = (1.0 - d); gl_FragColor = vec4(vCol * g * g, 0.0); return; }
  float a = smoothstep(1.0, 0.55, d) * vA;
  gl_FragColor = vec4(vCol * a, a);
}`;
  function shader(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
  let prog, U = {};
  try {
    prog = gl.createProgram(); gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    ['aP', 'aN', 'aA'].forEach((n, i) => gl.bindAttribLocation(prog, i, n));
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    ['uR', 'uC', 'uS', 'uPx', 'uBeat', 'uPhase', 'uWash', 'uPass', 'uIntro'].forEach(n => U[n] = gl.getUniformLocation(prog, n));
  } catch (e) { console.warn(e); return fallback(); }

  let N = 0, NS = 0, ready = false, EXT = 17.5, SPAN = 16;
  const src = (host.dataset.src || 'assets/heart.bin');
  const xhr = new XMLHttpRequest(); xhr.open('GET', src); xhr.responseType = 'arraybuffer';
  xhr.onerror = fallback;
  xhr.onload = () => {
    if (!xhr.response || xhr.response.byteLength < 64) return fallback();
    const dv = new DataView(xhr.response);
    N = dv.getUint32(4, true); NS = dv.getUint32(24, true);
    const lo = [dv.getFloat32(8, true), dv.getFloat32(12, true), dv.getFloat32(16, true)]; EXT = dv.getFloat32(20, true);
    const data = new Float32Array(N * 9);
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < N; i++) {
      const o = 32 + i * 8, w = dv.getUint32(o, true), kind = w >>> 30;
      const p = [(w & 1023) / 1023 * EXT + lo[0], (w >>> 10 & 1023) / 1023 * EXT + lo[1], (w >>> 20 & 1023) / 1023 * EXT + lo[2]];
      let x = dv.getUint8(o + 4) / 255 * 2 - 1, y = dv.getUint8(o + 5) / 255 * 2 - 1, z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const ox = x; x = (1 - Math.abs(y)) * (x >= 0 ? 1 : -1); y = (1 - Math.abs(ox)) * (y >= 0 ? 1 : -1); }
      const l = Math.hypot(x, y, z) || 1;
      data.set([p[0], p[1], p[2], x / l, y / l, z / l, kind, dv.getUint8(o + 6) / 255, dv.getUint8(o + 7) / 255], i * 9);
      for (let j = 0; j < 3; j++) { mn[j] = Math.min(mn[j], p[j]); mx[j] = Math.max(mx[j], p[j]); }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); }
    gl.uniform3f(U.uC, (mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, -1.3); SPAN = Math.max(mx[1] - mn[1], (mx[0] - mn[0]) * 1.12, (mx[2] - mn[2]) * 1.12);
    ready = true; host.classList.add('ready'); t0 = 0; kick();
  };
  xhr.send();

  /* ---------- view ---------- */
  let W = 0, H = 0, dpr = 1;
  function layout() {
    const r = host.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(1, Math.round(r.width * dpr)); H = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H);
  }
  const q = new URLSearchParams(location.search);
  const view = { yaw: +(q.get('yaw') || 0), pitch: +(q.get('pitch') || 0), vy: 0, vp: 0 };
  const fixed = q.has('yaw');
  const ptr = { down: false, id: null, x: 0, y: 0, last: -1e9, used: false };
  host.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    ptr.down = true; ptr.id = e.pointerId; ptr.x = e.clientX; ptr.y = e.clientY; ptr.touch = e.pointerType !== 'mouse';
    if (!ptr.touch) host.setPointerCapture?.(e.pointerId);
    host.classList.add('grabbing'); kick();
  });
  host.addEventListener('pointermove', e => {
    if (!ptr.down || e.pointerId !== ptr.id) return;
    const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; ptr.x = e.clientX; ptr.y = e.clientY;
    const k = 4.4 / Math.max(240, host.clientWidth);
    view.vy = dx * k; view.yaw += view.vy;
    if (!ptr.touch) { view.vp = dy * k * 0.8; view.pitch = Math.max(-1.1, Math.min(1.1, view.pitch + view.vp)); }
    ptr.last = performance.now();
    if (!ptr.used) { ptr.used = true; host.classList.add('used'); }
    kick();
  });
  const up = e => { if (e.pointerId !== ptr.id) return; ptr.down = false; host.classList.remove('grabbing'); ptr.last = performance.now(); };
  host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
  host.addEventListener('keydown', e => {
    const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (!d) return;
    view.yaw += d * 0.26; ptr.last = performance.now(); ptr.used = true; host.classList.add('used'); kick(); e.preventDefault();
  });
  addEventListener('resize', () => { layout(); kick(); });

  /* ---------- draw ---------- */
  const BEAT = 1.08, BOLUS = 5.2;
  const beat = t => { const ph = (t % BEAT) / BEAT; return ph < 0.2 ? Math.sin(ph / 0.2 * Math.PI / 2) : Math.max(0, Math.cos((ph - 0.2) / 0.45 * Math.PI / 2)); };
  let t0 = 0, restYaw = 0;
  function draw(now) {
    if (!t0) t0 = now;
    const t = (now - t0) / 1000;
    layout();
    const idle = now - ptr.last;
    if (!ptr.down && !fixed) {
      view.yaw += view.vy; view.vy *= 0.93; view.pitch += view.vp; view.vp *= 0.9;
      view.pitch = Math.max(-1.1, Math.min(1.1, view.pitch));
      if (idle > 4500 && !reduce) {
        // ease home (nearest full turn), then sway gently
        const home = Math.round(view.yaw / (2 * Math.PI)) * 2 * Math.PI - 0.2 + 0.42 * Math.sin(t * 0.21);
        view.yaw += (home - view.yaw) * 0.018; view.pitch += (0.05 * Math.sin(t * 0.16) - view.pitch) * 0.018;
      }
    }
    const cy = Math.cos(view.yaw), sy = Math.sin(view.yaw), cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    // R = Rx(pitch) * Ry(yaw), column-major
    gl.uniformMatrix3fv(U.uR, false, [cy, sy * sp, -sy * cp, 0, cp, sp, sy, -cy * sp, cy * cp]);
    const fit = 2 / (SPAN * 1.17), m = Math.min(W, H);
    gl.uniform2f(U.uS, fit * m / W, fit * m / H);
    gl.uniform1f(U.uPx, Math.max(1.6 * dpr, m * fit / 2 * 0.068));
    gl.uniform1f(U.uBeat, reduce || fixed ? 0 : beat(t));
    const ph = reduce || fixed ? 1.2 : ((Math.max(0, t - 1.6)) % BOLUS) / BOLUS * 1.75;
    gl.uniform1f(U.uPhase, ph);
    gl.uniform1f(U.uWash, ph > 1.35 ? Math.max(0.0, 1 - (ph - 1.35) / 0.36) : 1);
    const intro = reduce || fixed ? 1 : Math.min(1, t / 2.2);
    gl.uniform1f(U.uIntro, intro);

    gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.colorMask(true, true, true, true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    if (intro >= 1) {                      // depth shell so far-side dots don't show through
      gl.disable(gl.BLEND); gl.colorMask(false, false, false, false); gl.depthFunc(gl.LESS);
      gl.uniform1f(U.uPass, 1); gl.drawArrays(gl.POINTS, 0, NS);
      gl.colorMask(true, true, true, true);
    }
    gl.depthMask(false); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1f(U.uPass, 0); gl.drawArrays(gl.POINTS, 0, N);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(U.uPass, 2); gl.drawArrays(gl.POINTS, NS, N - NS);
  }

  /* ---------- run while visible ---------- */
  let visible = true, running = false;
  function frame(now) {
    if (!ready || !visible) { running = false; return; }
    draw(now);
    const moving = ptr.down || Math.abs(view.vy) > 1e-4 || Math.abs(view.vp) > 1e-4;
    if (reduce && !moving) { running = false; return; }
    requestAnimationFrame(frame);
  }
  function kick() { if (!running && ready && visible) { running = true; requestAnimationFrame(frame); } }
  new IntersectionObserver(es => { visible = es[0].isIntersecting; kick(); }).observe(host);
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; fallback(); });
})();
