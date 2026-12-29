/* =====================================================================
   DRAW: helpers for drawn, animated scenes in `custom` slides.
   Loaded BEFORE content.js (content calls these while building DECK).
   A scene is one SVG (viewBox 1680 wide) wrapped in <div class="wz">.
   Motion contract (styles.draw.css):
     - every element is drawn in its FINAL state (print, overview, phone,
       reduced motion all show the finished picture);
     - .is-incoming hides what will enter, .is-current plays it;
     - a class picks the motion (a-up, a-pop, a-draw…), --d its delay and
       --t its duration. Nothing loops.
   See KIT.md section 10.
   ===================================================================== */
(function () {
  'use strict';
  const r1 = (n) => Math.round(n * 10) / 10;
  const SQ3 = Math.sqrt(3);
  let uid = 0;

  /* ---------- markup ---------- */
  /** style="--d:…ms[;extra]" : delay (and optional extra declarations) */
  const d = (ms, extra) => `style="--d:${Math.round(ms)}ms${extra ? ';' + extra : ''}"`;
  /** the scene wrapper: an SVG 1680 × h that scales to the slide body */
  const svg = (h, body, cls) => `<div class="wz${cls ? ' ' + cls : ''}"><svg class="wz-svg" viewBox="0 0 1680 ${h}" aria-hidden="true">${body}</svg></div>`;
  /** text. cls: tk (label) th (heading) ts (body) tn (big number) tc (code); add mid/end to align.
      anim: motion class (default a-up), false for none */
  const T = (x, y, cls, txt, ms, anim) => `<text class="${cls}${anim === false ? '' : ' ' + (anim || 'a-up')}" x="${x}" y="${y}"${ms == null ? '' : ' ' + d(ms)}>${txt}</text>`;

  /* ---------- hex geometry (flat-top, odd columns shifted down) ---------- */
  const hexPts = (cx, cy, s) => [0, 1, 2, 3, 4, 5].map((k) => {
    const a = (Math.PI / 3) * k;
    return r1(cx + s * Math.cos(a)) + ',' + r1(cy + s * Math.sin(a));
  }).join(' ');
  /** centre of column c, row r for hex size s */
  const cen = (c, r, s) => { const h = SQ3 * s; return [s + 1.5 * s * c, h / 2 + h * r + (c & 1 ? h / 2 : 0)]; };
  /** visits every hex covering a W × H box (one ring beyond the edge), in the
      same order as tools/terrain.py: fn(x, y, k, c, r) */
  const lattice = (W, H, s, fn) => {
    const h = SQ3 * s; let k = 0;
    for (let c = -1; c <= Math.ceil(W / (1.5 * s)) + 1; c++)
      for (let r = -1; r <= Math.ceil(H / h) + 1; r++)
        fn(s + 1.5 * s * c, h / 2 + h * r + (c & 1 ? h / 2 : 0), k++, c, r);
  };
  const toCube = (c, r) => { const q = c, rr = r - (c - (c & 1)) / 2; return [q, rr, -q - rr]; };
  const toOff = (q, rr) => [q, rr + (q - (q & 1)) / 2];
  const cubeRound = (x, y, z) => {
    let rx = Math.round(x), ry = Math.round(y), rz = Math.round(z);
    const dx = Math.abs(rx - x), dy = Math.abs(ry - y), dz = Math.abs(rz - z);
    if (dx > dy && dx > dz) rx = -ry - rz; else if (dy > dz) ry = -rx - rz; else rz = -rx - ry;
    return [rx, ry, rz];
  };
  /** hex cells [c, r] on the straight line from a to b (both [c, r]) */
  const hexLine = (a, b) => {
    const A = toCube(...a), B = toCube(...b);
    const n = Math.max(...A.map((v, i) => Math.abs(v - B[i])));
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = n ? i / n : 0;
      const [q, rr] = cubeRound(...A.map((v, j) => v + (B[j] - v) * t + 1e-6));
      out.push(toOff(q, rr));
    }
    return out;
  };
  /** isometric projection of a flat drawing: transform="${iso(x, y)}" */
  const iso = (x = 0, y = 0, k = 0.42) => `matrix(0.866,${k},-0.866,${k},${x},${y})`;

  /* ---------- colour ---------- */
  /** hypsometric ramp (low → high) used by tools/terrain.py --ramp tactical */
  const ramp = ['#1c3428', '#344e2e', '#606e3a', '#928042', '#c4a056', '#e8d49e'];
  const rampAt = (t, R = ramp) => R[Math.max(0, Math.min(R.length - 1, Math.round(t * (R.length - 1))))];

  /* ---------- terrain mosaic ---------- */
  /** hexes filling a W × H box at (x0, y0), clipped to it.
      colors: a string of 6-hex-digit colours in lattice order (tools/terrain.py),
              or a function (k, x, y, c, r) => css colour.
      opt.sweep [delayMs, durationMs]: hexes fade in left → right behind a scan line
      opt.under: markup drawn under the hexes (e.g. the raster image)
      opt.gap: inset per hex (default 0.6) · opt.each: (x, y, k, c, r) => extra attributes */
  const mosaic = (colors, x0, y0, W, H, s, opt = {}) => {
    const id = 'wzc' + (++uid);
    const pick = typeof colors === 'function' ? colors : (k) => '#' + colors.substr(k * 6, 6);
    let out = '';
    lattice(W, H, s, (x, y, k, c, r) => {
      if (x < -s || y < -s || x > W + s || y > H + s) return;
      const extra = opt.each ? opt.each(x, y, k, c, r)
        : opt.sweep ? ` class="a-fade" style="--d:${Math.round(opt.sweep[0] + (Math.max(0, x) / W) * opt.sweep[1] + ((k * 37) % 11) * 12)}ms;--t:260ms"` : '';
      out += `<polygon points="${hexPts(r1(x), r1(y), s - (opt.gap ?? 0.6))}" fill="${pick(k, x, y, c, r)}"${extra}/>`;
    });
    return `<defs><clipPath id="${id}"><rect x="0" y="0" width="${W}" height="${H}"/></clipPath></defs>
      <g transform="translate(${x0},${y0})"><g clip-path="url(#${id})" class="${opt.cls || ''}">${opt.under || ''}${out}</g>${opt.sweep ? `<line class="a-scan" x1="0" y1="0" x2="0" y2="${H}" style="--d:${opt.sweep[0]}ms;--t:${opt.sweep[1]}ms;--x:${W}px"/>` : ''}</g>`;
  };

  /* ---------- motion along a path ---------- */
  let kfStyle = null;
  const addCSS = (txt) => {
    if (!kfStyle) { kfStyle = document.createElement('style'); kfStyle.id = 'deck-draw-run'; (document.head || document.documentElement).appendChild(kfStyle); }
    kfStyle.textContent += txt + '\n';
  };
  /** moves an element through pts ([[dx, dy]…], offsets from where it is drawn)
      at times ([ms…], same length, first 0), linearly. Returns a class name.
      Use: <g class="${run(pts, times)}" ${d(delay, `--t:${times.at(-1)}ms`)}>…</g>
      The element rests on the LAST point (final state). */
  const run = (pts, times) => {
    const name = 'wzrun' + (++uid);
    const T0 = times[times.length - 1] || 1;
    const stops = pts.map(([x, y], i) => `${r1((times[i] / T0) * 100)}% { translate: ${r1(x)}px ${r1(y)}px; }`).join(' ');
    const [fx, fy] = pts[pts.length - 1];
    addCSS(`@keyframes ${name} { ${stops} }
.wz .${name} { translate: ${r1(fx)}px ${r1(fy)}px; }
@media (prefers-reduced-motion: no-preference) { .is-current .wz .${name} { animation: ${name} var(--t) linear var(--d) both; } }`);
    return name;
  };

  /* ---------- pictograms (all coordinates in scene units) ---------- */
  const P = {
    /** APP-6 style unit. kind: inf arm art aa log wheel track; side: ally (rectangle) | foe (diamond) */
    unit: (x, y, w, kind = 'inf', side = 'ally', extra = '') => {
      const h = w * 0.66, c = side === 'foe' ? 'foe' : 'ally';
      const frame = side === 'foe'
        ? `<polygon class="u-fr ${c}" points="${x},${y - h * 0.75} ${x + w * 0.62},${y} ${x},${y + h * 0.75} ${x - w * 0.62},${y}"/>`
        : `<rect class="u-fr ${c}" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}"/>`;
      const hw = side === 'foe' ? w * 0.3 : w / 2, hh = side === 'foe' ? h * 0.36 : h / 2;
      let g = '';
      if (kind === 'inf') g = `<path class="u-gl ${c}" d="M${x - hw} ${y - hh}L${x + hw} ${y + hh}M${x + hw} ${y - hh}L${x - hw} ${y + hh}"/>`;
      if (kind === 'arm') g = `<ellipse class="u-gl ${c}" cx="${x}" cy="${y}" rx="${hw * 0.66}" ry="${hh * 0.52}"/>`;
      if (kind === 'art') g = `<circle class="u-dot ${c}" cx="${x}" cy="${y}" r="${w * 0.08}"/>`;
      if (kind === 'aa') g = `<circle class="u-dot ${c}" cx="${x}" cy="${y - h * 0.08}" r="${w * 0.08}"/><path class="u-gl ${c}" d="M${x - hw * 0.8} ${y + hh}Q${x} ${y - hh * 0.2} ${x + hw * 0.8} ${y + hh}"/>`;
      if (kind === 'log') g = `<path class="u-gl ${c}" d="M${x - hw} ${y + hh * 0.45}H${x + hw}"/>`;
      if (kind === 'wheel') g = `<path class="u-gl ${c}" d="M${x - hw} ${y + hh * 0.45}H${x + hw}"/><circle class="u-gl ${c}" cx="${x - w * 0.22}" cy="${y + h * 0.72}" r="${w * 0.08}"/><circle class="u-gl ${c}" cx="${x + w * 0.22}" cy="${y + h * 0.72}" r="${w * 0.08}"/>`;
      if (kind === 'track') g = `<ellipse class="u-gl ${c}" cx="${x}" cy="${y}" rx="${hw * 0.66}" ry="${hh * 0.52}"/><rect class="u-gl ${c}" x="${x - w * 0.4}" y="${y + h * 0.62}" width="${w * 0.8}" height="${h * 0.22}" rx="${h * 0.11}"/>`;
      return `<g class="u ${extra}">${frame}${g}</g>`;
    },
    check: (x, y, r, cls = '') => `<g class="${cls}"><circle class="ok-c" cx="${x}" cy="${y}" r="${r}"/><path class="ok-m" d="M${x - r * 0.45} ${y + r * 0.02}L${x - r * 0.1} ${y + r * 0.38}L${x + r * 0.5} ${y - r * 0.35}"/></g>`,
    cross: (x, y, r, cls = '') => `<g class="${cls}"><circle class="ko-c" cx="${x}" cy="${y}" r="${r}"/><path class="ko-m" d="M${x - r * 0.38} ${y - r * 0.38}L${x + r * 0.38} ${y + r * 0.38}M${x + r * 0.38} ${y - r * 0.38}L${x - r * 0.38} ${y + r * 0.38}"/></g>`,
    /** neutral marker (a dash in a circle): "depends", "partly" */
    dash: (x, y, r, cls = '') => `<g class="${cls}"><circle class="dep" cx="${x}" cy="${y}" r="${r}"/><path class="dep-m" d="M${x - r / 2} ${y}h${r}"/></g>`,
    tree: (x, y, s) => `<g class="tree"><path d="M${x} ${y - s}L${x + s * 0.62} ${y + s * 0.3}H${x - s * 0.62}Z"/><path d="M${x} ${y - s * 0.45}L${x + s * 0.75} ${y + s * 0.8}H${x - s * 0.75}Z"/></g>`,
    house: (x, y, s) => `<g class="house"><rect x="${x - s / 2}" y="${y - s * 0.4}" width="${s}" height="${s * 0.8}"/><path d="M${x - s * 0.62} ${y - s * 0.36}L${x} ${y - s * 0.9}L${x + s * 0.62} ${y - s * 0.36}Z"/></g>`,
    /** arrow that draws itself, head fades in at the end */
    arrow: (x1, y1, x2, y2, ms, cls = '') => {
      const a = Math.atan2(y2 - y1, x2 - x1), ux = Math.cos(a), uy = Math.sin(a);
      const bx = x2 - ux * 14, by = y2 - uy * 14, hx = x2 - ux * 18, hy = y2 - uy * 18;
      return `<g class="arw ${cls}"><path class="a-draw" pathLength="100" d="M${x1} ${y1}L${r1(bx)} ${r1(by)}" ${d(ms, '--t:520ms')}/><path class="arw-h a-fade" d="M${r1(hx - uy * 11)} ${r1(hy + ux * 11)}L${x2} ${y2}L${r1(hx + uy * 11)} ${r1(hy - ux * 11)}" ${d(ms + 380)}/></g>`;
    },
    eye: (x, y, s) => `<g class="eye"><path d="M${x - s} ${y}Q${x} ${y - s * 0.75} ${x + s} ${y}Q${x} ${y + s * 0.75} ${x - s} ${y}Z"/><circle cx="${x}" cy="${y}" r="${s * 0.3}"/></g>`,
    lock: (x, y, s) => `<g class="lock"><rect x="${x - s / 2}" y="${y - s * 0.1}" width="${s}" height="${s * 0.75}" rx="${s * 0.08}"/><path d="M${x - s * 0.3} ${y - s * 0.1}V${y - s * 0.38}A${s * 0.3} ${s * 0.3} 0 0 1 ${x + s * 0.3} ${y - s * 0.38}V${y - s * 0.1}"/></g>`,
    /** lightning bolt; cls 'on' = accent fill (default fill suits an accent background) */
    bolt: (x, y, s, cls = '') => `<path class="bolt ${cls}" d="M${x + s * 0.15} ${y - s}L${x - s * 0.5} ${y + s * 0.12}H${x}L${x - s * 0.15} ${y + s}L${x + s * 0.5} ${y - s * 0.12}H${x}Z"/>`,
    truck: (x, y, s) => `<g class="pic"><rect x="${x - s}" y="${y - s * 0.5}" width="${s * 1.2}" height="${s * 0.8}"/><path d="M${x + s * 0.2} ${y - s * 0.2}H${x + s * 0.65}L${x + s} ${y + s * 0.1}V${y + s * 0.3}H${x + s * 0.2}Z"/><circle cx="${x - s * 0.6}" cy="${y + s * 0.45}" r="${s * 0.2}"/><circle cx="${x + s * 0.55}" cy="${y + s * 0.45}" r="${s * 0.2}"/></g>`,
    crate: (x, y, s) => `<g class="pic"><rect x="${x - s * 0.8}" y="${y - s * 0.6}" width="${s * 1.6}" height="${s * 1.2}"/><path d="M${x - s * 0.8} ${y - s * 0.6}L${x + s * 0.8} ${y + s * 0.6}M${x + s * 0.8} ${y - s * 0.6}L${x - s * 0.8} ${y + s * 0.6}"/></g>`,
    /** clock whose hand turns once when the slide plays (ms = delay) */
    clock: (x, y, s, ms = 0) => `<g class="pic"><circle cx="${x}" cy="${y}" r="${s * 0.8}"/><path d="M${x} ${y}V${y - s * 0.5}"/><path class="a-spin" d="M${x} ${y}H${x + s * 0.45}" ${d(ms, `--t:2200ms;--r:330deg;transform-origin:${x}px ${y}px`)}/></g>`,
    missile: (x, y, s) => `<path class="missile" d="M${x} ${y - s}C${x + s * 0.22} ${y - s * 0.7} ${x + s * 0.2} ${y - s * 0.4} ${x + s * 0.2} ${y}V${y + s * 0.62}L${x + s * 0.42} ${y + s}H${x - s * 0.42}L${x - s * 0.2} ${y + s * 0.62}V${y}C${x - s * 0.2} ${y - s * 0.4} ${x - s * 0.22} ${y - s * 0.7} ${x} ${y - s}Z"/>`,
    flag: (x, y, s, cls = 'sel') => `<g class="flag ${cls}"><path d="M${x} ${y}V${y - s * 1.6}"/><path class="flag-c" d="M${x} ${y - s * 1.6}H${x + s}L${x + s * 0.8} ${y - s * 1.3}L${x + s} ${y - s}H${x}Z"/></g>`,
    person: (x, y, s) => `<g class="pic"><circle cx="${x}" cy="${y - s * 0.55}" r="${s * 0.28}"/><path d="M${x - s * 0.5} ${y + s * 0.6}C${x - s * 0.5} ${y - s * 0.1} ${x + s * 0.5} ${y - s * 0.1} ${x + s * 0.5} ${y + s * 0.6}"/></g>`,
    doc: (x, y, s) => `<g class="pic"><path d="M${x - s * 0.5} ${y - s * 0.7}H${x + s * 0.2}L${x + s * 0.5} ${y - s * 0.4}V${y + s * 0.7}H${x - s * 0.5}Z"/><path d="M${x - s * 0.3} ${y - s * 0.15}H${x + s * 0.3}M${x - s * 0.3} ${y + s * 0.1}H${x + s * 0.3}M${x - s * 0.3} ${y + s * 0.35}H${x + s * 0.1}"/></g>`,
    gear: (x, y, s) => { let p = ''; for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, R = i % 2 ? s * 0.62 : s * 0.8; p += (i ? 'L' : 'M') + r1(x + R * Math.cos(a)) + ' ' + r1(y + R * Math.sin(a)); } return `<g class="pic"><path d="${p}Z"/><circle cx="${x}" cy="${y}" r="${s * 0.25}"/></g>`; },
    db: (x, y, s) => `<g class="pic"><ellipse cx="${x}" cy="${y - s * 0.5}" rx="${s * 0.6}" ry="${s * 0.2}"/><path d="M${x - s * 0.6} ${y - s * 0.5}V${y + s * 0.5}A${s * 0.6} ${s * 0.2} 0 0 0 ${x + s * 0.6} ${y + s * 0.5}V${y - s * 0.5}M${x - s * 0.6} ${y}A${s * 0.6} ${s * 0.2} 0 0 0 ${x + s * 0.6} ${y}"/></g>`,
  };

  window.DRAW = { r1, SQ3, d, svg, T, hexPts, cen, lattice, hexLine, toCube, toOff, iso, ramp, rampAt, mosaic, run, addCSS, P };
})();
