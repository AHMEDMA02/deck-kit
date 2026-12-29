/* =====================================================================
   Utilities
   ===================================================================== */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* Inline formatting for content strings: **bold**, *em*, `code`. */
function fmt(s) {
  if (s == null) return '';
  let out = esc(s);
  out = out.replace(/`([^`]+)`/g, '<code class="inl">$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  out = out.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return out;
}
/* Notes: paragraphs split on blank lines. */
const fmtNotes = (s) => String(s || '').split(/\n\s*\n/).map((p) => `<p>${fmt(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');

function icon(name, cls = '') {
  const d = ICONS[name];
  if (!d) return '';
  return `<svg class="ic ${cls}" viewBox="0 0 256 256" aria-hidden="true" focusable="false">${d}</svg>`;
}

const mql = (q) => window.matchMedia(q);
const reduceMQ = mql('(prefers-reduced-motion: reduce)');
const reduced = () => reduceMQ.matches;

/* Cubic-bezier easing (same curves as the CSS tokens). */
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t) => ((ax * t + bx) * t + cx) * t;
  const sy = (t) => ((ay * t + by) * t + cy) * t;
  const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 6; i++) {
      const e = sx(t) - x;
      if (Math.abs(e) < 1e-5) return sy(t);
      const d = dx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    let lo = 0, hi = 1; t = x;
    for (let i = 0; i < 24; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-5) break;
      if (v < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
}
const EASE = {
  out: bezier(0.23, 1, 0.32, 1),
  inOut: bezier(0.77, 0, 0.175, 1),
  move: bezier(0.45, 0, 0.2, 1),
};
const CSS_EASE = {
  out: 'cubic-bezier(0.23, 1, 0.32, 1)',
  inOut: 'cubic-bezier(0.77, 0, 0.175, 1)',
  move: 'cubic-bezier(0.45, 0, 0.2, 1)',
};

/* Cancellation token for slide choreographies: every scene gets one and
   it is cancelled when the slide is left, so nothing runs off-screen. */
class Token {
  constructor() { this.dead = false; this.timers = new Set(); this.anims = new Set(); this.cbs = []; }
  cancel() {
    this.dead = true;
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.clear();
    this.anims.forEach((a) => { try { a.finish(); } catch (e) { /* already done */ } });
    this.anims.clear();
    this.cbs.forEach((cb) => cb());
    this.cbs = [];
  }
  wait(ms) {
    return new Promise((res) => {
      if (this.dead) return res(false);
      const t = setTimeout(() => { this.timers.delete(t); res(!this.dead); }, ms);
      this.timers.add(t);
    });
  }
  later(ms, fn) {
    if (this.dead) return;
    const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) fn(); }, ms);
    this.timers.add(t);
  }
  track(anim) {
    if (!anim) return anim;
    this.anims.add(anim);
    anim.finished.then(() => this.anims.delete(anim), () => this.anims.delete(anim));
    return anim;
  }
  onCancel(cb) { this.cbs.push(cb); }
}
const DEAD = new Token(); DEAD.dead = true;

/* WAAPI helper that commits the end state and honours reduced motion. */
function anim(el, frames, opts = {}, token) {
  if (!el) return null;
  const o = { duration: 380, easing: CSS_EASE.out, fill: 'both', ...opts };
  if (reduced() && !opts.keepReduced) o.duration = 0;
  const a = el.animate(frames, o);
  if (token) token.track(a);
  return a;
}

/* ---------- Tiny syntax highlighter (no library) ---------- */
const HL_RULES = {
  ts: [
    ['c', /\/\/.*$/],
    ['s', /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/],
    ['t', /<\/?[A-Za-z][\w.]*|\/?>/],
    ['k', /\b(?:const|let|var|function|return|if|else|for|of|in|new|type|interface|import|export|from|as|async|await|class|extends|true|false|null|undefined|void)\b/],
    ['n', /\b\d+(?:\.\d+)?\b/],
    ['f', /\b[A-Za-z_$][\w$]*(?=\s*\()/],
    ['p', /\b[A-Za-z_][\w-]*(?==)/],
    ['u', /[{}[\]();,.=:+*|&!?-]/],
  ],
  json: [
    ['p', /"(?:[^"\\]|\\.)*"(?=\s*:)/],
    ['s', /"(?:[^"\\]|\\.)*"/],
    ['n', /-?\b\d+(?:\.\d+)?\b/],
    ['k', /\b(?:true|false|null)\b/],
    ['u', /[{}[\],:]/],
  ],
  bash: [
    ['c', /#.*$/],
    ['s', /https?:\/\/\S+|"(?:[^"\\]|\\.)*"/],
    ['p', /(?:^|\s)--?[\w-]+/],
    ['f', /^\s*[\w-]+/],
  ],
};
HL_RULES.tsx = HL_RULES.ts;
HL_RULES.js = HL_RULES.ts;
HL_RULES.ts = HL_RULES.ts.filter(([cls]) => cls !== 't');
HL_RULES.html = [
  ['c', /<!--.*?-->/],
  ['s', /"(?:[^"\\]|\\.)*"/],
  ['t', /<\/?[A-Za-z][\w.]*|\/?>/],
  ['p', /\b[A-Za-z_][\w-]*(?==)/],
];
HL_RULES.css = [
  ['c', /\/\*.*?\*\//],
  ['p', /[\w-]+(?=\s*:)/],
  ['n', /-?\b\d+(?:\.\d+)?(?:px|rem|%)?/],
  ['s', /#[0-9a-fA-F]{3,8}\b/],
  ['u', /[{}:;]/],
];

function highlightLine(line, lang) {
  const rules = HL_RULES[lang] || HL_RULES.ts;
  let out = '', i = 0;
  while (i < line.length) {
    let best = null;
    for (const [cls, re] of rules) {
      const r = new RegExp(re.source, re.flags.replace('g', '') + 'g');
      r.lastIndex = i;
      const m = r.exec(line);
      if (m && m[0].length && (best === null || m.index < best.index || (m.index === best.index && m[0].length > best.len))) {
        best = { index: m.index, len: m[0].length, cls };
      }
    }
    if (!best) { out += esc(line.slice(i)); break; }
    out += esc(line.slice(i, best.index));
    out += `<span class="${best.cls}">${esc(line.substr(best.index, best.len))}</span>`;
    i = best.index + best.len;
  }
  return out;
}
/* Returns code HTML with one .ln span per line (for line highlights). */
function highlight(code, lang = 'ts') {
  return String(code).replace(/\n$/, '').split('\n')
    .map((l, n) => `<span class="ln" data-ln="${n + 1}">${highlightLine(l, lang) || ' '}</span>`).join('');
}
