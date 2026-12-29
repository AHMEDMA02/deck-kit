/* =====================================================================
   FILM: a small 3D film engine for one slide of a deck (window.FILM).
   Plain WebGL2, no library, no network: works from a double-clicked file.

   Opt-in. build.mjs embeds this file only when the deck folder holds a
   film.js, so every other deck stays exactly as it was. Guide: FILM.md.

   One idea holds it together: every frame is a pure function of the film
   time t. Nothing is simulated step by step, so the film can be paused,
   scrubbed, replayed, sent to the presenter window or sampled by the
   sound script, and a dropped frame never breaks anything.

   Parts: 1 maths · 2 colour and light · 3 meshes and paths · 4 camera and
   tempo · 5 particles · 6 shaders · 7 renderer · 8 text over the picture ·
   9 soundtrack · 10 player · 11 controls on the slide
   ===================================================================== */
(function () {
'use strict';
const W = 1920, H = 1080, PI = Math.PI, TAU = PI * 2;

/* ---------------- 1 · maths ---------------- */
const cl = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const seg = (t, a, b) => cl((t - a) / (b - a));                                  // 0 → 1 while t goes from a to b
const mix = (a, b, k) => a + (b - a) * k;
const sm = (x) => { x = cl(x); return x * x * (3 - 2 * x); };                      // ease in and out
const smr = (x) => { x = cl(x); return x * x * x * (x * (x * 6 - 15) + 10); };     // same, softer ends
const eo = (x) => 1 - Math.pow(1 - cl(x), 4);                                      // ease out
const win = (t, a, b, i = 0.4, o = 0.3) => eo(seg(t, a, a + i)) * (1 - sm(seg(t, b - o, b))); // in at a, gone at b
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const nrm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
const rng = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; // seeded: never Math.random()
/* 4 × 4 matrices, column-major. chain(a, b, c) applies c first */
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const chain = (...m) => m.reduce(mul);
const mT = (x, y, z) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const mS = (x, y = x, z = x) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]);
const mX = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); };
const mY = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };
const mZ = (a) => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
const mB = (f, u, p) => { const r = cross(f, u); return new Float32Array([...f, 0, ...u, 0, ...r, 0, ...p, 1]); }; // frame: forward (x), up (y), position
const xf = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const turn3 = (m, v) => sub(xf(m, v), [m[12], m[13], m[14]]); // rotates and scales a direction, without moving it
const persp = (fov, asp, n, f, sx, sy) => { const t = 1 / Math.tan(fov / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, -sx, -sy, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0]); };
const ortho = (r, n, f) => new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]);
const viewM = (e, r, u, f) => new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, e), -dot(u, e), dot(f, e), 1]);
/* smooth value noise, for terrain and colour variation: noise(x, z) in 0..1, fbm adds octaves */
const makeNoise = (seed = 7) => {
  const R = rng(seed), tab = new Float32Array(4096).map(() => R());
  const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = sm(x - i), v = sm(z - j), g = (a, b) => tab[(((j + b) & 63) << 6) + ((i + a) & 63)]; return mix(mix(g(0, 0), g(1, 0), u), mix(g(0, 1), g(1, 1), u), v); };
  return { noise, fbm: (x, z, n = 4) => { let a = 1, s = 0, k = 0; for (let i = 0; i < n; i++) { s += a * noise(x, z); k += a; x = x * 2.03 + 17.1; z = z * 2.03 + 9.7; a *= 0.5; } return s / k; } };
};

