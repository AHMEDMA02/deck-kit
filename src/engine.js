/* =====================================================================
   Engine: content, layout on the canvas, camera, navigation, HUD,
   overview, notes, presenter sync, flow mode.
   ===================================================================== */
const params = new URLSearchParams(location.search);
const LANG = (() => {
  const want = String(params.get('lang') || CONFIG.LANGUAGE || DECK.lang || 'en').toLowerCase();
  return LANGS.includes(want) ? want : (DECK.lang || 'en');
})();
const DURATION = Number(params.get('duration')) || Number(CONFIG.DURATION_MIN) || 30;
const IS_PRESENTER = params.has('presenter');
const IS_HANDOUT = params.has('handout');

const C = buildContent();
const cfgText = (v) => (v && typeof v === 'object' ? (v[LANG] || v.en || '') : (v ?? ''));
document.documentElement.lang = LANG;

/* ---------- Slide registry ---------- */
const SLIDES = [];
const defSlide = (d) => { SLIDES.push(d); return d; };

/* ---------- Deck state ---------- */
const deck = {
  all: [],        // every rendered slide (main + appendix), in canvas order
  main: [],       // main sequence (optional ones removed when short)
  appendix: [],
  cur: null,      // current slide record
  step: 0,
  gen: 0,
  overview: false,
  flow: false,
  notesOpen: false,
};
const world = $('#world');
const viewport = $('#viewport');
const dotsEl = $('#dots');

/* ---------- Layout on the canvas ---------- */
const FW = 1920, FH = 1080;
const GAP = 180, SEC_GAP = 420, ROW_GAP = 560, SEC_PAD = { t: 150, r: 110, b: 110, l: 110 };
// Rows of sections, read left to right, top to bottom: short sections share a
// row (up to 6 frames, 3 sections); a long section gets rows of 5 frames.
function computeRows() {
  const count = {};
  deck.all.forEach((s) => { count[s.def.sec] = (count[s.def.sec] || 0) + 1; });
  const secs = Object.keys(count).map(Number).sort((a, b) => a - b);
  const rows = [];
  let row = [], n = 0;
  const flush = () => { if (row.length) rows.push(row); row = []; n = 0; };
  for (const sec of secs) {
    const k = count[sec];
    if (k > 5 || sec === APPX) {
      flush();
      for (let i = 0; i < k; i += 6) rows.push([[sec, i, i + 6]]);
      continue;
    }
    if (n + k > 6 || row.length >= 3) flush();
    row.push(sec); n += k;
  }
  flush();
  return rows;
}

function layout() {
  const ROWS = computeRows();
  const bySec = {};
  deck.all.forEach((s) => { (bySec[s.def.sec] = bySec[s.def.sec] || []).push(s); });
  const boxes = {};
  let y = 0;
  for (const row of ROWS) {
    let x = 0, used = false;
    for (const part of row) {
      const [sec, from, to] = Array.isArray(part) ? part : [part, 0, 99];
      const list = (bySec[sec] || []).slice(from, to);
      if (!list.length) continue;
      if (used) x += SEC_GAP;
      used = true;
      list.forEach((s, k) => {
        s.x = x + SEC_PAD.l + k * (FW + GAP);
        s.y = y + SEC_PAD.t;
        s.row = ROWS.indexOf(row);
      });
      const w = SEC_PAD.l + list.length * FW + (list.length - 1) * GAP + SEC_PAD.r;
      const b = boxes[sec] || (boxes[sec] = { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity });
      b.x1 = Math.min(b.x1, x); b.y1 = Math.min(b.y1, y);
      b.x2 = Math.max(b.x2, x + w); b.y2 = Math.max(b.y2, y + SEC_PAD.t + FH + SEC_PAD.b);
      x += w;
    }
    if (used) y += SEC_PAD.t + FH + SEC_PAD.b + ROW_GAP - SEC_PAD.t - SEC_PAD.b;
  }
  deck.boxes = boxes;
}

/* ---------- Rendering ---------- */
function slideTitleText(s) {
  const c = s.c || {};
  return (c.label || c.title || s.def.id).replace(/\*|`/g, '');
}
/* Running chrome drawn on every slide (slides stage): deck title, section, folio.
   Each pack decides which parts show and where. */
function chromeHTML(s) {
  if (STAGE !== 'slides' || s.c.chrome === false) return '';
  const total = deck.main.length;
  /* folio: "07 / 16" by default; packs with "folio": "plain" show "7 / 16" */
  const pad = (v) => (PACK.folio === 'plain' ? String(v) : String(v).padStart(2, '0'));
  const n = s.appendix ? s.def.id.toUpperCase() : pad(s.num);
  const sec = s.def.sec;
  const numbered = sec > 0 && sec < APPX;
  const slug = String(C.sections[sec] || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `<div class="chrome" aria-hidden="true">
    <span class="ch-deck">${esc(C.title)}</span>
    <span class="ch-sec"><span class="ch-sec-n">${numbered ? String(sec).padStart(2, '0') : ''}</span><span class="ch-sec-name">${esc(C.sections[sec] || '')}</span><span class="ch-slug">~/${numbered ? String(sec).padStart(2, '0') + '-' : ''}${esc(slug)}</span></span>
    <span class="ch-who">${esc(cfgText(CONFIG.PRESENTER))}</span>
    <span class="ch-n"><b>${n}</b><span class="ch-total">${s.appendix ? '' : ' / ' + pad(total)}</span></span>
  </div>`;
}
function frameLabel(s) {
  const num = s.appendix ? s.def.id.toUpperCase() : String(s.num).padStart(2, '0');
  return `<div class="flabel" aria-hidden="true"><span class="n">${num}</span><span>${esc(slideTitleText(s))}</span></div>`;
}

function render() {
  const short = DURATION <= 20;
  deck.all = [];
  const order = (d) => (d.id[0] === 'a' ? 1000 : 0) + Number(d.id.slice(1));
  SLIDES.sort((a, b) => order(a) - order(b));
  SLIDES.forEach((def) => {
    if (short && def.optional) return;
    const rec = { def, c: C[def.id] || {}, appendix: def.sec === APPX };
    deck.all.push(rec);
  });
  deck.main = deck.all.filter((s) => !s.appendix);
  deck.appendix = deck.all.filter((s) => s.appendix);
  deck.main.forEach((s, i) => { s.num = i + 1; s.index = i; });
  deck.appendix.forEach((s, i) => { s.index = i; });
  layout();

  const html = [];
  for (const [sec, b] of Object.entries(deck.boxes)) {
    const name = C.sections[sec] || '';
    html.push(`<div class="sec-box" data-sec="${sec}" style="left:${b.x1}px;top:${b.y1}px;width:${b.x2 - b.x1}px;height:${b.y2 - b.y1}px"><span class="sec-tag">${esc(name)}</span></div>`);
  }
  world.innerHTML = html.join('');
  for (const s of deck.all) {
    const f = document.createElement('section');
    f.className = 'frame' + (s.def.canvas ? ' canvas-frame' : '') + (s.appendix ? ' is-appendix' : '') + (PACK.retint ? ' retint' : '');
    f.id = 'f-' + s.def.id;
    f.dataset.slide = s.def.id;
    f.dataset.layout = s.c.layout || 'custom';
    f.dataset.sec = s.def.sec;
    if (s.c.tone) f.dataset.tone = s.c.tone;
    f.style.setProperty('--sec', s.def.sec);
    f.style.left = s.x + 'px';
    f.style.top = s.y + 'px';
    f.setAttribute('aria-roledescription', C.ui.slide);
    const total = deck.main.length;
    f.setAttribute('aria-label', s.appendix ? `${s.def.id.toUpperCase()}: ${slideTitleText(s)}` : `${s.num} / ${total}: ${slideTitleText(s)}`);
    let inner = '';
    try { inner = s.def.render(s.c, s); } catch (err) { console.error('render', s.def.id, err); inner = `<p class="body">Render error in ${s.def.id}</p>`; }
    f.innerHTML = frameLabel(s) + chromeHTML(s) + `<div class="fi">${inner}</div>` + (IS_HANDOUT ? `<div class="print-notes">${fmtNotes(s.c.notes)}</div>` : '');
    world.appendChild(f);
    s.frame = f;
    s.fi = f.querySelector('.fi');
    s.steps = typeof s.def.steps === 'function' ? s.def.steps(s.c) : (s.def.steps || 0);
    s.ctx = { s, frame: f, fi: s.fi, c: s.c, token: DEAD, step: 0 };
  }
  // Scene setup + final state for every frame (what the overview and print show).
  for (const s of deck.all) {
    const t0 = performance.now();
    try { s.def.setup && s.def.setup(s.ctx); } catch (err) { console.error('setup', s.def.id, err); }
    applySteps(s, s.steps, true);
    try { s.def.final && s.def.final(s.ctx); } catch (err) { console.error('final', s.def.id, err); }
    const dt = performance.now() - t0;
    if (params.has('debug') && dt > 30) console.log('slow setup', s.def.id, Math.round(dt) + 'ms');
  }
  loadPlaceholders(world);
  smartApostrophes(world);
}

/* Step visibility: [data-step=k] shows from step k; [data-step-only="a,b"]
   only on those steps; [data-step-out=k] shows until step k. */
function applySteps(s, k, instant) {
  const f = s.frame;
  if (instant) f.classList.add('no-anim');
  $$('[data-step]', f).forEach((el) => el.classList.toggle('on', k >= Number(el.dataset.step)));
  $$('[data-step-only]', f).forEach((el) => el.classList.toggle('on', el.dataset.stepOnly.split(',').map(Number).includes(k)));
  $$('[data-step-out]', f).forEach((el) => el.classList.toggle('on', k < Number(el.dataset.stepOut)));
  if (instant) { void f.offsetWidth; f.classList.remove('no-anim'); }
  s.ctx.step = k;
}

/* Typographic apostrophes in prose (content stays easy to type with '). */
function smartApostrophes(root) {
  const skip = 'CODE, PRE, SCRIPT, STYLE, TEXTAREA, INPUT, .mono';
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.nodeValue.includes("'") && !(n.parentElement && n.parentElement.closest(skip)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach((n) => { n.nodeValue = n.nodeValue.replace(/(\p{L})'(\p{L})/gu, '$1’$2'); });
  if (LANG === 'fr') frenchSpacing(root);
}
/* French typography: thin no-break space before ; : ? ! and inside « ». */
function frenchSpacing(root) {
  const skip = 'CODE, PRE, SCRIPT, STYLE, TEXTAREA, INPUT, .mono, kbd';
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (/[;:?!«»]/.test(n.nodeValue) && !(n.parentElement && n.parentElement.closest(skip)) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach((n) => { n.nodeValue = n.nodeValue.replace(/ ([;:?!»])/g, ' $1').replace(/« /g, '« '); });
}

function loadPlaceholders(root) {
  $$('.ph[data-src]', root).forEach((ph) => {
    if (ph.dataset.loaded) return;
    ph.dataset.loaded = '1';
    const img = new Image();
    img.alt = ph.dataset.alt || ph.dataset.label || '';
    img.onload = () => { ph.classList.add('has-img'); ph.appendChild(img); };
    img.src = ph.dataset.src;
  });
  $$('img[data-optional]', root).forEach((img) => {
    img.addEventListener('error', () => img.remove(), { once: true });
    if (img.complete && !img.naturalWidth) img.remove();
  });
}

/* ---------- Camera ---------- */
const cam = { x: 0, y: 0, s: 0.5 };
const camAnim = { raf: 0, running: false, resolve: null };
let fitScale = 0.5;

function vpRect() {
  if (IS_PRESENTER) return viewport.getBoundingClientRect();
  return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
}
function hudMetrics() {
  const r = vpRect();
  if (IS_PRESENTER) return { top: 14, bottom: 14, side: 14, notes: 0, r };
  // Slides stage: the slide fills the screen; the HUD floats over it and hides when idle.
  if (STAGE === 'slides' && !deck.overview) return { top: 0, bottom: 0, side: 0, notes: deck.notesOpen ? Math.round(r.height * 0.34) : 0, r };
  const top = clamp(Math.round(r.height * 0.05), 34, 56);
  const bottom = clamp(Math.round(r.height * 0.05), 34, 56);
  const notes = deck.notesOpen ? Math.round(r.height * 0.34) : 0;
  return { top, bottom, side: clamp(Math.round(r.width * 0.018), 12, 36), notes, r };
}
/* The focus point = centre of the area left for the frame. */
function focusPoint() {
  const m = hudMetrics();
  const availW = m.r.width - 2 * m.side;
  const availH = m.r.height - m.top - m.bottom - m.notes;
  return { fx: m.r.width / 2, fy: m.top + availH / 2, availW, availH, m };
}
function fitFor(s) {
  const { availW, availH } = focusPoint();
  const sc = Math.min(availW / FW, availH / FH);
  return { x: s.x + FW / 2, y: s.y + FH / 2, s: sc };
}
function overviewTarget() {
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  Object.values(deck.boxes).forEach((b) => { x1 = Math.min(x1, b.x1); y1 = Math.min(y1, b.y1); x2 = Math.max(x2, b.x2); y2 = Math.max(y2, b.y2); });
  const { availW, availH } = focusPoint();
  const pad = 40;
  const sc = Math.min((availW - pad * 2) / (x2 - x1), (availH - pad * 2) / (y2 - y1));
  return { x: (x1 + x2) / 2, y: (y1 + y2) / 2, s: sc };
}

function applyCam() {
  const { fx, fy } = focusPoint();
  const tx = fx - cam.x * cam.s, ty = fy - cam.y * cam.s;
  world.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${cam.s})`;
  // Dot grid: spacing tied to the fit scale, slight parallax, fades out when zoomed far out.
  const rel = cam.s / fitScale;
  const sp = 26 * rel;
  const alpha = clamp((rel - 0.55) / 0.25, 0, 1);
  const par = 0.9;
  const ox = (((tx * par) % sp) + sp) % sp, oy = (((ty * par) % sp) + sp) % sp;
  dotsEl.style.transform = `translate3d(${ox - sp}px, ${oy - sp}px, 0) scale(${sp / 24})`;
  dotsEl.style.opacity = alpha;
  dotsState.ox = ox - sp / 2; dotsState.oy = oy - sp / 2; dotsState.sp = sp; dotsState.alpha = alpha;
  dotsState.tx = tx; dotsState.ty = ty; dotsState.s = cam.s;
}
const dotsState = { ox: 0, oy: 0, sp: 26, alpha: 1, tx: 0, ty: 0, s: 1 };

/* Smooth zoom-and-pan path (van Wijk & Nuij 2003, as popularised by
   d3.interpolateZoom). Views are [centreX, centreY, width-in-world]. */
function zoomPath(p0, p1, rho) {
  const [ux0, uy0, w0] = p0, [ux1, uy1, w1] = p1;
  const dx = ux1 - ux0, dy = uy1 - uy0, d2 = dx * dx + dy * dy;
  const rho2 = rho * rho, rho4 = rho2 * rho2;
  if (d2 < 1e-9) {
    const S = Math.log(w1 / w0) / rho;
    return { S, at: (t) => [ux0, uy0, w0 * Math.exp(rho * t * S)] };
  }
  const d1 = Math.sqrt(d2);
  const b0 = (w1 * w1 - w0 * w0 + rho4 * d2) / (2 * w0 * rho2 * d1);
  const b1 = (w1 * w1 - w0 * w0 - rho4 * d2) / (2 * w1 * rho2 * d1);
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
  const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
  const S = (r1 - r0) / rho;
  const coshr0 = Math.cosh(r0), sinhr0 = Math.sinh(r0);
  return {
    S,
    at: (t) => {
      const s = t * S;
      const u = (w0 / (rho2 * d1)) * (coshr0 * Math.tanh(rho * s + r0) - sinhr0);
      return [ux0 + u * dx, uy0 + u * dy, (w0 * coshr0) / Math.cosh(rho * s + r0)];
    },
  };
}

/* Move the camera. mode: 'pan' (straight, same zoom), 'fly' (zoom out then
   in), 'zoom' (straight interpolation incl. scale), 'cut'. Interruptible:
   a new call starts from wherever the camera is, with an ease-out so the
   motion keeps its momentum instead of restarting slowly. */
function camTo(target, o = {}) {
  const interrupted = camAnim.running;
  cancelAnimationFrame(camAnim.raf);
  if (camAnim.resolve) { camAnim.resolve(false); camAnim.resolve = null; }
  const from = { ...cam };
  if (o.mode === 'cut' || deck.flow) {
    Object.assign(cam, target); applyCam(); camAnim.running = false; settleWorld();
    return Promise.resolve(true);
  }
  if (reduced() && !o.allowMotion) return crossfadeTo(target);
  const { availW } = focusPoint();
  let path, dur = o.dur;
  if (o.mode === 'fly') {
    const p = zoomPath([from.x, from.y, availW / from.s], [target.x, target.y, availW / target.s], o.rho || 1.15);
    path = (t) => { const [x, y, w] = p.at(t); return { x, y, s: availW / w }; };
    dur = dur || clamp(p.S * 520, 520, 800);
  } else {
    path = (t) => ({ x: lerp(from.x, target.x, t), y: lerp(from.y, target.y, t), s: from.s * Math.pow(target.s / from.s, t) });
    dur = dur || 650;
  }
  if (interrupted && !o.dur) dur = Math.min(dur, 480);
  const ease = interrupted ? EASE.out : (o.ease || EASE.inOut);
  world.classList.add('moving');
  camAnim.running = true;
  const t0 = performance.now();
  return new Promise((resolve) => {
    camAnim.resolve = resolve;
    const tick = (now) => {
      const t = clamp((now - t0) / dur, 0, 1);
      Object.assign(cam, path(ease(t)));
      applyCam();
      if (o.onProgress) o.onProgress(t);
      if (t < 1) { camAnim.raf = requestAnimationFrame(tick); return; }
      camAnim.running = false;
      camAnim.resolve = null;
      settleWorld();
      resolve(true);
    };
    camAnim.raf = requestAnimationFrame(tick);
  });
}
/* Reduced motion: no travel; a short crossfade swaps the view. */
function crossfadeTo(target) {
  return new Promise((resolve) => {
    world.style.transition = 'opacity 120ms ease';
    world.style.opacity = '0';
    setTimeout(() => {
      Object.assign(cam, target); applyCam();
      world.style.opacity = '1';
      setTimeout(() => { world.style.transition = ''; resolve(true); }, 140);
    }, 120);
  });
}
/* Drop will-change after a move so text re-rasterises crisply. */
function settleWorld() { requestAnimationFrame(() => world.classList.remove('moving')); }

function updateLabelScale() {
  const f = deck.cur ? fitFor(deck.cur).s : fitScale;
  fitScale = f;
  world.style.setProperty('--lbl-k', (1 / f).toFixed(4));
}

/* While the camera travels far (fly, overview), intermediate frames show as
   empty artboards so nothing new is laid out or rasterised mid-flight. */
let revealJob = 0;
function setGhosts(keep) {
  cancelAnimationFrame(revealJob);
  const k = new Set(keep.filter(Boolean));
  deck.all.forEach((s) => s.frame.classList.toggle('ghost', !k.has(s)));
}
function clearGhosts() { cancelAnimationFrame(revealJob); deck.all.forEach((s) => s.frame.classList.remove('ghost')); }
/* After a flight: the current frame and its neighbours get their content back. */
function revealNear(s) {
  if (!s) return;
  const list = s.appendix ? deck.appendix : deck.main;
  [s, list[s.index - 1], list[s.index + 1]].forEach((x) => x && x.frame.classList.remove('ghost'));
}
/* Overview: bring frames back a few per frame, nearest to the camera first. */
function revealAll() {
  cancelAnimationFrame(revealJob);
  const todo = deck.all.filter((s) => s.frame.classList.contains('ghost'));
  const d = (s) => Math.hypot(s.x + FW / 2 - cam.x, s.y + FH / 2 - cam.y);
  todo.sort((a, b) => d(a) - d(b));
  const tick = () => {
    todo.splice(0, 4).forEach((s) => s.frame.classList.remove('ghost'));
    if (todo.length) revealJob = requestAnimationFrame(tick);
  };
  revealJob = requestAnimationFrame(tick);
}

/* ---------- Navigation ---------- */
function navList() { return deck.cur && deck.cur.appendix ? deck.appendix : deck.main; }
function sectionOf(s) { return s.def.sec; }

function setInert(cur) {
  for (const s of deck.all) {
    const on = s === cur && !deck.flow;
    if (deck.flow) { s.frame.inert = false; continue; }
    s.frame.inert = !on;
  }
}

function go(target, step = 0, o = {}) {
  if (!target) return;
  if (deck.overview && !o.fromOverview) exitOverview(false);
  const prev = deck.cur;
  // Already there: keep the generation, so an arrival still in progress (presenter window opening) can finish.
  if (prev === target) { setStep(step, o); return; }
  const gen = ++deck.gen;

  // Leave the previous frame.
  if (prev) {
    prev.ctx.token.cancel();
    prev.frame.classList.remove('is-current', 'is-incoming');
    try { prev.def.leave && prev.def.leave(prev.ctx); } catch (e) { console.error(e); }
  }

  deck.cur = target;
  deck.step = clamp(step, 0, target.steps);
  const forward = o.dir !== -1;
  const fresh = forward && deck.step === 0 && (!o.instant || o.first);
  target.ctx.token.cancel();
  target.ctx.token = new Token();
  applySteps(target, deck.step, true);
  if (fresh && !reduced() && !deck.flow) {
    target.frame.classList.add('is-incoming');
    // Let the slide stage its pre-entrance state while it is still off-screen.
    try { target.def.prepare && target.def.prepare(target.ctx); } catch (e) { console.error('prepare', target.def.id, e); }
  }
  setInert(target);
  updateHud();
  broadcastState();

  if (deck.flow) {
    if (!o.fromScroll) target.frame.scrollIntoView({ block: 'start', behavior: reduced() || o.instant ? 'auto' : 'smooth' });
    arrive(target, prev, gen, fresh);
    return;
  }

  updateLabelScale();
  const fit = fitFor(target);
  if (STAGE === 'slides') {
    camTo(fit, { mode: 'cut' });
    stageTransition(prev, target, forward, o.instant ? 'cut' : packTransition(prev, target));
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (gen !== deck.gen) return;
      target.frame.classList.remove('is-incoming');
      target.frame.classList.add('is-current');
      arrive(target, prev, gen, fresh);
    }));
    return;
  }
  const neighbor = prev && prev.row === target.row && Math.abs(prev.x - target.x) <= FW + GAP + 1;
  const mode = o.instant ? 'cut' : (neighbor && !deck.overviewReturn ? 'pan' : 'fly');
  deck.overviewReturn = false;
  const rho = target.def.flyRho || 1.15;
  let shown = false;
  const showCurrent = () => {
    if (shown || gen !== deck.gen) return;
    shown = true;
    target.frame.classList.remove('is-incoming');
    target.frame.classList.add('is-current');
  };
  if (mode === 'cut') {
    camTo(fit, { mode });
    // Let the hidden "incoming" state render once so the entrance transitions run.
    requestAnimationFrame(() => requestAnimationFrame(() => { showCurrent(); arrive(target, prev, gen, fresh); }));
    return;
  }
  if (mode === 'fly' && !reduced()) setGhosts([prev, target]);
  else target.frame.classList.remove('ghost');
  camTo(fit, { mode, rho, dur: target.def.flyDur && mode === 'fly' ? target.def.flyDur : undefined, onProgress: (t) => { if (t > 0.55) showCurrent(); } })
    .then((done) => { if (done) { revealNear(target); showCurrent(); arrive(target, prev, gen, fresh); } });
  if (reduced()) showCurrent();
}