/* ---------------- 2 · colour and light ---------------- */
const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.substr(i, 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
const c3 = (h, k = 1) => lin(h).map((v) => v * k); // '#rrggbb' → linear light, what meshes and lamps expect
/* daylight at an hour (0–24): sun, sky, ambient, stars. Spread it and override what the scene needs */
const daylight = (hour, { azimuth = 0.6, fog = 0.004 } = {}) => {
  const p = ((hour - 6) / 12) * PI, e = Math.sin(p), d = nrm([Math.cos(p) * Math.cos(azimuth) - 0.35 * Math.sin(azimuth), e * 0.9, Math.cos(p) * Math.sin(azimuth) + 0.35 * Math.cos(azimuth)]), y = d[1];
  const day = sm(seg(y, -0.04, 0.34)), up = sm(seg(y, -0.03, 0.07)), dusk = Math.exp(-((y - 0.02) ** 2) / 0.022), moon = sm(seg(-y, 0.02, 0.2));
  const sunC = y > -0.03 ? lerp3([1.9, 0.62, 0.2], [2.7, 2.25, 1.65], sm(seg(y, 0, 0.42))).map((v) => v * up) : [0.10, 0.145, 0.24].map((v) => v * moon);
  const zenith = lerp3(lerp3([0.005, 0.010, 0.028], [0.07, 0.095, 0.19], dusk), [0.085, 0.21, 0.46], day), horizon = lerp3(lerp3([0.016, 0.025, 0.052], [0.72, 0.31, 0.13], dusk * (1 - day * 0.6)), [0.45, 0.56, 0.66], day);
  return { sun: y > -0.03 ? d : nrm([-d[0], Math.max(0.4, -y), 0.5]), sunC, zenith, horizon, ambUp: [0, 1, 2].map((i) => zenith[i] * 0.34 + horizon[i] * 0.34 + 0.008 + sunC[i] * 0.03), ambDown: [0, 1, 2].map((i) => horizon[i] * 0.10 + sunC[i] * 0.05 + 0.003), night: 1 - sm(seg(y, -0.16, 0.06)), fog };
};
/* the pack's colours and fonts, read from the page; the defaults serve the sound script, which runs without one */
const DEF = { accent: '#4c8dff', ink: '#f4f5f7', font: { display: 'sans-serif', text: 'sans-serif', mono: 'monospace' } };
const palette = () => {
  if (typeof document === 'undefined') return DEF;
  const cs = getComputedStyle(document.documentElement), x = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
  const probe = document.createElement('i'); document.body.append(probe);
  const hex = (v, d) => { if (!cs.getPropertyValue(v)) return d; probe.style.color = `var(${v})`; x.fillStyle = '#000'; x.fillStyle = getComputedStyle(probe).color; x.fillRect(0, 0, 1, 1); return '#' + [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n.toString(16).padStart(2, '0')).join(''); };
  /* text always sits on a dark veil: a pack accent too dark for it is lifted until it reads (4.5:1) */
  const lum = (h) => { const [r, g, b] = lin(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, lift = (h) => { for (let i = 0; i < 12 && (lum(h) + 0.05) / 0.056 < 4.5; i++) h = '#' + [1, 3, 5].map((k) => Math.round(mix(parseInt(h.substr(k, 2), 16), 255, 0.14)).toString(16).padStart(2, '0')).join(''); return h; };
  const accent = lift(hex('--sel', DEF.accent)), f = (v, d) => cs.getPropertyValue(v).trim() || d; probe.remove();
  return { accent, ink: DEF.ink, font: { display: f('--font-display', 'sans-serif'), text: f('--font-text', 'sans-serif'), mono: f('--font-mono', 'monospace') } };
};

/* ---------------- 3 · meshes and paths ---------------- */
/* materials: last argument of every shape */
const M = { matte: 0, gloss: 1, glow: 2, water: 3, flow: 4, soft: 5 };
/* triangle soup: position, normal, colour, material. Shapes are closed around a centre, so normals always face out */
class Mesh {
  constructor() { this.d = []; this.m = mT(0, 0, 0); this.stack = []; }
  push(...m) { this.stack.push(this.m); this.m = chain(this.m, ...m); return this; }
  pop() { this.m = this.stack.pop(); return this; }
  tri(a, b, c, c0, col, mat = 0, uv) { // c0: a point inside the shape; uv: one value triple per corner, instead of the colour
    let A = xf(this.m, a), B = xf(this.m, b), C = xf(this.m, c); const O = xf(this.m, c0); let n = nrm(cross(sub(B, A), sub(C, A))), v = uv || [col, col, col];
    if (dot(n, sub(lerp3(lerp3(A, B, 0.5), C, 0.3333), O)) < 0) { [B, C] = [C, B]; v = [v[0], v[2], v[1]]; n = [-n[0], -n[1], -n[2]]; }
    [A, B, C].forEach((p, i) => this.d.push(...p, ...n, ...v[i], mat)); return this;
  }
  quad(a, b, c, d, c0, col, mat, uv) { this.tri(a, b, c, c0, col, mat, uv && [uv[0], uv[1], uv[2]]); return this.tri(a, c, d, c0, col, mat, uv && [uv[0], uv[2], uv[3]]); }
  hull(bot, top, col, mat) { // two outlines with the same number of points, joined
    const n = bot.length, mid = (l) => l.reduce((s, p) => add(s, p, 1 / l.length), [0, 0, 0]), cb = mid(bot), ct = mid(top), cen = lerp3(cb, ct, 0.5);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(bot[i], bot[j], top[j], top[i], cen, col, mat); this.tri(bot[i], bot[j], cb, cen, col, mat); this.tri(top[i], top[j], ct, cen, col, mat); } return this;
  }
  /* box: centre, then size */
  box(x, y, z, sx, sy, sz, col, mat) { const a = sx / 2, b = sy / 2, c = sz / 2, f = (q) => [[x - a, q, z - c], [x + a, q, z - c], [x + a, q, z + c], [x - a, q, z + c]]; return this.hull(f(y - b), f(y + b), col, mat); }
  /* prism: a convex outline [[x, y], …] pushed along z */
  prism(pts, z0, z1, col, mat) { return this.hull(pts.map(([x, y]) => [x, y, z0]), pts.map(([x, y]) => [x, y, z1]), col, mat); }
  /* cylinder from p0 to p1 with n sides; r1 = 0.001 makes a cone */
  cyl(p0, p1, r0, r1, n, col, mat) { const f = nrm(sub(p1, p0)), r = nrm(cross(f, Math.abs(f[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), u = cross(r, f), ring = (p, q) => Array.from({ length: n }, (_, i) => add(add(p, r, q * Math.cos((i / n) * TAU)), u, q * Math.sin((i / n) * TAU))); return this.hull(ring(p0, r0), ring(p1, r1), col, mat); }
  /* smooth surface of revolution around y: profile [[radius, y], …] from bottom to top */
  lathe(prof, n, col, mat = 0) {
    const N = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(prof.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
    const v = (i, j) => { const t = (j / n) * TAU, c = Math.cos(t), s = Math.sin(t); return [...xf(this.m, [prof[i][0] * c, prof[i][1], prof[i][0] * s]), ...nrm(turn3(this.m, [N[i][0] * c, N[i][1], N[i][0] * s])), ...col, mat]; };
    for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < n; j++) { const a = v(i, j), b = v(i, j + 1), c = v(i + 1, j + 1), d = v(i + 1, j); this.d.push(...a, ...d, ...b, ...b, ...d, ...c); } return this;
  }
  ball(p, r, col, mat, n = 14) { const k = n >> 1; this.push(mT(...p)); this.lathe(Array.from({ length: k + 1 }, (_, i) => { const a = -PI / 2 + (i / k) * PI; return [Math.max(1e-4, Math.cos(a) * r), Math.sin(a) * r]; }), n, col, mat); return this.pop(); }
  /* round cable along a path(); with M.flow it carries light pulses, see put(…, { flow }) */
  tube(path, r, { n = 6, step = path.L / 80, col = [1, 1, 1], mat = 0 } = {}) {
    const K = Math.max(1, Math.ceil(path.L / step)), ring = (i) => { const s = (path.L * i) / K, p = path.at(s), f = path.dir(s), q = nrm(cross(f, Math.abs(f[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0])), u = cross(q, f); return Array.from({ length: n }, (_, j) => { const a = (j / n) * TAU, d = add(q.map((v) => v * Math.cos(a)), u, Math.sin(a)); return [...xf(this.m, add(p, d, r)), ...nrm(turn3(this.m, d)), ...(mat === M.flow ? [s, j / n, 0] : col), mat]; }); };
    let a = ring(0); for (let i = 1; i <= K; i++) { const b = ring(i); for (let j = 0; j < n; j++) { const k = (j + 1) % n; this.d.push(...a[j], ...a[k], ...b[j], ...b[j], ...a[k], ...b[k]); } a = b; } return this;
  }
  /* copies another mesh in, moved by a matrix: bake a forest, a crowd or a street into one draw call */
  add(o, m = mT(0, 0, 0)) { const q = mul(this.m, m), d = o.d; for (let i = 0; i < d.length; i += 10) { const p = xf(q, [d[i], d[i + 1], d[i + 2]]), n = nrm(turn3(q, [d[i + 3], d[i + 4], d[i + 5]])); this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], d[i + 6], d[i + 7], d[i + 8], d[i + 9]); } return this; }
}
/* ground: height(x, z) over a square, color(x, z, y, normal) per vertex, smooth normals */
const ground = ({ size, n = 160, height, color, mat = 0 }) => {
  const d = new Float32Array((n + 1) * (n + 1) * 10), i = [], e = size / n; let k = 0;
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const x = (a / n - 0.5) * size, z = (b / n - 0.5) * size, y = height(x, z), N = nrm([height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)]); d.set([x, y, z, ...N, ...color(x, z, y, N), mat], k); k += 10; if (a < n && b < n) { const q = b * (n + 1) + a; i.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
  return { d, i };
};
/* curve through points, measured by its length: at(s) position, dir(s) heading, L total length */
const path = (P, smooth = true) => {
  const q = [], g = (i) => P[cl(i, 0, P.length - 1)], n = smooth ? 24 : 1;
  for (let i = 0; i < P.length - 1; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); for (let j = 0; j < n; j++) { const u = j / n; q.push(smooth ? [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)) : b); } } q.push(P[P.length - 1]);
  const cum = [0]; for (let i = 1; i < q.length; i++) cum.push(cum[i - 1] + len(sub(q[i], q[i - 1]))); const L = cum[cum.length - 1];
  const at = (s) => { s = cl(s, 0, L); let a = 0, b = q.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (cum[m] <= s) a = m; else b = m; } return lerp3(q[a], q[b], (s - cum[a]) / Math.max(1e-9, cum[b] - cum[a])); };
  return { L, at, dir: (s) => nrm(sub(at(Math.min(L, s + L * 0.002)), at(Math.max(0, s - L * 0.002)))), points: q };
};

/* ---------------- 4 · camera and tempo ---------------- */
/* keys: [t, target, azimuth°, elevation°, distance, fov°, shiftX, shiftY], times increasing. One continuous shot.
   target: [x, y, z], or a function of t to follow something. shift moves the subject off centre, to leave room for text.
   options: sway (hand-held, 0.002 is plenty), shake(t) (impacts), floor(x, z) (never go below the ground) */
const camera = (keys, { sway = 0, shake, floor, clear = 0.4 } = {}) => {
  const K = keys.map((q) => { const c = [...q]; c[4] = Math.log(c[4]); while (c.length < 8) c.push(0); return c; }), aim = (q, t) => (typeof q[1] === 'function' ? q[1](t) : q[1]);
  K.forEach((q, i) => { if (i && q[0] <= K[i - 1][0]) throw new Error(`FILM.camera: key times must increase (${K[i - 1][0]} then ${q[0]})`); });
  const Z = K.map((q, i) => q.map((v, j) => { if (j < 2 || !i || i === K.length - 1) return 0; const a = (v - K[i - 1][j]) / (q[0] - K[i - 1][0]), b = (K[i + 1][j] - v) / (K[i + 1][0] - q[0]); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); })); // no overshoot between keys
  return (t) => {
    let i = 0; while (i < K.length - 2 && K[i + 1][0] <= t) i++;
    const a = K[i], b = K[i + 1] || a, h = b[0] - a[0] || 1, x = cl((t - a[0]) / h), x2 = x * x, x3 = x2 * x, v = (j) => (2 * x3 - 3 * x2 + 1) * a[j] + (x3 - 2 * x2 + x) * h * Z[i][j] + (-2 * x3 + 3 * x2) * b[j] + (x3 - x2) * h * (Z[i + 1] || Z[i])[j];
    const az = (v(2) * PI) / 180, el = (v(3) * PI) / 180, d = Math.exp(v(4)), n = (f, p) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 1.73 + p * 2.1) * 0.4, k = shake ? shake(t) : 0;
    const at = add(lerp3(aim(a, t), aim(b, t), smr(x)), [(n(41, 1) * k + n(0.5, 1) * sway) * d, (n(47, 2) * k + n(0.62, 2) * sway) * d, n(37, 3) * k * d]), ce = Math.cos(el), se = Math.sin(el), sa = Math.sin(az), ca = Math.cos(az);
    const eye = add(at, [ce * sa, se, ce * ca], d); if (floor) eye[1] = Math.max(eye[1], floor(eye[0], eye[2]) + clear);
    const f = nrm(sub(at, eye)), r = [ca, 0, -sa], u = el > 1.5 ? [-se * sa, ce, -se * ca] : nrm(cross(r, f)); return { at, eye, r, u, f, d, el, fov: (v(5) * PI) / 180, sx: v(6), sy: v(7) };
  };
};
/* simulated time: rates [[t, speed], …] (1 = normal, 0 = frozen, 0.3 = slow motion). Returns S(t), its integral.
   Also the way to make anything speed up smoothly: angle = tempo([[5, 0.2], [9, 2]])(t) */
const tempo = (rates, open = 0, end = 120) => {
  const N = 240, tab = new Float64Array(Math.ceil((end + 10 - open) * N) + 2), rate = (t) => { if (t <= rates[0][0]) return rates[0][1]; let i = 0; while (i < rates.length - 2 && rates[i + 1][0] < t) i++; const a = rates[i], b = rates[i + 1] || a; return mix(a[1], b[1], sm(seg(t, a[0], b[0] === a[0] ? a[0] + 1 : b[0]))); };
  for (let i = 1; i < tab.length; i++) tab[i] = tab[i - 1] + rate(open + (i - 0.5) / N) / N;
  return (t) => { const x = cl((t - open) * N, 0, tab.length - 1.001), i = Math.floor(x); return mix(tab[i], tab[i + 1], x - i); };
};

/* ---------------- 5 · particles ----------------
   Written once, moved by the graphics card:
     particles((group, R) => group(t0, t1, (emit) => emit(kind, where, when, velocity, life, size0, size1, { drag, gravity, bright, color })))
   kinds: smoke dust fire spark mote glow streak. A group is drawn only between t0 and t1; R is a seeded random */