/* Slides stage: the camera cuts and the frames themselves move. The leaving
   frame is shifted onto the incoming one's spot so both can be animated.
   Kinds: fade, rise, push, wipe, cut. Transform/opacity/clip-path only;
   a new move finishes the running one first, so rapid keypresses never queue. */
const stageRun = { anims: [], prev: null };
function stageFinish() {
  stageRun.anims.forEach((a) => { try { a.finish(); } catch (e) { /* gone */ } });
  stageRun.anims = [];
  if (stageRun.prev) { stageRun.prev.frame.classList.remove('is-leaving'); stageRun.prev.frame.style.transform = ''; stageRun.prev = null; }
}
function stageTransition(prev, target, forward, kind) {
  stageFinish();
  deck.all.forEach((s) => s.frame.classList.toggle('is-shown', s === target));
  stageTint(target);
  if (!prev || prev === target || deck.overview) return;
  if (reduced() && kind !== 'cut') kind = 'fade';
  if (kind === 'cut') return;
  const pf = prev.frame, tf = target.frame;
  pf.style.transform = `translate(${target.x - prev.x}px, ${target.y - prev.y}px)`;
  pf.classList.add('is-leaving');
  stageRun.prev = prev;
  const dir = forward ? 1 : -1;
  const T = PACK.timing || {};
  const play = (el, frames, opt) => { const a = el.animate(frames, { fill: 'none', ...opt }); stageRun.anims.push(a); return a; };
  const drawer = 'cubic-bezier(0.32, 0.72, 0, 1)';
  let last;
  if (kind === 'fade') {
    const d = T.fade || 420;
    play(pf, [{ opacity: 1 }, { opacity: 0 }], { duration: d, easing: 'ease' });
    last = play(tf, [{ opacity: 0 }, { opacity: 1 }], { duration: d, easing: 'ease' });
  } else if (kind === 'rise') {
    const d = T.rise || 620;
    play(pf, [{ opacity: 1 }, { opacity: 0 }], { duration: Math.round(d * 0.45), easing: 'ease' });
    last = play(tf, [{ opacity: 0, translate: `0 ${48 * dir}px` }, { opacity: 1, translate: '0 0' }], { duration: d, easing: CSS_EASE.out });
  } else if (kind === 'push') {
    const d = T.push || 640;
    play(pf, [{ translate: '0 0', opacity: 1 }, { translate: `${-28 * dir}% 0`, opacity: 0.4 }], { duration: d, easing: drawer });
    last = play(tf, [{ translate: `${100 * dir}% 0` }, { translate: '0 0' }], { duration: d, easing: drawer });
  } else if (kind === 'wipe') {
    const d = T.wipe || 680;
    const from = forward ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
    last = play(tf, [{ clipPath: from }, { clipPath: 'inset(0 0 0 0)' }], { duration: d, easing: CSS_EASE.inOut });
  }
  if (last) last.finished.then(() => { if (stageRun.prev === prev) stageFinish(); }, () => {});
  else stageFinish();
}
/* The letterbox around a slide takes the slide's own background, so it reads full-bleed. */
function stageTint(s) {
  if (STAGE !== 'slides' || !s) return;
  document.body.style.setProperty('--stage-bg', getComputedStyle(s.frame).backgroundColor);
}

function arrive(target, prev, gen, fresh) {
  if (gen !== deck.gen) return;
  target.frame.classList.add('is-current');
  target.frame.classList.remove('is-incoming');
  if (prev && prev !== target) {
    applySteps(prev, prev.steps, true);
    try { prev.def.final && prev.def.final(prev.ctx); } catch (e) { console.error(e); }
  }
  const ctx = target.ctx;
  try {
    if (fresh && target.def.enter) target.def.enter(ctx);
    else if (target.def.enterBack) target.def.enterBack(ctx);
    if (target.def.step && deck.step > 0 && !fresh) target.def.step(ctx, deck.step, 0, true);
  } catch (e) { console.error('enter', target.def.id, e); }
  trailFor(target);
}

function setStep(k, o = {}) {
  const s = deck.cur;
  if (!s) return;
  k = clamp(k, 0, s.steps);
  const prevK = deck.step;
  if (k === prevK && !o.force) return;
  deck.step = k;
  applySteps(s, k, !!o.instant || deck.flow);
  try { s.def.step && s.def.step(s.ctx, k, prevK, !!o.instant); } catch (e) { console.error('step', s.def.id, e); }
  updateHud();
  broadcastState();
}

function next() {
  const s = deck.cur;
  if (!s) return;
  if (!deck.flow && deck.step < s.steps) { setStep(deck.step + 1); return; }
  const list = navList();
  const n = list[s.index + 1];
  if (n) go(n, 0, { dir: 1 });
}
function prev() {
  const s = deck.cur;
  if (!s) return;
  if (!deck.flow && deck.step > 0) { setStep(deck.step - 1); return; }
  const list = navList();
  const p = list[s.index - 1];
  if (p) go(p, deck.flow ? 0 : p.steps, { dir: -1 });
}
function goSection(n) {
  const s = deck.main.find((x) => x.def.sec === n);
  if (s) go(s, 0, { dir: s.index >= (deck.cur ? deck.cur.index : 0) ? 1 : -1 });
}