const KIND = { fire: 0, smoke: 1, spark: 2, dust: 3, mote: 4, glow: 5, streak: 6 };
const row = (k, o, birth, v, life, s0, s1, { drag = 0.5, gravity = 0, bright = 1, color = [1, 1, 1] } = {}, a = 0.5, b = 0.5) => { if (!(k in KIND)) throw new Error(`FILM particles: unknown kind "${k}"`); return [o[0], o[1], o[2], birth, v[0], v[1], v[2], life, s0, s1, drag, gravity, KIND[k], a, b, bright, ...color, 0]; };
const particles = (fn, seed = 4) => { const R = rng(seed), d = [], groups = []; fn((t0, t1, f) => { const a = d.length / 20; f((...q) => { while (q.length < 8) q.push(undefined); d.push(...row(...q, R(), R())); }); groups.push({ t0, t1, a, n: d.length / 20 - a }); }, R); return { data: new Float32Array(d), groups }; };

/* ---------------- 6 · shaders ---------------- */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform float uT; const float PI=3.14159265;
`;
const LIGHT = `
uniform vec3 uEye,uSun,uSunC,uAmbU,uAmbD,uZen,uHor; uniform mat4 uSM; uniform sampler2DShadow uShadow; uniform vec4 uPL[4]; uniform vec3 uPC[4]; uniform float uFog,uNight,uSO,uSB;
vec3 sky(vec3 d){ float h=max(d.y,0.); vec3 c=mix(uHor,uZen,1.-exp(-h*4.2)); float s=max(dot(d,uSun),0.), a=s*s*s; a*=a; float b=a*a; b*=b; b*=b; return c+uSunC*(a*.07+b*.28)*(1.-uNight); }
float shadow(vec3 w, vec3 n){ vec3 p=(uSM*vec4(w+n*uSO,1.)).xyz; float m=max(max(abs(p.x),abs(p.y)),abs(p.z)); if(m>.995) return 1.; p=p*.5+.5; p.z-=uSB; const float e=1./1536.; float s=.25*(texture(uShadow,p+vec3(-.9,-.3,0.)*e)+texture(uShadow,p+vec3(.3,-.9,0.)*e)+texture(uShadow,p+vec3(.9,.3,0.)*e)+texture(uShadow,p+vec3(-.3,.9,0.)*e)); return mix(s,1.,smoothstep(.85,.99,m)); }
vec3 light(vec3 alb, vec3 n, vec3 w, float gloss, float spec, float wr){
  float sh=shadow(w,n), nl=max((dot(n,uSun)+wr)/(1.+wr),0.), fr=1.-max(dot(n,normalize(uEye-w)),0.); vec3 v=normalize(uEye-w), h=normalize(v+uSun); fr*=fr; fr*=fr;
  vec3 c=alb*(mix(uAmbD,uAmbU,n.y*.5+.5)+uSunC*nl*sh)+uSunC*pow(max(dot(n,h),0.),gloss)*spec*nl*sh; if(fr>.004) c+=sky(reflect(-v,n))*fr*(.10+spec);
  for(int i=0;i<4;i++){ if(uPL[i].w<=0.) continue; vec3 d=uPL[i].xyz-w; float l=dot(d,d); c+=(alb*(max(dot(n,d/sqrt(l+.0001)),0.)*.85+.15)+spec*.12)*uPC[i]*uPL[i].w/(.12+l); }
  return c; }
vec3 fog(vec3 c, vec3 w){ if(uFog<.00001) return c; vec3 d=w-uEye; float l=length(d); d/=l; d.y=max(d.y,.015); return mix(c,sky(d),1.-exp(-pow(l*uFog,1.35))); }
`;
const QUAD_VS = HEAD + `layout(location=0) in vec2 aQ; out vec2 vQ; void main(){ vQ=aQ; gl_Position=vec4(aQ,0.,1.); }`;
const FAR_VS = HEAD + `layout(location=0) in vec2 aQ; out vec2 vQ; void main(){ vQ=aQ; gl_Position=vec4(aQ,1.,1.); }`;
const OBJ_VS = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in float aM;
uniform mat4 uVP,uM; uniform float uSway; out vec3 vW,vN,vC,vO; flat out int vM; invariant gl_Position;
void main(){ vec3 p=aP; vM=int(aM+.5); vO=aP; vC=aC; if(vM==5&&uSway>0.){ vec3 o=(uM*vec4(0.,0.,0.,1.)).xyz; p.x+=sin(uT*1.7+o.x*.7+aP.z*.35+aP.x*.25)*uSway*max(aP.y,0.); }
  vec4 w=uM*vec4(p,1.); vW=w.xyz; vN=mat3(uM)*aN; gl_Position=uVP*w; }`;
/* reveal (a rising edge) and fade (dissolve) apply to the picture and to the shadow alike */
const CUT = `uniform float uScan,uFade; uniform vec4 uFlow;
float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void cut(vec3 w, vec3 c, int m){ if(w.y>uScan) discard; if(uFade>0.&&hash(floor(gl_FragCoord.xy))<uFade) discard; if(m==4&&c.x>uFlow.x) discard; }
`;
const CUT_FS = HEAD + CUT + `in vec3 vW,vC; flat in int vM; void main(){ cut(vW,vC,vM); }`;
const OBJ_FS = HEAD + LIGHT + CUT + `
in vec3 vW,vN,vC,vO; flat in int vM; out vec4 O; uniform sampler2D uNoise; uniform vec3 uTint; uniform float uGlow,uGrain; uniform vec4 uEdge;
void main(){ cut(vW,vC,vM); vec3 n=normalize(vN), alb=vC*uTint; if(dot(n,uEye-vW)<0.) n=-n;
  if(vM==2){ O=vec4(fog(alb*uGlow,vW),1.); return; }
  if(vM==4){ float d=vC.x-uFlow.y, a=d>0.?exp(-d*d/(uFlow.z*uFlow.z*.04)):exp(d/uFlow.z); O=vec4(fog(uTint*(uGlow*.35+uFlow.w*a),vW),1.); return; }
  if(vM==3){ float l=length(uEye-vW), k=1./(1.+l*.018); vec2 p=vW.xz; vec3 a=texture(uNoise,p*.031+uT*vec2(.006,.004)).rgb, b=texture(uNoise,p*.11-uT*vec2(.011,-.008)).gbr, c=texture(uNoise,p*.37+uT*vec2(.03,.02)).brg;
    n=normalize(vec3(((a.r-.5)*.34+(b.r-.5)*.34+(c.r-.5)*.30)*k,1.,((a.g-.5)*.34+(b.g-.5)*.34+(c.g-.5)*.30)*k)); vec3 v=normalize(uEye-vW), r=reflect(-v,n); r.y=abs(r.y); float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);
    vec3 q=alb*(uAmbU*1.2+uSunC*max(uSun.y,0.)*.35*shadow(vW,vec3(0.,1.,0.))); q=mix(q,sky(r),f)+uSunC*pow(max(dot(r,uSun),0.),220.)*2.2; for(int i=0;i<4;i++){ if(uPL[i].w<=0.) continue; vec3 d=uPL[i].xyz-vW; q+=uPC[i]*uPL[i].w*pow(max(dot(r,normalize(d)),0.),60.)/(1.+dot(d,d)*.05); } O=vec4(fog(q,vW),1.); return; }
  if(uGrain>0.) alb*=1.+uGrain*(texture(uNoise,(vO.xz+vO.yy*.7)*.23).r*.6+texture(uNoise,(vO.xy+vO.zz*.6)*1.1).g*.4-.5);
  vec3 c=vM==1?light(alb,n,vW,52.,.45,0.):vM==5?light(alb,n,vW,10.,.02,.45):light(alb,n,vW,14.,.04,0.);
  if(uScan<9e8){ float d=uScan-vW.y; c+=uEdge.rgb*(exp(-d*uEdge.w*6.)*3.+exp(-d*uEdge.w)*.3); } O=vec4(fog(c,vW),1.); }`;
const SKY_FS = HEAD + LIGHT + `in vec2 vQ; out vec4 O; uniform vec3 uR,uU,uF; uniform vec4 uLens; uniform sampler2D uNoise; uniform float uCloud;
void main(){ vec3 d=normalize(uF+uR*(vQ.x-uLens.z)*uLens.x+uU*(vQ.y-uLens.w)*uLens.y), e=d; e.y=max(e.y,0.); vec3 c=sky(normalize(e)); c+=uSunC*smoothstep(.9994,.9998,dot(d,uSun))*7.*step(0.,d.y)*(1.-uNight*.6);
  vec2 q=d.xz/(max(d.y,.02)+.22); float k=texture(uNoise,q*.10+vec2(uT*.0016,0.)).r*.65+texture(uNoise,q*.27+vec2(uT*.003,0.)).g*.35; c=mix(c,uHor*1.15+uSunC*.10,smoothstep(.50,.80,k)*uCloud*smoothstep(.02,.18,d.y)*(1.-uNight*.85));
  if(uNight>.02&&d.y>0.){ vec3 g=d*95., i=floor(g), f=fract(g)-.5; float h=fract(sin(dot(i,vec3(12.9898,78.233,37.719)))*43758.5453); if(h>.965){ float s=smoothstep(.30,0.,length(f)); c+=vec3(.8,.9,1.)*s*s*(h-.965)*42.*uNight*smoothstep(0.,.2,d.y); } } O=vec4(c,1.); }`;
/* particles: closed-form motion, the age comes from the film time */
const PART_VS = HEAD + `
layout(location=0) in vec2 aQ; layout(location=1) in vec4 iO; layout(location=2) in vec4 iV; layout(location=3) in vec4 iS; layout(location=4) in vec4 iK; layout(location=5) in vec4 iC;
uniform mat4 uVP; uniform vec3 uEye,uR,uU; uniform float uPT; out vec2 vQ; out vec4 vK; out vec3 vW,vC; out float vA;
void main(){ float a=uPT-iO.w, k=a/iV.w; if(a<0.||k>=1.){ gl_Position=vec4(2.,2.,2.,1.); return; } float dr=max(iS.z,.001), f=(1.-exp(-dr*a))/dr; vec3 p=iO.xyz+iV.xyz*f; p.y-=.5*iS.w*a*a; vec3 vel=iV.xyz*exp(-dr*a); vel.y-=iS.w*a;
  int kd=int(iK.x+.5); float s=mix(iS.x,iS.y,kd==5||kd==6?k:1.-exp(-3.2*k)); vec3 r=uR,u=uU; if(kd==4) p+=vec3(sin(a*.31+iK.y*40.),sin(a*.23+iK.z*50.),cos(a*.27+iK.y*70.))*.6;
  if(kd==2||kd==6){ vec3 vd=normalize(p-uEye); float sp=length(vel); if(sp>.02){ u=vel/sp; r=normalize(cross(u,vd)); if(kd==6){ u*=iS.y/max(iS.x,.0001); s=iS.x; } else u*=min(sp*.045,.6)/max(s,.0001)*.5+1.; } }
  else { float g=iK.z*6.283+a*(iK.y-.5)*1.2, c=cos(g), n=sin(g); r=uR*c+uU*n; u=uU*c-uR*n; } p+=(r*aQ.x+u*aQ.y)*s; vQ=aQ; vK=vec4(iK.x,iK.y,k,iK.w); vC=iC.rgb; vW=p; vA=a; gl_Position=uVP*vec4(p,1.); }`;
const PART_FS = HEAD + `
in vec2 vQ; in vec4 vK; in vec3 vW,vC; in float vA; out vec4 O; uniform sampler2D uNoise,uDepth; uniform vec2 uRes,uNF; uniform vec3 uSunC,uAmbU,uSunS; uniform float uSoft; uniform vec4 uPL[4]; uniform vec3 uPC[4];
float ld(float z){ z=z*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
void main(){ float pd=ld(gl_FragCoord.z), df=ld(texture(uDepth,gl_FragCoord.xy/uRes).r)-pd, r=length(vQ), k=vK.z; int kd=int(vK.x+.5); if(kd!=5&&df<0.) discard; if(kd!=6&&r>1.) discard;
  float nf=smoothstep(uNF.x,uNF.x*8.,pd), ne=texture(uNoise,vQ*.21+vK.y*7.13+vec2(0.,vA*.03)).r, n2=texture(uNoise,vQ*.5+vK.y*3.7).g, soft=clamp(df*uSoft,0.,1.)*nf;
  if(kd==0){ float m=smoothstep(1.,.25,r+(ne-.5)*1.25)*smoothstep(1.,.72,r)*(1.-smoothstep(.35,1.,k)), h=m*(1.-k*.75)+(.5-r)*.35; vec3 c=mix(vec3(.75,.06,.01),vec3(1.,.36,.06),smoothstep(.15,.7,h)); c=mix(c,vec3(1.,.74,.40),smoothstep(.75,1.2,h)); O=vec4(c*vC*m*(1.5*(1.-k)+.3)*vK.w*soft,m*.86*soft); }
  else if(kd==1||kd==3){ float m=smoothstep(1.,.15,r+(ne-.5)*1.1+(n2-.5)*.35)*smoothstep(1.,.75,r), f=smoothstep(0.,.10,k)*(1.-smoothstep(.45,1.,k)), lit=clamp(dot(vec3(vQ,sqrt(max(0.,1.-r*r))),uSunS)*.62+.45+(ne-.5)*.8,0.,1.); vec3 b=vC*(kd==1?.55:.62), c=b*(uAmbU*1.1+uSunC*(.10+lit*.46)); for(int i=0;i<4;i++){ if(uPL[i].w<=0.) continue; vec3 d=uPL[i].xyz-vW; c+=b*uPC[i]*uPL[i].w*.5/(.3+dot(d,d)); } float a=m*f*.6*vK.w*soft; O=vec4(c*a,a); }
  else if(kd==2){ float m=(1.-smoothstep(0.,1.,abs(vQ.x)))*(1.-smoothstep(.2,1.,abs(vQ.y)))*smoothstep(0.,.07,vA); O=vec4(vC*mix(vec3(1.,.26,.04),vec3(1.,.66,.28),1.-k)*m*(1.-k)*4.*vK.w*nf,0.); }
  else if(kd==4){ O=vec4(vC*smoothstep(1.,.2,r)*smoothstep(0.,.1,k)*(1.-smoothstep(.85,1.,k))*vK.w*nf,0.); }
  else if(kd==6){ float m=(1.-smoothstep(0.,1.,abs(vQ.x)))*smoothstep(1.,0.,abs(vQ.y))*smoothstep(0.,.2,k)*(1.-smoothstep(.7,1.,k)); O=vec4(vC*m*vK.w*soft,0.); }
  else { float s=clamp(df*uSoft*.5+1.,0.,1.); O=vec4(vC*max(exp(-r*r*5.5)-.004,0.)*(1.+2.*exp(-r*r*26.))*vK.w*nf*s,0.); } }`;
const DOWN_FS = HEAD + `in vec2 vQ; out vec4 O; uniform sampler2D uTex; uniform vec2 uPx; uniform float uThr;
void main(){ vec2 u=vQ*.5+.5; vec3 c=vec3(0.); for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)*2.-1.; c+=min(texture(uTex,u+o*uPx).rgb,vec3(12.)); } c*=.25; if(uThr>0.) c*=smoothstep(uThr,uThr*2.6,max(c.r,max(c.g,c.b))); O=vec4(c,1.); }`;
const UP_FS = HEAD + `in vec2 vQ; out vec4 O; uniform sampler2D uTex; uniform vec2 uPx; uniform float uK;
void main(){ vec2 u=vQ*.5+.5; vec3 c=texture(uTex,u).rgb*.25; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1)*2.-1.; c+=texture(uTex,u+o*uPx*1.3).rgb*.1875; } O=vec4(c*uK,1.); }`;
const COMP_FS = HEAD + `in vec2 vQ; out vec4 O; uniform sampler2D uScene,uBloom,uNoise,uDepth,uB1,uB2; uniform float uDark,uExp,uSat,uFlash; uniform vec3 uDof; uniform vec2 uNF;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
vec3 toS(vec3 c){ c=clamp(c,0.,1.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
float ld(float z){ z=z*2.-1.; return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x)); }
void main(){ vec2 u=vQ*.5+.5; vec3 c=texture(uScene,u).rgb; if(uDof.y>0.){ float k=clamp(abs(1.-uDof.x/ld(texture(uDepth,u).r))*uDof.y-uDof.z,0.,1.); if(k>.01) c=mix(mix(c,texture(uB1,u).rgb,smoothstep(0.,.42,k)),texture(uB2,u).rgb,smoothstep(.36,1.,k)); }
  c+=texture(uBloom,u).rgb*.45; c=aces(c*uExp); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,uSat); c*=1.-smoothstep(.34,1.1,length(vQ*vec2(.80,.74)))*.45; c+=uFlash; c*=1.-uDark; O=vec4(toS(c)+(texture(uNoise,gl_FragCoord.xy/256.+fract(uT*7.3)).r-.5)*.018,1.); }`;