/* ---------- Hash ---------- */
function hashFor(s, k) {
  const base = s.appendix ? `#/${s.def.id.toUpperCase()}` : `#/${s.num}`;
  return k ? `${base}/${k}` : base;
}
function fromHash() {
  const m = location.hash.match(/^#\/(a\d+|\d+)(?:\/(\d+))?/i);
  if (!m) return null;
  const key = m[1].toLowerCase();
  const s = key.startsWith('a') ? deck.appendix.find((x) => x.def.id === key) : deck.main[Number(key) - 1];
  return s ? { s, step: Number(m[2] || 0) } : null;
}

/* ---------- HUD ---------- */
function updateHud() {
  const s = deck.cur;
  if (!s) return;
  const total = deck.main.length;
  $('#counter').textContent = s.appendix ? s.def.id.toUpperCase() : `${s.num} / ${total}`;
  const p = s.appendix ? 1 : (s.index + (s.steps ? deck.step / (s.steps + 1) : 0)) / Math.max(1, total - 1);
  $('#progress').style.transform = `scaleX(${clamp(p, 0, 1)})`;
  const sec = sectionOf(s);
  $('#layers-pill').innerHTML = `${icon('stack')}<span class="sec-n">${sec > 0 && sec < APPX ? sec : ''}</span><span class="sec-name">${esc(C.sections[sec])}<span class="ink3"> / ${esc(slideTitleText(s))}</span></span>`;
  $$('#layers-pop button').forEach((b) => b.setAttribute('aria-current', String(Number(b.dataset.sec) === sec)));
  $$('#avatars .av[data-who="agent"]').forEach((a) => { a.hidden = !s.def.agent; });
  if (!IS_PRESENTER) history.replaceState(null, '', hashFor(s, deck.step));
  const live = $('#sr-live');
  const msg = `${s.appendix ? s.def.id.toUpperCase() : `${s.num} / ${total}`}: ${slideTitleText(s)}`;
  if (live.dataset.last !== msg) { live.textContent = msg; live.dataset.last = msg; }
  updateNotes();
  if (IS_PRESENTER) presenterUpdate();
}

function buildHud() {
  const btn = (act, ic) => { const b = $(`.hud-btn[data-act="${act}"]`); b.innerHTML = icon(ic); b.title = b.getAttribute('aria-label'); };
  $('.hud-btn[data-act="overview"]').setAttribute('aria-label', C.ui.overview + ' (O)');
  $('.hud-btn[data-act="notes"]').setAttribute('aria-label', C.ui.notes + ' (S)');
  $('.hud-btn[data-act="help"]').setAttribute('aria-label', C.ui.shortcuts + ' (?)');
  $('.hud-btn[data-act="prev"]').setAttribute('aria-label', C.ui.prev);
  $('.hud-btn[data-act="next"]').setAttribute('aria-label', C.ui.next);
  btn('overview', 'frame-corners'); btn('notes', 'note'); btn('help', 'keyboard'); btn('prev', 'caret-left'); btn('next', 'caret-right');
  $('.hud-top').setAttribute('aria-label', C.ui.people);
  $$('.hud-btn[data-act]').forEach((b) => b.addEventListener('click', () => {
    const a = b.dataset.act;
    if (a === 'prev') prev();
    else if (a === 'next') next();
    else if (a === 'overview') toggleOverview();
    else if (a === 'notes') toggleNotes();
    else if (a === 'help') toggleHelp();
  }));
  // Avatars: who is "in the file".
  $('#avatars').innerHTML = PEOPLE.map((w) => `<span class="av" data-who="${w}" title="${esc(personName(w))}" ${w === 'agent' ? 'hidden' : ''}>${w === 'agent' ? icon('robot') : esc(personInitial(w))}</span>`).join('') ;
  // Layers popover (mini layers panel): sections 1-11.
  const pop = $('#layers-pop');
  pop.innerHTML = C.sections.map((name, i) => (i >= 1 && i < APPX && deck.main.some((s) => s.def.sec === i))
    ? `<button type="button" data-sec="${i}">${icon('hash')}<span class="tnum ink3">${i}</span><span>${esc(name)}</span></button>` : '').join('');
  const pill = $('#layers-pill');
  const closePop = () => { pop.hidden = true; pill.setAttribute('aria-expanded', 'false'); };
  pill.addEventListener('click', () => { const open = pop.hidden; pop.hidden = !open; pill.setAttribute('aria-expanded', String(open)); if (open) { const b = pop.querySelector('[aria-current="true"]') || pop.querySelector('button'); b && b.focus(); } });
  pop.addEventListener('click', (e) => { const b = e.target.closest('button[data-sec]'); if (b) { closePop(); goSection(Number(b.dataset.sec)); } });
  pop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closePop(); pill.focus(); } });
  document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !pop.contains(e.target) && !pill.contains(e.target)) closePop(); });
  deck.closeLayers = closePop;
  // Help
  const keys = C.ui.keys.map(([k, d]) => `<dt>${k.split(' ').map((x) => `<kbd>${esc(x)}</kbd>`).join('')}</dt><dd>${esc(d)}</dd>`).join('');
  $('#help-card').innerHTML = `<h2 id="help-title">${esc(C.ui.shortcuts)}</h2><dl>${keys}</dl>`;
  $('#help').addEventListener('click', (e) => { if (e.target.id === 'help') toggleHelp(false); });
}

/* ---------- Notes ---------- */
function updateNotes() {
  const s = deck.cur;
  if (!s || (!deck.notesOpen && !IS_PRESENTER)) return;
  const list = navList();
  const nx = list[s.index + 1];
  const title = `${s.appendix ? s.def.id.toUpperCase() : s.num}. ${slideTitleText(s)}${s.steps ? `  (${C.ui.step} ${deck.step}/${s.steps})` : ''}`;
  const body = fmtNotes(s.c.notes);
  const side = `<div>${esc(C.ui.nextSlide)}</div><b>${nx ? esc(slideTitleText(nx)) : '·'}</b><div>${esc(C.ui.sectionLbl)}: ${esc(C.sections[s.def.sec])}</div>`;
  if (IS_PRESENTER) { $('#pv-notes-title').textContent = title; $('#pv-notes').innerHTML = body; smartApostrophes($('#pv-notes')); return; }
  $('#notes-title').textContent = title;
  $('#notes-body').innerHTML = body;
  smartApostrophes($('#notes-body'));
  $('#notes-side').innerHTML = side;
}
function toggleNotes(force) {
  if (deck.flow) return;
  deck.notesOpen = force ?? !deck.notesOpen;
  $('#notes').classList.toggle('open', deck.notesOpen);
  $('#notes').setAttribute('aria-hidden', String(!deck.notesOpen));
  updateNotes();
  refit();
}
function toggleHelp(force) {
  const h = $('#help');
  const open = force ?? h.hidden;
  h.hidden = !open;
  if (open) $('#help-card').setAttribute('tabindex', '-1'), $('#help-card').focus();
}