/* ---------------- 7 · renderer ---------------- */
const UNIT = { uNoise: 0, uShadow: 1, uDepth: 2, uScene: 3, uTex: 3, uBloom: 4, uB1: 5, uB2: 6 }, NG = 400;
const PUT = { uTint: [1, 1, 1], uGlow: 1, uFade: 0, uScan: 1e9, uSway: 0, uGrain: 0, uFlow: [1e9, -1e9, 1, 0], uEdge: [0, 0, 0, 1] };
function Scene(glc, cv, film, opt = {}) {
  const gl = glc.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL2 is not available');
  const par = gl.getExtension('KHR_parallel_shader_compile'), T = film.T; glc.width = W; glc.height = H;
  const mk = (vs, fs) => { const p = gl.createProgram(); for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); gl.attachShader(p, o); } gl.linkProgram(p); return { p, u: null }; };
  const P = { obj: mk(OBJ_VS, OBJ_FS), cut: mk(OBJ_VS, CUT_FS), part: mk(PART_VS, PART_FS), sky: mk(FAR_VS, SKY_FS), down: mk(QUAD_VS, DOWN_FS), up: mk(QUAD_VS, UP_FS), comp: mk(QUAD_VS, COMP_FS) };
  const link = (o) => {
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(o.p) + gl.getAttachedShaders(o.p).map((s) => gl.getShaderInfoLog(s)).join('\n'));
    o.u = {}; for (let i = 0, n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(o.p, i), l = gl.getUniformLocation(o.p, a.name), f = { [gl.FLOAT]: 'uniform1f', [gl.FLOAT_VEC2]: 'uniform2fv', [gl.FLOAT_VEC3]: 'uniform3fv', [gl.FLOAT_VEC4]: 'uniform4fv' }[a.type]; o.u[a.name.replace('[0]', '')] = a.type === gl.FLOAT_MAT4 ? (v) => gl.uniformMatrix4fv(l, false, v) : f ? (v) => gl[f](l, v) : (v) => gl.uniform1i(l, v); }
  };
  let C = {}; const set = (o, v) => { for (const k in v) if (o.u[k]) o.u[k](v[k]); }, use = (o, extra) => { gl.useProgram(o.p); set(o, C); if (extra) set(o, extra); return o; };

  const buf = (data, usage = gl.STATIC_DRAW, kind = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(kind, b); gl.bufferData(kind, data, usage); return b; };
  const attr = (b, list, stride, off = 0, div = 0) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); let o = off; list.forEach(([loc, n]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, stride * 4, o * 4); gl.vertexAttribDivisor(loc, div); o += n; }); };
  const vao = (fn) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); fn(); gl.bindVertexArray(null); return v; };
  const upload = (m) => { const d = m.d instanceof Float32Array ? m.d : new Float32Array(m.d); let r = 0; for (let i = 0; i < d.length; i += 10) r = Math.max(r, d[i] ** 2 + d[i + 1] ** 2 + d[i + 2] ** 2); const b = buf(d); return { v: vao(() => { attr(b, [[0, 3], [1, 3], [2, 3], [3, 1]], 10); if (m.i) buf(new Uint32Array(m.i), gl.STATIC_DRAW, gl.ELEMENT_ARRAY_BUFFER); }), n: m.i ? m.i.length : d.length / 10, ix: !!m.i, rad: Math.sqrt(r) }; };
  const draw = (g) => { gl.bindVertexArray(g.v); if (g.ix) gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_INT, 0); else gl.drawArrays(gl.TRIANGLES, 0, g.n); };
  const qb = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])), quad = vao(() => attr(qb, [[0, 2]], 2)), G = {};
  const tex = (w, h, ifmt, fmt, type, data, filt = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, mip = false) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data || null); if (mip) gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filt], [gl.TEXTURE_MAG_FILTER, filt], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const mkNoise = () => { // tiling noise, four channels
    const N = 256, o = new Float32Array(N * N * 4), R = rng(5), u = new Uint8Array(N * N * 4);
    for (let ch = 0; ch < 4; ch++) {
      let amp = 1, lo = 1e9, hi = -1e9;
      for (let g = ch < 2 ? 4 : 8; g <= 128; g *= 2) { const v = Array.from({ length: g * g }, () => R()), st = N / g; for (let y = 0; y < N; y++) { const fy = y / st, y0 = Math.floor(fy), ky = sm(fy - y0), y1 = (y0 + 1) % g; for (let x = 0; x < N; x++) { const fx = x / st, x0 = Math.floor(fx), kx = sm(fx - x0), x1 = (x0 + 1) % g; o[(y * N + x) * 4 + ch] += amp * mix(mix(v[y0 * g + x0], v[y0 * g + x1], kx), mix(v[y1 * g + x0], v[y1 * g + x1], kx), ky); } } amp *= 0.55; }
      for (let i = ch; i < o.length; i += 4) { lo = Math.min(lo, o[i]); hi = Math.max(hi, o[i]); } for (let i = ch; i < o.length; i += 4) u[i] = ((o[i] - lo) / (hi - lo)) * 255;
    }
    return tex(N, N, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, u, gl.LINEAR, gl.REPEAT, true);
  };

  /* render targets: multisampled scene, readable depth, bloom and blur chains */
  const fb = (t, d) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (t) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); return f; };
  const SMN = 1536, smT = tex(SMN, SMN, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const smF = fb(null, smT); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  const FMT = gl.R11F_G11F_B10F, SMP = opt.samples ?? Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); let RT = null, scale = 0;
  const setScale = (k) => {
    if (k === scale) return; scale = k; if (RT) { RT.tex.forEach((t) => gl.deleteTexture(t)); RT.fbo.forEach((f) => gl.deleteFramebuffer(f)); RT.rb.forEach((r) => gl.deleteRenderbuffer(r)); }
    const w = Math.round((W * k) / 2) * 2, h = Math.round((H * k) / 2) * 2, ct = tex(w, h, FMT, gl.RGB, gl.HALF_FLOAT), dt = tex(w, h, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.NEAREST);
    const rb = [FMT, gl.DEPTH_COMPONENT24].map((f) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, SMP, f, w, h); return r; }), ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb[0]); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb[1]);
    const res = fb(null, dt); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); const col = fb(ct), lv = (q) => { const bw = Math.ceil(w / q), bh = Math.ceil(h / q), t = tex(bw, bh, FMT, gl.RGB, gl.HALF_FLOAT); return { t, f: fb(t), w: bw, h: bh }; }, bl = [4, 8, 16, 32].map(lv), df = [2, 4].map(lv);
    RT = { w, h, ct, dt, ms, res, col, bl, df, tex: [ct, dt, ...bl.map((b) => b.t), ...df.map((b) => b.t)], fbo: [ms, res, col, ...bl.map((b) => b.f), ...df.map((b) => b.f)], rb };
  };
  const bind = (name, t) => { gl.activeTexture(gl.TEXTURE0 + UNIT[name]); gl.bindTexture(gl.TEXTURE_2D, t); }, target = (f, w, h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); }, one = () => { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const hud = new Hud(cv, film), far = film.far || 600, reach = film.shadow || 60, glow = new Float32Array(NG * 20); let noise, parts = null, partV = [], glowV, glowB;

  /* ---- one frame ---- */
  const frame = (t) => {
    const cam = film.camera(t), L = { cloud: 0.35, exposure: 1.02, saturation: 1.06, flash: 0, focus: 0, night: 0, fog: 0, ...film.light(t) }, NF = [cl(cam.d * 0.03, 0.04, 2), far], tanF = Math.tan(cam.fov / 2), VP = mul(persp(cam.fov, W / H, NF[0], NF[1], cam.sx, cam.sy), viewM(cam.eye, cam.r, cam.u, cam.f));
    const sr = cl(cam.d * 1.15 + 3, 5, reach), c = add(cam.at, nrm([cam.f[0], 0, cam.f[2]]), Math.cos(cam.el) * sr * 0.4), LD = nrm(L.sun), LR = nrm(cross(Math.abs(LD[1]) > 0.98 ? [1, 0, 0] : [0, 1, 0], LD)), LU = cross(LD, LR), SM = mul(ortho(sr, 1, reach * 5), viewM(add(c, LD, reach * 2.5), LR, LU, LD.map((v) => -v)));
    const pl = new Float32Array(16), pc = new Float32Array(12); (film.lamps ? film.lamps(t) : []).filter((l) => l[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4).forEach(([p, w, k], i) => { pl.set([...p, w], i * 4); pc.set(k, i * 3); });
    C = {
      uT: t, uPT: t, uVP: VP, uEye: cam.eye, uSun: LD, uSunS: [dot(LD, cam.r), dot(LD, cam.u), -dot(LD, cam.f)], uSunC: L.sunC, uAmbU: L.ambUp, uAmbD: L.ambDown, uZen: L.zenith, uHor: L.horizon, uSM: SM, uSO: sr * 0.0022 + 0.004, uSB: 0.0006, uPL: pl, uPC: pc,
      uFog: L.fog, uNight: L.night, uCloud: L.cloud, uR: cam.r, uU: cam.u, uF: cam.f, uLens: [(W / H) * tanF, tanF, cam.sx, cam.sy], uNF: NF, uRes: [RT.w, RT.h], uSoft: 14 / Math.max(cam.d, 1), ...UNIT,
    };
    bind('uNoise', noise); bind('uShadow', null); bind('uDepth', null);
    /* what the film wants on screen; things out of view still cast their shadow */
    const list = [], see = (p, r) => { const q = (i) => VP[i] * p[0] + VP[4 + i] * p[1] + VP[8 + i] * p[2] + VP[12 + i], k = (i) => r * Math.hypot(VP[i], VP[4 + i], VP[8 + i]), w = q(3) + k(3); return w > 0 && Math.abs(q(0)) < w + k(0) && Math.abs(q(1)) < w + k(1); };
    film.draw(t, (name, m = mT(0, 0, 0), o = {}) => {
      const g = G[name]; if (!g) throw new Error(`mesh "${name}" is not declared in meshes`); if (o.fade >= 1) return;
      const z = Math.max(Math.hypot(m[0], m[1], m[2]), Math.hypot(m[4], m[5], m[6]), Math.hypot(m[8], m[9], m[10])), q = { ...PUT, uM: m };
      for (const [k, u] of [['tint', 'uTint'], ['glow', 'uGlow'], ['fade', 'uFade'], ['reveal', 'uScan'], ['sway', 'uSway'], ['grain', 'uGrain']]) if (o[k] !== undefined) q[u] = o[k];
      if (o.flow) q.uFlow = [o.flow.to ?? 1e9, o.flow.head ?? -1e9, o.flow.width ?? 1, o.flow.power ?? 4]; if (o.edge) q.uEdge = [...o.edge, o.edgeWidth ? 1 / o.edgeWidth : 3];
      list.push({ g, q, shadow: o.shadow !== false, seen: see([m[12], m[13], m[14]], g.rad * z * 1.02) });
    });
    const things = (dep) => { const o = use(dep ? P.cut : P.obj); for (const k of list) { if (dep === 1 ? !k.shadow : !k.seen) continue; set(o, k.q); draw(k.g); } };
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true);
    /* 1 · shadows */
    target(smF, SMN, SMN); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); C.uVP = SM; things(1); C.uVP = VP; gl.disable(gl.POLYGON_OFFSET_FILL); bind('uShadow', smT);
    /* 2 · solid things and sky */
    target(RT.ms, RT.w, RT.h); gl.clearColor(0, 0, 0, 1); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); things(0); use(P.sky); one();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.col); gl.blitFramebuffer(0, 0, RT.w, RT.h, 0, 0, RT.w, RT.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    /* 3 · readable depth, then particles and halos */
    target(RT.res, RT.w, RT.h); gl.clear(gl.DEPTH_BUFFER_BIT); things(2); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); bind('uDepth', RT.dt); target(RT.col, RT.w, RT.h); const po = use(P.part);
    if (parts) parts.groups.forEach((g, i) => { if (t < g.t0 || t > g.t1 || !g.n) return; gl.bindVertexArray(partV[i]); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.n); });
    if (film.glows) {
      let n = 0; film.glows(t, (p, size, power, color) => { if (n < NG && power > 0.01) glow.set(row('glow', p, 0, [0, 0, 0], 2, size, size, { bright: power, color }), n++ * 20); });
      if (n) { set(po, { uPT: 1 }); gl.bindBuffer(gl.ARRAY_BUFFER, glowB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, glow, 0, n * 20); gl.bindVertexArray(glowV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); }
    }
    gl.disable(gl.BLEND);
    /* 4 · bloom, depth of field */
    let src = { t: RT.ct, w: RT.w, h: RT.h }; RT.bl.forEach((b, i) => { const o = i ? 0.75 : 1.5; bind('uTex', src.t); target(b.f, b.w, b.h); use(P.down, { uPx: [o / src.w, o / src.h], uThr: i ? 0 : 1.25 }); one(); src = b; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = 3; i > 0; i--) { const b = RT.bl[i - 1], a = RT.bl[i]; bind('uTex', a.t); target(b.f, b.w, b.h); use(P.up, { uPx: [1 / a.w, 1 / a.h], uK: 0.8 }); one(); } gl.disable(gl.BLEND);
    if (L.focus > 0.01) { let q = { t: RT.ct, w: RT.w, h: RT.h }; RT.df.forEach((b, i) => { bind('uTex', q.t); target(b.f, b.w, b.h); use(P.down, { uPx: [(i ? 1.2 : 1) / q.w, (i ? 1.2 : 1) / q.h], uThr: 0 }); one(); q = b; }); }
    /* 5 · grading */
    target(null, W, H); bind('uScene', RT.ct); bind('uBloom', RT.bl[0].t); bind('uB1', RT.df[0].t); bind('uB2', RT.df[1].t); use(P.comp, { uDark: 1 - sm(seg(t, T.open, T.open + 0.8)), uExp: L.exposure, uSat: L.saturation, uFlash: L.flash, uDof: [cam.d, L.focus, 0.2] }); one(); gl.bindVertexArray(null);
    hud.frame(t, VP);
  };

  /* ---- preparation: one small step per call, spread over the previous slide ---- */
  const todo = [
    ...Object.values(P).map((o) => () => link(o)), () => { setScale(opt.scale || 1); noise = mkNoise(); },
    ...Object.entries(film.meshes).map(([k, m]) => () => { G[k] = upload(typeof m === 'function' ? m() : m); }),
    () => {
      parts = film.particles || null; glowB = buf(glow, gl.DYNAMIC_DRAW); const pa = (b, off) => { attr(qb, [[0, 2]], 2); attr(b, [[1, 4], [2, 4], [3, 4], [4, 4], [5, 4]], 20, off, 1); };
      if (parts) { const b = buf(parts.data); partV = parts.groups.map((g) => vao(() => pa(b, g.a * 20))); } glowV = vao(() => pa(glowB, 0));
    },
    ...film.acts.map(([k], i) => () => frame(mix(T[k], film.acts[i + 1] ? T[film.acts[i + 1][0]] : T.end, 0.5))),
  ];
  let ready = false; this.compiled = () => ready || !par || Object.values(P).every((o) => gl.getProgramParameter(o.p, par.COMPLETION_STATUS_KHR));
  this.prepare = () => { if (todo.length) todo.shift()(); ready = !todo.length; return ready; };
  this.cost = () => { const px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px), ts = film.acts.map(([k]) => T[k] + 1); frame(ts[0]); sync(); const a = performance.now(); ts.forEach((t) => { frame(t); sync(); }); return (performance.now() - a) / ts.length; };
  this.frame = frame; this.setScale = setScale; this.gl = gl;
}

/* ---------------- 8 · text over the picture ----------------
   Passed to the film's hud(t, H). Everything fades with the film time; text uses the pack's fonts and goes through tr() */
class Hud {
  constructor(cv, film) { this.cv = cv; this.x = cv.getContext('2d'); this.film = film; this.W = W; this.H = H; }
  frame(t, VP) { const x = this.x; this.t = t; this.VP = VP; x.setTransform(this.cv.width / W, 0, 0, this.cv.height / H, 0, 0); x.globalAlpha = 1; x.clearRect(0, 0, W, H); if (this.film.hud && !FILM.bare) this.film.hud(t, this); x.globalAlpha = 1; }
  /* where a world point falls on the slide: [x, y, depth]; depth ≤ 0 is behind the camera */
  at(p) { const m = this.VP, r = (i) => m[i] * p[0] + m[4 + i] * p[1] + m[8 + i] * p[2] + m[12 + i], w = r(3); return [(r(0) / w * 0.5 + 0.5) * W, (0.5 - r(1) / w * 0.5) * H, w]; }
  text(s, px, py, { size = 34, weight = 500, font = 'text', color, align = 'left', alpha = 1 } = {}) { const x = this.x, p = this.film.pal; s = tr(s); x.globalAlpha = alpha; x.font = `${weight} ${size}px ${p.font[font]}`; x.textAlign = align; x.textBaseline = 'alphabetic'; x.shadowColor = 'rgba(0,0,0,0.75)'; x.shadowBlur = 18; x.fillStyle = color || p.ink; x.fillText(s, px, py); const w = x.measureText(s).width; x.shadowBlur = 0; x.shadowColor = 'transparent'; x.globalAlpha = 1; return w; }
  /* caption of an act, bottom left, on a dark veil: shown from t0 to t1 */
  title(t0, t1, head, sub) {
    const k = win(this.t, t0, t1, 0.45, 0.3), x = this.x; if (k <= 0) return; const g = x.createLinearGradient(0, 660, 0, H); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `rgba(6,8,12,${(0.72 * sm(i / 6)).toFixed(3)})`); x.globalAlpha = k; x.fillStyle = g; x.fillRect(0, 660, W, H - 660);
    const e = eo(seg(this.t, t0, t0 + 0.55)); this.text(head, 112 + (1 - e) * 24, 916, { size: 92, weight: 750, font: 'display', alpha: k }); if (sub) this.text(sub, 114, 974, { size: 38, alpha: k * eo(seg(this.t, t0 + 0.18, t0 + 0.7)) });
  }
  /* label tied to a point of the scene by a thin line. dx, dy: where the text sits from the point; value: a figure in the accent colour */
  tag(t0, t1, p, label, { dx = 90, dy = -110, value } = {}) {
    const k = win(this.t, t0, t1), [a, b, w] = this.at(p); if (k <= 0 || w <= 0 || a < -80 || a > W + 80 || b < -80 || b > H + 80) return; const x = this.x, s = Math.sign(dx) || 1, e = eo(seg(this.t, t0, t0 + 0.6)), X = a + dx * e, Y = b + dy * e;
    x.globalAlpha = k; x.strokeStyle = this.film.pal.ink; x.lineWidth = 2; x.beginPath(); x.moveTo(a, b); x.lineTo(X, Y); x.lineTo(X + s * 34 * e, Y); x.stroke(); x.fillStyle = this.film.pal.accent; x.beginPath(); x.arc(a, b, 6, 0, TAU); x.fill();
    const o = { align: s > 0 ? 'left' : 'right', alpha: k * e }; this.text(label, X + s * 46, Y + (value ? -8 : 11), { size: 32, weight: 600, ...o }); if (value) this.text(value, X + s * 46, Y + 40, { size: 44, weight: 700, font: 'display', color: this.film.pal.accent, ...o });
  }
}
/* words drawn in the film: the deck's second language lists them, DECK_I18N.fr.film = { 'English text': 'Texte français' } */
const UI_T = { fr: { Replay: 'Rejouer', Play: 'Lecture', Pause: 'Pause', Mute: 'Couper le son', Unmute: 'Activer le son', 'Back 5 seconds': 'Reculer de 5 secondes', 'Forward 5 seconds': 'Avancer de 5 secondes', 'Position in the film': 'Position dans le film' } };
const tr = (s) => { if (typeof document === 'undefined') return s; const l = document.documentElement.lang, d = window.DECK_I18N && window.DECK_I18N[l]; return (d && d.film && d.film[s]) || (UI_T[l] && UI_T[l][s]) || s; };

/* ---------------- the films of the deck ---------------- */
const films = {}, kit = { cl, seg, mix, sm, smr, eo, win, add, sub, dot, cross, len, nrm, lerp3, rng, mul, chain, mT, mS, mX, mY, mZ, mB, xf, makeNoise, lin, c3, daylight, M, Mesh, ground, path, camera, tempo, particles, PI, TAU };
/* def: { T, acts, make(F), title, label, sound, poster, still }. make() runs once, when the film is first prepared */
const define = (id, def) => {
  for (const k of ['T', 'acts', 'make']) if (!def[k]) throw new Error(`FILM.define("${id}"): ${k} is missing`);
  for (const k of ['open', 'end', ...def.acts.map((a) => a[0])]) if (!(k in def.T)) throw new Error(`FILM.define("${id}"): T has no "${k}"`); films[id] = def;
};
const open = (id) => { const def = films[id]; if (!def) throw new Error(`no film named "${id}" in film.js`); const pal = palette(), F = { ...kit, T: def.T, pal }, film = { ...def, pal, ...def.make(F) }; for (const k of ['camera', 'light', 'meshes', 'draw']) if (!film[k]) throw new Error(`film "${id}": make() must return ${k}`); return film; };