/* ---------- Overview ---------- */
function toggleOverview() { deck.overview ? exitOverview(true) : enterOverview(); }
function enterOverview() {
  if (deck.flow || !deck.cur) return;
  deck.overview = true;
  document.body.classList.add('overview');
  stageFinish();
  deck.ovSel = deck.cur;
  setHover(deck.cur);
  buildOvLabels();
  if (!reduced()) setGhosts([deck.cur]);
  camTo(overviewTarget(), { mode: 'zoom', dur: 700 }).then((done) => { if (done) revealAll(); if (deck.overview) placeOvLabels(true); });
  viewport.setAttribute('tabindex', '0');
  viewport.focus({ preventScroll: true });
}
function exitOverview(back) {
  deck.overview = false;
  document.body.classList.remove('overview');
  $$('.ov-label').forEach((l) => l.classList.remove('show'));
  $$('.frame.is-hover').forEach((f) => f.classList.remove('is-hover'));
  viewport.removeAttribute('tabindex');
  if (back && deck.cur) {
    if (!reduced()) setGhosts([deck.cur]);
    camTo(fitFor(deck.cur), { mode: 'zoom', dur: 650 }).then((done) => { if (done) revealNear(deck.cur); });
  } else deck.overviewReturn = true;
}
function setHover(s) {
  $$('.frame.is-hover').forEach((f) => f.classList.remove('is-hover'));
  if (s) s.frame.classList.add('is-hover');
  deck.ovSel = s;
}
function buildOvLabels() {
  const box = $('#ov-labels');
  box.innerHTML = Object.entries(deck.boxes).map(([sec, b]) => `<div class="ov-label" data-sec="${sec}">${esc(C.sections[sec])}</div>`).join('');
}
function placeOvLabels(show) {
  const { fx, fy } = focusPoint();
  $$('.ov-label').forEach((l) => {
    const b = deck.boxes[l.dataset.sec];
    l.style.left = (fx + (b.x1 - cam.x) * cam.s) + 'px';
    l.style.top = (fy + (b.y1 - cam.y) * cam.s) + 'px';
    l.classList.toggle('show', !!show);
  });
}
function worldPoint(clientX, clientY) {
  const r = vpRect();
  const { fx, fy } = focusPoint();
  return { x: cam.x + (clientX - r.left - fx) / cam.s, y: cam.y + (clientY - r.top - fy) / cam.s };
}
function frameAt(clientX, clientY) {
  const p = worldPoint(clientX, clientY);
  return deck.all.find((s) => p.x >= s.x && p.x <= s.x + FW && p.y >= s.y && p.y <= s.y + FH) || null;
}
function ovMove(dir) {
  const cur = deck.ovSel || deck.cur;
  let best = null, bd = Infinity;
  for (const s of deck.all) {
    if (s === cur) continue;
    const dx = s.x - cur.x, dy = s.y - cur.y;
    const ok = dir === 'left' ? dx < 0 && Math.abs(dy) < 10 : dir === 'right' ? dx > 0 && Math.abs(dy) < 10 : dir === 'up' ? dy < 0 : dy > 0;
    if (!ok) continue;
    const d = Math.abs(dx) + Math.abs(dy) * (dir === 'up' || dir === 'down' ? 0.5 : 3);
    if (d < bd) { bd = d; best = s; }
  }
  if (best) setHover(best);
}
function ovPick(s) {
  if (!s) return;
  exitOverview(false);
  go(s, 0, { dir: 1, fromOverview: true });
}

/* ---------- Theme, grid, fullscreen, language ---------- */
function setTheme(t) {
  document.documentElement.dataset.theme = t;
  try { localStorage.setItem(STORE_KEY + '-' + PACK.id + '-theme', t); } catch (e) { /* storage blocked */ }
}
function toggleTheme() { setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'); stageTint(deck.cur); }
/* K: next embedded theme pack (only when the deck was built with several). */
function cyclePack() {
  const ids = Object.keys(PACKS);
  if (ids.length < 2) return;
  const p = new URLSearchParams(location.search);
  p.set('pack', ids[(ids.indexOf(PACK.id) + 1) % ids.length]);
  location.search = p.toString();
}
function toggleGrid() { document.body.classList.toggle('no-grid'); }
function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
}
function toggleLang() {
  const p = new URLSearchParams(location.search);
  if (LANGS.length < 2) return;
  p.set('lang', LANGS[(LANGS.indexOf(LANG) + 1) % LANGS.length]);
  location.search = p.toString() + (location.hash ? '' : '');
}

/* ---------- Input ---------- */
function onKey(e) {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
  const t = e.target;
  if (t && t.closest && t.closest('input, textarea, select, [contenteditable="true"], [data-keys="local"]')) {
    if (e.key === 'Escape') { t.blur(); e.preventDefault(); }
    return;
  }
  const onButton = t && t.closest && t.closest('button, a, summary, [role="button"], [role="switch"]');
  if (!$('#help').hidden) {
    if (e.key === 'Escape' || e.key === '?' || e.key === 'h') { toggleHelp(false); e.preventDefault(); }
    return;
  }
  if (deck.overview) {
    const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
    if (map[e.key]) { ovMove(map[e.key]); e.preventDefault(); return; }
    if (e.key === 'Enter' || e.key === ' ') { ovPick(deck.ovSel); e.preventDefault(); return; }
    if (e.key === 'Escape' || e.key === 'o' || e.key === 'O') { exitOverview(true); e.preventDefault(); return; }
    return;
  }
  const k = e.key;
  if ((k === ' ' || k === 'Enter') && onButton) return;
  let handled = true;
  switch (k) {
    case 'ArrowRight': case 'ArrowDown': case 'PageDown': next(); break;
    case ' ': e.shiftKey ? prev() : next(); break;
    case 'ArrowLeft': case 'ArrowUp': case 'PageUp': prev(); break;
    case 'Home': go(deck.main[0], 0, { dir: -1 }); break;
    case 'End': go(deck.main[deck.main.length - 1], 0, { dir: 1 }); break;
    case 'o': case 'O': toggleOverview(); break;
    case 's': case 'S': toggleNotes(); break;
    case 'f': case 'F': toggleFullscreen(); break;
    case 't': case 'T': toggleTheme(); break;
    case 'g': case 'G': toggleGrid(); break;
    case 'p': case 'P': openPresenter(); break;
    case 'l': case 'L': toggleLang(); break;
    case 'k': case 'K': cyclePack(); break;
    case '?': case 'h': case 'H': toggleHelp(); break;
    case 'Escape': if (deck.notesOpen) toggleNotes(false); else if (deck.closeLayers) deck.closeLayers(); break;
    default:
      if (/^[1-9]$/.test(k)) goSection(Number(k));
      else handled = false;
  }
  if (handled) e.preventDefault();
}

function bindInput() {
  document.addEventListener('keydown', onKey);
  viewport.addEventListener('scroll', () => { if (!deck.flow && (viewport.scrollTop || viewport.scrollLeft)) { viewport.scrollTop = 0; viewport.scrollLeft = 0; } });
  // Mouse wheel (camera mode): down = next, up = previous. One gesture = one step:
  // a notched wheel or a trackpad flick (with its inertia tail) moves once, then the
  // wheel must rest for 180ms (and at least 450ms must pass) before the next move.
  let wheelSum = 0, wheelLast = 0, wheelFired = 0, wheelLocked = false;
  viewport.addEventListener('wheel', (e) => {
    if (deck.flow || deck.overview || e.ctrlKey) return; // pinch-zoom and phone scrolling stay native
    if (e.target.closest && e.target.closest('input, textarea, select, [data-keys="local"]')) return;
    e.preventDefault();
    const now = performance.now();
    if (now - wheelLast > 180) { wheelSum = 0; if (now - wheelFired > 450) wheelLocked = false; }
    wheelLast = now;
    if (wheelLocked) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    if (Math.abs(dy) < Math.abs(e.deltaX)) return; // horizontal swipes are not slide changes
    wheelSum += dy;
    if (Math.abs(wheelSum) < 40) return;
    wheelLocked = true; wheelFired = now;
    if (wheelSum > 0) next(); else prev();
    wheelSum = 0;
  }, { passive: false });
  // Overview: hover + click via hit-testing (frames are inert there).
  viewport.addEventListener('pointermove', (e) => { if (deck.overview) setHover(frameAt(e.clientX, e.clientY)); });
  viewport.addEventListener('click', (e) => { if (deck.overview) ovPick(frameAt(e.clientX, e.clientY)); });
  // Touch swipe (camera mode): left = next, right = previous.
  let sx = 0, sy = 0, st = 0, tracking = false;
  viewport.addEventListener('pointerdown', (e) => {
    if (deck.flow || deck.overview || e.pointerType === 'mouse') return;
    if (e.target.closest('input, button, select, textarea, [data-keys="local"]')) return;
    tracking = true; sx = e.clientX; sy = e.clientY; st = performance.now();
  });
  viewport.addEventListener('pointerup', (e) => {
    if (!tracking) return;
    tracking = false;
    const dx = e.clientX - sx, dy = e.clientY - sy, dt = performance.now() - st;
    if (Math.abs(dx) > Math.abs(dy) * 1.3 && (Math.abs(dx) > 60 || Math.abs(dx) / dt > 0.5)) { dx < 0 ? next() : prev(); }
  });
  viewport.addEventListener('pointercancel', () => { tracking = false; });
  window.addEventListener('resize', () => refit());
  window.addEventListener('hashchange', () => {
    const h = fromHash();
    if (h && (h.s !== deck.cur || h.step !== deck.step)) go(h.s, h.step, { dir: 1, instant: false });
  });
}

function refit() {
  if (deck.flow) return;
  updateLabelScale();
  if (deck.overview) { camTo(overviewTarget(), { mode: 'cut' }); placeOvLabels(true); return; }
  if (!deck.cur) return;
  camTo(fitFor(deck.cur), { mode: 'cut' });
}

/* ---------- Flow mode (phones / portrait) ---------- */
const flowMQ = mql('(max-width: 767px), (orientation: portrait) and (max-width: 1100px)');
let flowIO = null;
function setFlow(on) {
  if (IS_PRESENTER) on = false;
  deck.flow = on;
  document.documentElement.classList.toggle('mode-flow', on);
  document.documentElement.classList.toggle('mode-camera', !on);
  if (flowIO) { flowIO.disconnect(); flowIO = null; }
  if (on) {
    clearGhosts();
    if (deck.overview) exitOverview(false);
    if (deck.notesOpen) toggleNotes(false);
    deck.all.forEach((s) => { s.frame.inert = false; applySteps(s, s.steps, true); s.frame.classList.remove('is-incoming'); });
    world.style.transform = '';
    flowIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting && en.intersectionRatio > 0.4) {
          const s = deck.all.find((x) => x.frame === en.target);
          if (s && s !== deck.cur) go(s, s.steps, { dir: 1, fromScroll: true, instant: true });
        }
      });
    }, { root: viewport, threshold: [0.4, 0.6] });
    deck.all.forEach((s) => flowIO.observe(s.frame));
    fitStages();
    if (deck.cur) requestAnimationFrame(() => deck.cur.frame.scrollIntoView({ block: 'start' }));
  } else {
    setInert(deck.cur);
    if (deck.cur) { applySteps(deck.cur, deck.step, true); refit(); }
    fitStages();
  }
}
/* Stages (fixed-size mini canvases) scale to the column width in flow mode. */
function fitStages() {
  $$('.stage[data-w]').forEach((st) => {
    if (!deck.flow) { st.style.zoom = ''; return; }
    const w = Number(st.dataset.w);
    // Narrow stages shrink to the column; wide diagrams keep a legible size and scroll sideways.
    if (w > 900 && !st.parentElement.classList.contains('flow-scroll')) {
      const wrap = document.createElement('div');
      wrap.className = 'flow-scroll';
      st.before(wrap);
      wrap.appendChild(st);
    }
    const host = st.parentElement.classList.contains('flow-scroll') ? st.parentElement.parentElement : st.parentElement;
    const cs = getComputedStyle(host);
    const avail = (host.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)) || (window.innerWidth - 40);
    st.style.zoom = String(w > 900 ? 0.6 : Math.min(1, avail / w));
  });
}

/* ---------- Presenter sync (BroadcastChannel + postMessage + storage) ---------- */
const Sync = {
  id: Math.random().toString(36).slice(2),
  n: 0, seen: new Set(), peers: new Set(), chan: null, applying: false,
  init() {
    try { this.chan = new BroadcastChannel(STORE_KEY); this.chan.onmessage = (e) => this.recv(e.data); } catch (e) { this.chan = null; }
    window.addEventListener('message', (e) => { if (e.data && e.data.__deck) { if (e.source) this.peers.add(e.source); this.recv(e.data.__deck); } });
    window.addEventListener('storage', (e) => { if (e.key === STORE_KEY && e.newValue) { try { this.recv(JSON.parse(e.newValue)); } catch (err) { /* ignore */ } } });
    if (window.opener) { this.peers.add(window.opener); }
  },
  send(msg) {
    msg.from = this.id; msg.n = ++this.n;
    if (this.chan) { try { this.chan.postMessage(msg); } catch (e) { /* closed */ } }
    this.peers.forEach((w) => { try { if (!w.closed) w.postMessage({ __deck: msg }, '*'); } catch (e) { /* gone */ } });
    try { localStorage.setItem(STORE_KEY, JSON.stringify(msg)); } catch (e) { /* blocked */ }
  },
  recv(msg) {
    if (!msg || msg.from === this.id) return;
    const key = msg.from + ':' + msg.n;
    if (this.seen.has(key)) return;
    this.seen.add(key);
    if (msg.t === 'state') {
      const s = deck.all.find((x) => x.def.id === msg.id);
      if (!s) return;
      this.applying = true;
      if (s !== deck.cur) go(s, msg.step, { dir: msg.dir || 1 }); else setStep(msg.step);
      this.applying = false;
    } else if (msg.t === 'hello') {
      broadcastState(true);
    }
  },
};
function broadcastState(force) {
  if (Sync.applying && !force) return;
  if (!deck.cur) return;
  Sync.send({ t: 'state', id: deck.cur.def.id, step: deck.step });
}
function openPresenter() {
  if (IS_PRESENTER || deck.flow) return;
  const url = location.pathname + '?presenter&lang=' + LANG + (DURATION <= 20 ? '&duration=' + DURATION : '') + location.hash;
  const w = window.open(url, STORE_KEY + '-presenter', 'width=1400,height=860');
  if (w) Sync.peers.add(w);
}