/* ---------------- 9 · soundtrack ----------------
   One recording for the whole film, written by the deck's sound script. sync(t) runs at every frame and corrects the sound
   when it is more than 80 ms off (hiccup, resume, scrubbing). Silent in the presenter window: the room hears it once */
const PRESENTER = typeof location !== 'undefined' && /[?&]presenter/.test(location.search);
const soundtrack = (T, file) => {
  const AC = window.AudioContext; if (!AC || PRESENTER || document.documentElement.classList.contains('mode-flow')) return null;
  let ac = null, vol = null, data = null, job = null, src = null, zero = 0, last = -1, muted = false;
  const decode = () => {
    const { at, key, ogg } = window.FILM_SOUND, b = Uint8Array.from(atob(ogg), (c) => c.charCodeAt(0)); delete window.FILM_SOUND;
    if (key !== JSON.stringify(T)) console.warn(`${file} was made for another storyboard: run the sound script again`);
    return new OfflineAudioContext(2, 1, 48000).decodeAudioData(b.buffer).then((buf) => { data = { at, buf }; });
  };
  /* a <script>, because fetch is refused on file://; without the file the film is simply silent */
  const load = () => job || (job = new Promise((ok, no) => { const el = document.createElement('script'); el.src = file; el.onload = ok; el.onerror = no; document.head.append(el); }).then(decode).catch(() => console.warn(`Film without sound: ${file} is missing or unreadable`)));
  const halt = (fade = 0.12) => { if (!src) return; const { node, g } = src, t = ac.currentTime; src = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, fade / 4); node.stop(t + fade * 1.5); };
  const start = (pos) => { const node = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + 0.01; node.buffer = data.buf; node.connect(g).connect(vol); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.04); node.start(t, pos); src = { node, g }; zero = t - pos; last = t; };
  const sync = (clock) => {
    if (!data) return; const pos = clock - data.at; if (pos < 0 || pos > data.buf.duration - 0.1) return;
    if (!ac) { // a page opened straight on this slide waits for a first gesture
      ac = new AC(); vol = ac.createGain(); vol.gain.value = muted ? 0 : 1; vol.connect(ac.destination); const wake = () => { if (ac.state === 'suspended') ac.resume(); }; ['pointerdown', 'keydown'].forEach((k) => window.addEventListener(k, wake, true));
    }
    if (ac.state !== 'running') return; const want = pos + (ac.outputLatency || ac.baseLatency || 0);
    if (src && (Math.abs(ac.currentTime - zero - want) < 0.08 || ac.currentTime - last < 0.5)) return; halt(0.04); start(want + 0.01);
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) halt(); });
  return { load, sync, halt, mute: (m) => { muted = m; if (vol) vol.gain.setTargetAtTime(m ? 0 : 1, ac.currentTime, 0.03); }, state: () => ({ ready: !!data, on: !!src, ctx: ac && ac.state, muted, pos: src ? ac.currentTime - zero + data.at : null }) };
};

/* ---------------- 10 · player ---------------- */
function Player(id, glc, cv) {
  const def = films[id], T = def.T, self = this, sound = def.sound ? soundtrack(T, def.sound) : null, ctx = cv.getContext('2d'), steps = PRESENTER ? [0.4] : [1, 0.84, 0.7, 0.58]; let scene = null, still = null;
  /* checked first: without WebGL2 the slide shows the poster */
  const gl = glc.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl || !gl.getExtension('EXT_color_buffer_float')) throw new Error('WebGL2 is not available');
  const build = () => { self.film = open(id); scene = new Scene(glc, cv, self.film, PRESENTER ? { scale: 0.4, samples: 0 } : {}); };
  /* the clock moves frame by frame: a pause, a hidden tab or a hiccup never skips anything */
  let raf = 0, clock = T.open, last = 0, acc = 0, cnt = 0, lvl = 0, held = false, set = false;
  const loop = (now) => {
    raf = requestAnimationFrame(loop); if (scene.gl.isContextLost()) { self.final(); return; } if (PRESENTER && now - last < 60) return;
    const dt = Math.max(0, now - last); last = now; clock += Math.min(dt, 250) / 1000;
    if (dt < 200) { acc += dt; if (++cnt === 24) { if (acc / cnt > 23 && lvl < steps.length - 1) scene.setScale(steps[++lvl]); acc = cnt = 0; } } // adaptive resolution, only goes down
    scene.frame(clock); if (sound) sound.sync(clock);
  };
  const run = () => { last = performance.now(); acc = cnt = 0; if (!raf) raf = requestAnimationFrame(loop); };
  const step = () => { if (set) return true; if (!scene) { build(); return false; } if (!scene.prepare()) return false; const ms = scene.cost(); if (ms <= 20 || lvl === steps.length - 1) return (set = true); scene.setScale(steps[++lvl]); return false; }; // the last steps time the machine and pick the starting resolution
  const prepare = () => { while (!step()); };
  /* still picture: print, overview, reduced motion */
  self.final = () => {
    self.stop(); held = false; glc.style.visibility = 'hidden';
    if (!still && set && !scene.gl.isContextLost()) { scene.frame(def.still ?? T.end); still = Object.assign(document.createElement('canvas'), { width: W, height: H }); const s = still.getContext('2d'); s.drawImage(glc, 0, 0); s.drawImage(cv, 0, 0, W, H); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, cv.width, cv.height); if (still) ctx.drawImage(still, 0, 0, cv.width, cv.height);
  };
  self.warm = () => { if (sound) sound.load(); return (!scene || scene.compiled()) && step(); };
  self.seek = (t) => { self.stop(); prepare(); glc.style.visibility = ''; clock = t; scene.frame(t); };
  self.play = () => { self.stop(); if (sound) sound.load(); prepare(); glc.style.visibility = ''; held = false; clock = T.open; scene.frame(clock); run(); };
  self.stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; if (sound) sound.halt(); };
  self.pause = (t) => { held = true; self.stop(); if (t !== undefined) { prepare(); glc.style.visibility = ''; clock = t; scene.frame(t); } };
  self.resume = (t) => { if (t !== undefined) clock = t; held = false; run(); };
  self.paused = () => held; self.time = () => clock; self.over = () => clock >= T.end; self.level = () => steps[lvl]; self.T = T; self.sound = sound;
}