/* ---------- Presenter view ---------- */
let pvStart = 0, pvPaused = 0, pvRunning = false;
function presenterSetup() {
  document.documentElement.classList.add('presenter');
  const pv = document.createElement('div');
  pv.id = 'pv';
  pv.innerHTML = `
    <div class="pv-top">
      <div class="pv-clock"><span class="pv-k">${esc(C.ui.elapsed)}</span><button type="button" id="pv-timer" class="pv-time tnum">00:00</button><span class="pv-k" id="pv-target"></span></div>
      <div class="pv-clock"><span class="pv-k">${esc(C.ui.clock)}</span><span id="pv-now" class="pv-time tnum"></span></div>
      <div class="pv-count tnum" id="pv-count"></div>
      <div class="pv-ctl"><button type="button" class="btn" id="pv-prev">${icon('caret-left')}${esc(C.ui.prev)}</button><button type="button" class="btn primary" id="pv-next">${esc(C.ui.next)}${icon('caret-right')}</button></div>
    </div>
    <div class="pv-next"><div class="pv-k">${esc(C.ui.nextSlide)}</div><div class="pv-next-box" id="pv-next-box"></div></div>
    <div class="pv-notes"><div class="pv-k" id="pv-notes-title"></div><div class="pv-notes-body" id="pv-notes"></div></div>`;
  document.body.appendChild(pv);
  $('#pv-prev').addEventListener('click', prev);
  $('#pv-next').addEventListener('click', next);
  $('#pv-target').textContent = `/ ${DURATION}:00`;
  $('#pv-timer').addEventListener('click', () => {
    if (!pvRunning) { pvStart = performance.now() - pvPaused; pvRunning = true; }
    else { pvPaused = performance.now() - pvStart; pvRunning = false; }
  });
  $('#pv-timer').title = C.ui.timerHint;
  const tick = () => {
    const ms = pvRunning ? performance.now() - pvStart : pvPaused;
    const s = Math.floor(ms / 1000);
    const el = $('#pv-timer');
    el.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    el.classList.toggle('late', s > DURATION * 60 * 0.9);
    $('#pv-now').textContent = new Date().toLocaleTimeString(LANG === 'fr' ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
    setTimeout(tick, 500);
  };
  tick();
  Sync.send({ t: 'hello' });
}
function presenterUpdate() {
  if (!IS_PRESENTER) return;
  const s = deck.cur;
  if (!pvRunning && pvPaused === 0 && s && s.index > 0) { pvStart = performance.now(); pvRunning = true; }
  $('#pv-count').textContent = s.appendix ? s.def.id.toUpperCase() : `${s.num} / ${deck.main.length}${s.steps ? `  ·  ${deck.step}/${s.steps}` : ''}`;
  const list = navList();
  const nx = list[s.index + 1];
  const box = $('#pv-next-box');
  box.innerHTML = '';
  if (!nx) { box.innerHTML = `<div class="pv-end">${esc(C.ui.end)}</div>`; return; }
  const clone = nx.frame.cloneNode(true);
  clone.removeAttribute('id');
  clone.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  clone.classList.remove('is-current', 'is-incoming', 'is-hover', 'ghost');
  clone.inert = true;
  clone.style.left = '0px'; clone.style.top = '0px';
  const wrap = document.createElement('div');
  wrap.className = 'pv-scale';
  wrap.appendChild(clone);
  box.appendChild(wrap);
  const k = Math.min(box.clientWidth / FW, box.clientHeight / FH);
  wrap.style.transform = `scale(${k})`;
}

/* ---------- Overdrive: presence field on the title frame ----------
   Dots light up in each cursor's colour where it passes (awareness made
   visible on the canvas itself). Runs only while the title frame is
   current and its cursors move; stops by itself after ~5s. */
const trail = { canvas: $('#trail'), ctx: null, raf: 0, until: 0, sources: [], heat: new Map() };
function trailFor(s) {
  cancelAnimationFrame(trail.raf);
  trail.sources = [];
  const c = trail.canvas;
  if (!trail.ctx) trail.ctx = c.getContext('2d');
  trail.ctx.clearRect(0, 0, c.width, c.height);
  trail.heat.clear();
  if (!s || !s.def.trail || reduced() || deck.flow || CURSORS !== 'full' || STAGE !== 'canvas') return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  trail.dpr = dpr;
  trail.sources = $$('.actor', s.fi).map((el) => ({ el, color: getComputedStyle(el).getPropertyValue('--c').trim() || getComputedStyle(el).color }));
  trail.until = performance.now() + (s.def.trail.ms || 5200);
  const step = (now) => {
    drawTrail(now);
    if (now < trail.until + 1600 && deck.cur === s && !deck.overview) trail.raf = requestAnimationFrame(step);
    else trail.ctx.clearRect(0, 0, c.width, c.height);
  };
  trail.raf = requestAnimationFrame(step);
}
function drawTrail(now) {
  const { ctx, dpr } = trail;
  const c = trail.canvas;
  ctx.clearRect(0, 0, c.width, c.height);
  const sp = dotsState.sp, ox = dotsState.ox, oy = dotsState.oy;
  if (dotsState.alpha < 0.5 || document.body.classList.contains('no-grid')) return;
  const live = now < trail.until;
  const R = sp * 3.2;
  if (live) {
    for (const src of trail.sources) {
      const r = src.el.getBoundingClientRect();
      if (!r.width || src.el.classList.contains('gone')) continue;
      const px = r.left + 4, py = r.top + 4;
      const i0 = Math.floor((px - R - ox) / sp), i1 = Math.ceil((px + R - ox) / sp);
      const j0 = Math.floor((py - R - oy) / sp), j1 = Math.ceil((py + R - oy) / sp);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
        const x = ox + i * sp, y = oy + j * sp;
        const d = Math.hypot(x - px, y - py);
        if (d > R) continue;
        const key = i + ',' + j;
        const v = 1 - d / R;
        const h = trail.heat.get(key);
        if (!h || h.v < v || h.color !== src.color) trail.heat.set(key, { i, j, v: Math.max(v, h ? h.v * 0.5 : 0), color: src.color, t: now });
      }
    }
  }
  for (const [key, h] of trail.heat) {
    const age = (now - h.t) / 1400;
    const v = h.v * (1 - age);
    if (v <= 0.02) { trail.heat.delete(key); continue; }
    const x = ox + h.i * sp, y = oy + h.j * sp;
    ctx.globalAlpha = Math.min(1, v * 1.2);
    ctx.fillStyle = h.color;
    ctx.beginPath();
    ctx.arc(x * dpr, y * dpr, (1.4 + v * 2.2) * dpr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