/* ---------------- 11 · the slide: markup and controls ---------------- */
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches, flow = () => document.documentElement.classList.contains('mode-flow');
const ICON = { replay: '<path class="ln" d="M5.2 9.2A7.4 7.4 0 1 1 4.6 13M5 4.4v5h5"/>', pause: '<path class="pa" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/><path class="pl" d="M8 5l11 7-11 7z"/>', sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="ln on" d="M15 9a4.2 4.2 0 0 1 0 6M17.4 6.6a7.6 7.6 0 0 1 0 10.8"/><path class="ln off" d="M15.2 9.4l5 5.2M20.2 9.4l-5 5.2"/>' };
const html = (id) => {
  const def = films[id]; if (!def) throw new Error(`no film named "${id}" in film.js`); const b = (cls, name, icon, key = '') => `<button class="film-b ${cls}" type="button" aria-label="${esc(tr(name))}"${key} hidden><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[icon]}</svg></button>`, by = (n, name, key) => `<button class="film-b film-by" type="button" data-by="${n}" aria-label="${esc(tr(name))}" aria-keyshortcuts="Shift+${key}">${n < 0 ? '−' : '+'}5 s</button>`;
  return `<div class="film" data-film="${esc(id)}">${def.poster ? `<img class="film-poster" src="${esc(def.poster)}" alt="">` : ''}<canvas class="film-gl" width="${W}" height="${H}" aria-hidden="true"></canvas><canvas class="film-2d" width="${W}" height="${H}" role="img" aria-label="${esc(tr(def.label || def.title || id))}"></canvas>
    <div class="film-bar">${b('film-replay', 'Replay', 'replay')}${b('film-pause', 'Pause', 'pause', ' aria-keyshortcuts="Space"')}${def.sound ? b('film-sound', 'Mute', 'sound', ' aria-keyshortcuts="M"') : ''}
      <div class="film-tl" hidden>${by(-5, 'Back 5 seconds', 'ArrowLeft')}<div class="film-t"><div class="film-rail"></div><div class="film-rail on"></div><i class="film-k"></i><output class="film-tip" aria-hidden="true"></output><input type="range" min="0" max="1" step="0.05" value="0" aria-label="${esc(tr('Position in the film'))}"></div>${by(5, 'Forward 5 seconds', 'ArrowRight')}<span class="film-c" aria-hidden="true"></span></div></div></div>`;
};
/* room and presenter window follow each other: a channel, or direct messages on file:// */
let link = null;
const wire = () => {
  if (link) return link;
  link = { on: {}, peers: new Set(), chan: null, send(m) { if (this.chan) try { this.chan.postMessage(m); } catch (e) { /* closed */ } this.peers.forEach((w) => { try { if (!w.closed) w.postMessage({ __film: m }, '*'); } catch (e) { /* closed window */ } }); }, get(m) { const f = m && this.on[m.film]; if (f) f(m); } };
  try { link.chan = new BroadcastChannel('deck-film:' + location.pathname); link.chan.onmessage = (e) => link.get(e.data); } catch (e) { /* unavailable */ }
  window.addEventListener('message', (e) => { if (!e.data || !e.data.__film) return; if (e.source) link.peers.add(e.source); link.get(e.data.__film); }); if (window.opener) link.peers.add(window.opener); return link;
};
const onAir = new Set(); let turn = Promise.resolve(); // films get ready one after the other, never while one is on screen

/* called by the film layout for the slide that holds a film */
function mount(frame) {
  const wrap = frame.querySelector('.film'); if (!wrap || wrap.dataset.on) return; wrap.dataset.on = '1';
  const id = wrap.dataset.film, def = films[id], T = def.T, $ = (s) => wrap.querySelector(s), cv = $('.film-2d'), glc = $('.film-gl'), net = wire(), tell = (m) => net.send({ film: id, ...m }); let fin, is3d = false, playing = false, muted = false, job = null;
  wrap.style.setProperty('--film-on', palette().accent);
  /* no WebGL2, or an error in the film: the poster, or the title on a plain ground. The deck goes on */
  const fall = (e) => {
    console.warn(`Film "${id}" shows its still picture: ${e.message || e}`); if (fin) try { fin.stop(); } catch (x) { /* nothing was playing */ } is3d = false; glc.style.display = 'none'; const x = cv.getContext('2d'), p = palette();
    document.fonts.load(`750 92px ${p.font.display}`).catch(() => {}).then(() => { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); if (!def.poster) { x.fillStyle = '#0b0e13'; x.fillRect(0, 0, W, H); } x.fillStyle = p.ink; x.font = `750 92px ${p.font.display}`; x.shadowColor = 'rgba(0,0,0,0.75)'; x.shadowBlur = 18; x.fillText(tr(def.title || id), 112, 916); x.shadowBlur = 0; });
    const no = () => {}; fin = { final: no, play: no, pause: no, resume: no, stop: no, paused: () => false, over: () => true, time: () => 0 };
  };
  try { fin = new Player(id, glc, cv); is3d = true; } catch (e) { fall(e); }
  const start = () => { try { fin.play(); } catch (e) { fall(e); } };
  const warm = () => job || (job = new Promise((ok) => { const tick = () => { if (!is3d) return ok(); if (!playing && onAir.size) return setTimeout(tick, 900); let done = false; try { done = fin.warm(); } catch (e) { fall(e); done = true; } if (!done) return requestAnimationFrame(tick); if (!playing) fin.final(); ok(); }; tick(); }));
  const overview = () => document.body.classList.contains('overview'), live = () => playing && is3d && !reduced() && !flow();
  const sync = () => { const cur = frame.classList.contains('is-current') && !overview(); if (cur && !playing) { playing = true; onAir.add(cv); if (reduced()) warm().then(() => fin.final()); else { start(); if (PRESENTER) tell({ hello: 1 }); } paint(); } else if (!cur && playing) { playing = false; onAir.delete(cv); fin.final(); paint(); } };
  new MutationObserver(sync).observe(frame, { attributes: true, attributeFilter: ['class'] });
  const prev = frame.previousElementSibling; if (prev && is3d) new MutationObserver(() => { if (prev.classList.contains('is-current') && !overview()) warm(); }).observe(prev, { attributes: true, attributeFilter: ['class'] }); // ready before the speaker arrives

  /* Space or the button pauses and resumes, M mutes, Shift + ← / → jumps 5 s, the bar scrubs like a video */
  const btn = $('.film-replay'), pbtn = $('.film-pause'), sbtn = $('.film-sound'), tl = $('.film-tl'), bar = tl.querySelector('input'), track = $('.film-t'); let drag = null, want = null, told = 0;
  const paint = () => { const h = playing && fin.paused(), on = live(); wrap.classList.toggle('is-held', h); wrap.classList.toggle('is-mute', muted); btn.hidden = pbtn.hidden = !on; pbtn.setAttribute('aria-label', tr(h ? 'Play' : 'Pause')); if (sbtn) { sbtn.hidden = !on; sbtn.setAttribute('aria-label', tr(muted ? 'Unmute' : 'Mute')); } show(); };
  const hold = (h, t) => { if (h) fin.pause(t); else fin.resume(t); paint(); }, replay = () => { start(); paint(); }, setMute = (m) => { muted = m; if (fin.sound) fin.sound.mute(m); paint(); }, toggleMute = () => { setMute(!muted); tell({ mute: muted }); };
  const toggle = () => { if (fin.over()) { replay(); tell({ replay: 1 }); return; } hold(!fin.paused()); tell({ held: fin.paused(), t: fin.time() }); };
  const span = T.end - T.open, mmss = (x) => `${Math.floor(x / 60)}:${String(Math.floor(x % 60)).padStart(2, '0')}`, act = (x) => tr(def.acts.reduce((n, [k, name]) => (T[k] - T.open <= x + 0.01 ? name : n), '')), tip = (x) => { track.style.setProperty('--h', x / span); $('.film-tip').textContent = `${mmss(x)} · ${act(x)}`; };
  { const at = def.acts.map(([k]) => T[k] - T.open); bar.max = span; wrap.querySelectorAll('.film-rail').forEach((e) => { e.innerHTML = at.map((a, i) => `<i style="flex-grow:${((at[i + 1] ?? span) - a).toFixed(2)}"></i>`).join(''); }); }
  const show = () => { tl.hidden = !live(); if (tl.hidden) return; const x = cl((want ?? fin.time()) - T.open, 0, span); if (want === null) bar.value = x; track.style.setProperty('--x', x / span); $('.film-c').textContent = `${mmss(x)} / ${mmss(span)}`; bar.setAttribute('aria-valuetext', `${mmss(x)}, ${act(x)}`); if (drag || document.activeElement === bar) tip(x); };
  const land = () => { const d = drag; drag = null; wrap.classList.remove('is-drag'); if (!d || !playing) return; hold(!d.was, fin.time()); tell({ held: !d.was, t: fin.time() }); };
  /* one picture per refresh, however fast the mouse moves; the other window follows more slowly */
  const jump = (t) => { const idle = want === null; want = cl(t, T.open, T.end); if (!drag) drag = { was: !fin.paused(), keep: false }; if (idle) requestAnimationFrame(() => { const w = want; want = null; if (!live()) { drag = null; return; } fin.pause(w); if (performance.now() - told > 120) { told = performance.now(); tell({ held: true, t: w }); } if (!drag.keep) land(); show(); }); };
  const skip = (by) => { if (live()) jump((want ?? fin.time()) + by); }, local = (f) => (e) => { e.stopPropagation(); e.currentTarget.blur(); if (live()) f(); };
  btn.addEventListener('click', local(() => { replay(); tell({ replay: 1 }); })); pbtn.addEventListener('click', local(toggle)); if (sbtn) sbtn.addEventListener('click', local(toggleMute)); tl.querySelectorAll('.film-by').forEach((b) => b.addEventListener('click', local(() => skip(Number(b.dataset.by)))));
  ['pointerdown', 'pointerup', 'click'].forEach((k) => $('.film-bar').addEventListener(k, (e) => e.stopPropagation())); bar.addEventListener('pointerdown', () => { drag = { was: !fin.paused(), keep: true }; wrap.classList.add('is-drag'); }); bar.addEventListener('input', () => jump(T.open + Number(bar.value)));
  const up = () => { if (!drag || !drag.keep) return; bar.blur(); if (want !== null) { drag.keep = false; wrap.classList.remove('is-drag'); } else land(); }; window.addEventListener('pointerup', up, true); window.addEventListener('pointercancel', up, true); // released: the keyboard goes back to the deck
  track.addEventListener('pointermove', (e) => { if (drag) return; const r = track.getBoundingClientRect(); tip(span * cl((e.clientX - r.left) / r.width)); }); setInterval(() => { if (playing && !drag) show(); }, 200);
  let nap = 0; document.addEventListener('pointermove', () => { if (!playing) return; wrap.classList.add('is-awake'); clearTimeout(nap); nap = setTimeout(() => wrap.classList.remove('is-awake'), 2200); }, { passive: true });
  /* captured on window, before the deck's own keys. Once the film is over, Space means "next slide" again */
  let eaten = false; const stop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented || !live()) return; const help = document.getElementById('help'); if ((help && !help.hidden) || (e.target !== bar && e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]'))) return;
    if (e.shiftKey && /^Arrow(Left|Right)$/.test(e.key) && e.target !== bar) { stop(e); skip(e.key === 'ArrowLeft' ? -5 : 5); } else if (sbtn && /^m$/i.test(e.key)) { stop(e); if (!e.repeat) toggleMute(); } else if (e.key === ' ' && !e.shiftKey && (e.repeat ? eaten : !fin.over())) { stop(e); eaten = true; if (!e.repeat) toggle(); }
  }, true);
  window.addEventListener('keyup', (e) => { if (e.key === ' ' && eaten) { eaten = false; stop(e); } }, true);
  net.on[id] = (m) => { if (!playing || !is3d || reduced()) return; if (m.mute !== undefined) setMute(m.mute); if (m.hello) { if (!PRESENTER && !fin.over()) tell({ held: fin.paused(), t: fin.time(), mute: muted }); } else if (m.replay) replay(); else if (m.held !== undefined) hold(m.held, m.t); };
  window.addEventListener('beforeprint', () => fin.final()); if (is3d) (window.requestIdleCallback || ((f) => setTimeout(f, 1400)))(() => { turn = turn.then(warm); }); Object.defineProperty(wrap, 'film', { get: () => fin }); sync();
}

/* bare: true hides every text, for a poster that serves all languages (frames.mjs --poster) */
const FILM = (window.FILM = { ...kit, define, films, open, html, mount, tr, bare: false });
})();
