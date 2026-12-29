/* =====================================================================
   Layouts: content-driven slide types. A slide in DECK.slides names its
   layout and supplies text; the layout renders it and plays the shared
   choreography:
   - build-up steps (reveal: true) with one idea per keypress,
   - a named cursor that selects what was just revealed (cast),
   - an optional comment pin (comment).
   Every layout also has a phone (flow) arrangement and a print state.
   ===================================================================== */
const LAYOUTS = {};
const CAST = ['design', 'dev', 'pm'];
const at = (i, extra = '') => `style="--i:${i};${extra}"`;

/* ---------- shared pieces ---------- */
function headHTML(c) {
  return `<header class="L-head">
    <h2 class="ft L-title" data-enter>${fmt(c.title || '')}</h2>
    ${c.lead ? `<p class="lead L-lead" data-enter ${at(1)}>${fmt(c.lead)}</p>` : ''}
  </header>`;
}
const reveals = (c) => c.reveal !== false;
/* Item k (0-based): a build step when revealing, otherwise a staggered entrance. */
const itemAttr = (c, k, fx) => (reveals(c) ? `data-step="${k + 1}"${fx ? ` data-fx="${fx}"` : ''}` : `data-enter ${at(k + 2)}`);
function footHTML(c, n) {
  if (!c.takeaway) return '';
  return `<p class="L-foot" ${reveals(c) ? `data-step="${n + 1}"` : `data-enter ${at(n + 3)}`}>${fmt(c.takeaway)}</p>`;
}
const listSteps = (n) => (c) => (reveals(c) ? n(c) + (c.takeaway ? 1 : 0) : 0);
const whoAttr = (who) => (who ? ` data-who="${esc(who)}"` : '');

function phHTML(a, cls = '') {
  const src = a.src ? ` data-src="${esc(a.src)}"` : '';
  const label = a.placeholder || a.src || '';
  return `<figure class="ph L-ph ${cls}"${src} data-label="${esc(label)}" data-alt="${esc(a.alt || label)}">${icon(a.icon || 'image')}<span class="ph-label">${esc(label)}</span></figure>`;
}
function asideHTML(a) {
  if (!a) return '';
  const wrap = (inner, cls) => `<div class="L-aside ${cls}" data-enter="right" ${at(3)}>${inner}</div>`;
  switch (a.type) {
    case 'code': return wrap(`${a.file ? `<div class="label L-cap">${esc(a.file)}</div>` : ''}<pre class="code">${highlight(a.code || '', a.lang || 'ts')}</pre>`, 'is-code');
    case 'image': return wrap(phHTML(a), 'is-image');
    case 'quote': return wrap(`<blockquote class="L-q-s">${fmt(a.text)}</blockquote>${a.by ? `<p class="label L-q-by">${esc(a.by)}</p>` : ''}`, 'is-quote');
    case 'stat': return wrap(`<div class="L-stat-n">${esc(a.value)}</div><p class="L-stat-l">${fmt(a.label || '')}</p>${a.source ? `<p class="label">${esc(a.source)}</p>` : ''}`, 'is-stat');
    case 'list': return wrap(`<div class="panel L-panel">${a.title ? `<h3 class="L-panel-h">${a.icon ? icon(a.icon) : ''}${fmt(a.title)}</h3>` : ''}<ul class="L-mini">${(a.items || []).map((x) => `<li>${fmt(x)}</li>`).join('')}</ul></div>`, 'is-list');
    case 'html': return wrap(a.html || '', 'is-html');
    default: return '';
  }
}

/* Position of el inside the frame's 1920x1080 stage (transforms ignored). */
function boxIn(el, root) {
  let x = 0, y = 0, n = el;
  while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

/* Width of the text inside el, in frame px (its box may be wider). */
function textWidth(el) {
  const r = document.createRange();
  r.selectNodeContents(el);
  const k = el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1;
  return r.getBoundingClientRect().width / k;
}

/* ---------- Cast: cursors that select what the presenter reveals ---------- */
/* Focus: the item just revealed gets .is-focus and its list gets .has-focus.
   Packs style it (a marker, an accent rule, dimming the rest); it works with
   or without cursors and is cleared in the final state (overview, print). */
const Focus = {
  set(ctx, L, k) {
    const list = L.targets ? L.targets(ctx) : [];
    const i = ctx.s.steps ? k - 1 : -1;
    list.forEach((el, j) => el.classList.toggle('is-focus', j === i));
    ctx.fi.classList.toggle('has-focus', i >= 0 && !!list[i]);
  },
  clear(ctx) { $$('.is-focus', ctx.fi).forEach((el) => el.classList.remove('is-focus')); ctx.fi.classList.remove('has-focus'); },
};

const Cast = {
  setup(ctx, L) {
    const c = ctx.c;
    ctx.cast = null;
    if (CURSORS === 'off' || c.cast === false || L.cast === false) return;
    const who = c.agent ? ['agent'] : Array.isArray(c.cast) ? c.cast : CAST;
    const box = document.createElement('div');
    box.innerHTML = selboxHTML({ x: 0, y: 0, w: 10, h: 10, size: L.sizeBadge ? ' ' : '' });
    const sel = box.firstElementChild;
    sel.style.opacity = 0;
    ctx.fi.appendChild(sel);
    let pin = null;
    const cm = typeof c.comment === 'string' ? { text: c.comment } : c.comment;
    if (cm && cm.text) {
      const p = document.createElement('div');
      p.innerHTML = pinHTML({ x: 0, y: 0, who: cm.who || 'pm', text: cm.text });
      pin = p.firstElementChild;
      pin.style.visibility = 'hidden';
      ctx.fi.appendChild(pin);
    }
    ctx.cast = { who, sel, actors: {}, pin, cm, active: null };
  },
  actor(ctx, who) {
    const k = ctx.cast;
    if (!k.actors[who]) k.actors[who] = new Actor(ctx.fi, who, { hidden: true, x: 2000, y: 700 });
    return k.actors[who];
  },
  whoFor(ctx, i, L) {
    const items = L.items ? L.items(ctx.c) : [];
    return (items[i] && items[i].who) || ctx.cast.who[i % ctx.cast.who.length];
  },
  place(ctx, el) {
    const b = boxIn(el, ctx.fi), pad = 14;
    const r = { x: b.x - pad, y: b.y - pad, w: b.w + pad * 2, h: b.h + pad * 2 };
    Object.assign(ctx.cast.sel.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
    const size = ctx.cast.sel.querySelector('.size');
    if (size) size.textContent = `${Math.round(b.w)} × ${Math.round(b.h)}`;
    return r;
  },
  /* Instant state for step k (also the print / overview state). */
  sync(ctx, L, k) {
    const K = ctx.cast;
    if (!K) return;
    Object.values(K.actors).forEach((a) => a.hide());
    const el = Cast.target(ctx, L, k);
    if (el) {
      const r = Cast.place(ctx, el);
      resetSelbox(K.sel);
      K.sel.style.opacity = 1;
      const i = Cast.index(ctx, L, k);
      const a = Cast.actor(ctx, Cast.whoFor(ctx, i, L));
      a.el.classList.toggle('tag-left', r.x + r.w > 1560);
      a.set(r.x + r.w, r.y + r.h).show();
    } else {
      K.sel.style.opacity = 0;
    }
    Cast.pinSync(ctx, L, k, true);
  },
  index(ctx, L, k) { return ctx.s.steps ? k - 1 : (ctx.c.focus ?? -1); },
  target(ctx, L, k) {
    const list = L.targets ? L.targets(ctx) : [];
    const i = Cast.index(ctx, L, k);
    return i >= 0 ? list[i] || null : null;
  },
  async select(ctx, L, k) {
    const K = ctx.cast, T = ctx.token;
    const el = Cast.target(ctx, L, k);
    if (!K || !el) { if (K) K.sel.style.opacity = 0; return; }
    const who = Cast.whoFor(ctx, Cast.index(ctx, L, k), L);
    const a = Cast.actor(ctx, who);
    Object.entries(K.actors).forEach(([w, x]) => { if (w !== who) x.hide(); });
    const wasHidden = a.el.classList.contains('gone');
    if (wasHidden) { const r0 = boxIn(el, ctx.fi); a.set(Math.min(1980, r0.x + r0.w + 240), r0.y + r0.h + 160); }
    a.show();
    const r1 = Cast.place(ctx, el);
    a.el.classList.toggle('tag-left', r1.x + r1.w > 1560);
    await dragSelect(K.sel, a, T, { approach: wasHidden ? 820 : 620, dur: 620 });
    if (!T.dead) a.drift(T, 2000, 8);
  },
  pinSync(ctx, L, k, instant) {
    const K = ctx.cast;
    if (!K || !K.pin) return;
    const show = k >= (K.cm.step || 0);
    if (!show) { K.pin.style.visibility = 'hidden'; return; }
    const on = K.cm.on;
    const el = on === undefined || on === 'title' ? $('.L-title, .L-hero, .L-sec-title, .L-q', ctx.fi) : (L.targets ? L.targets(ctx)[on] : null);
    if (el) {
      const b = boxIn(el, ctx.fi);
      let x = b.x + Math.min(textWidth(el), b.w, 1100) + 36, y = b.y - 4;
      if (x > 1920 - 112 - 480) { x = Math.max(112, b.x + b.w - 480); y = b.y + b.h + 24; }
      Object.assign(K.pin.style, { left: x + 'px', top: y + 'px' });
    }
    if (instant || reduced()) { K.pin.style.visibility = ''; return; }
    if (K.pin.style.visibility === 'hidden') popIn(K.pin, ctx.token, { from: 0.9, delay: 300 });
  },
};

/* Wraps a layout's own hooks with the cast choreography. */
function castable(L) {
  return {
    ...L,
    setup(ctx) { L.setup && L.setup.call(this, ctx); Cast.setup(ctx, L); },
    prepare(ctx) {
      L.prepare && L.prepare.call(this, ctx);
      const K = ctx.cast;
      if (!K) return;
      K.sel.style.opacity = 0;
      if (K.pin) K.pin.style.visibility = 'hidden';
      Object.values(K.actors).forEach((a) => a.hide());
    },
    enter(ctx) {
      L.enter && L.enter.call(this, ctx);
      Focus.set(ctx, L, ctx.step);
      if (!ctx.cast) return;
      if (reduced()) { Cast.sync(ctx, L, ctx.step); return; }
      if (!ctx.s.steps) ctx.token.later(520, () => Cast.select(ctx, L, 0));
      Cast.pinSync(ctx, L, 0, false);
    },
    enterBack(ctx) { L.enterBack && L.enterBack.call(this, ctx); Focus.set(ctx, L, ctx.step); Cast.sync(ctx, L, ctx.step); },
    step(ctx, k, prev, instant) {
      L.step && L.step.call(this, ctx, k, prev, instant);
      Focus.set(ctx, L, k);
      if (!ctx.cast) return;
      if (instant || reduced() || k < prev) { Cast.sync(ctx, L, k); return; }
      Cast.select(ctx, L, k);
      Cast.pinSync(ctx, L, k, false);
    },
    final(ctx) { L.final && L.final.call(this, ctx); Focus.clear(ctx); Cast.sync(ctx, L, ctx.s.steps); },
  };
}
const defLayout = (name, L) => { LAYOUTS[name] = L.cast === false || L.own ? L : castable(L); };

/* ---------- title ---------- */
const fitSize = (text, budget, k, min, max) => Math.round(clamp(budget / (k * Math.max(1, String(text || '').length)), min, max));
defLayout('title', {
  own: true, canvas: true, trail: { ms: 5600 },
  render: (c) => {
    const m = C.ui.meta;
    const rows = [[m.module, cfgText(CONFIG.MODULE)], [m.presenter, cfgText(CONFIG.PRESENTER)], [m.school, cfgText(CONFIG.SCHOOL)], [m.date, CONFIG.DATE]].filter((r) => r[1]);
    return `
    ${c.logo !== false ? `<img class="L-logo" src="${esc(c.logo || 'assets/logo.svg')}" alt="" data-optional>` : ''}
    <div class="L-hero-wrap">
      <h1 class="L-hero"><span class="L-hero-1" data-enter="fade" style="font-size:${fitSize(c.title, 1560, 0.37, 140, 300)}px">${esc(c.title || '')}</span>${c.title2 ? `<span class="L-hero-2" data-enter ${at(2, `font-size:${fitSize(c.title2, 1600, 0.46, 64, 116)}px`)}>${esc(c.title2)}</span>` : ''}</h1>
      ${c.subtitle ? `<p class="L-hero-sub" data-enter ${at(4)}>${fmt(c.subtitle)}</p>` : ''}
    </div>
    ${rows.length ? `<dl class="L-meta" data-enter ${at(6, `--cols:${rows.length}`)}>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
    ${selboxHTML({ x: 0, y: 0, w: 10, h: 10, size: ' ' })}
    ${c.comment !== false ? pinHTML({ x: 0, y: 0, who: 'pm', text: c.comment || C.ui.letsStart || "Let's start" }) : ''}`;
  },
  setup(ctx) {
    ctx.title = $('.L-hero', ctx.fi);
    ctx.sub = $('.L-hero-sub', ctx.fi) || ctx.title;
    ctx.box = $('.selbox', ctx.fi);
    ctx.pin = $('.pin', ctx.fi);
    ctx.a = { design: new Actor(ctx.fi, 'design'), pm: new Actor(ctx.fi, 'pm'), dev: new Actor(ctx.fi, 'dev') };
  },
  measure(ctx) {
    const t = boxIn(ctx.title, ctx.fi), pad = 18;
    const x = t.x - pad, y = t.y - pad + 6, w = t.w + pad * 2, h = t.h + pad * 2 - 6;
    Object.assign(ctx.box.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    ctx.box.querySelector('.size').textContent = `${Math.round(w)} × ${Math.round(h)}`;
    const s = boxIn(ctx.sub, ctx.fi);
    ctx.pinXY = [Math.min(s.x + Math.min(textWidth(ctx.sub), s.w) + 56, 1920 - 112 - 420), s.y - 6];
    if (ctx.pin) Object.assign(ctx.pin.style, { left: ctx.pinXY[0] + 'px', top: ctx.pinXY[1] + 'px' });
    ctx.boxXY = [x, y, w, h];
  },
  final(ctx) {
    this.measure(ctx);
    resetSelbox(ctx.box);
    if (ctx.pin) ctx.pin.style.visibility = '';
    const [x, y, w, h] = ctx.boxXY;
    ctx.a.design.set(x + w, y + h).show();
    ctx.a.pm.set(ctx.pinXY[0] + 34, ctx.pinXY[1] + 58)[ctx.pin ? 'show' : 'hide']();
    ctx.a.dev.set(1580, 770).show();
  },
  prepare(ctx) {
    this.measure(ctx);
    ctx.box.style.opacity = 0;
    if (ctx.pin) ctx.pin.style.visibility = 'hidden';
    ctx.a.design.set(2060, 210); ctx.a.pm.set(-140, 820); ctx.a.dev.set(1180, 1190);
  },
  enter(ctx) {
    const T = ctx.token, a = ctx.a;
    if (reduced() || CURSORS === 'off') { this.final(ctx); return; }
    this.measure(ctx);
    (async () => {
      if (!(await T.wait(260))) return;
      await dragSelect(ctx.box, a.design, T, { approach: 1050, dur: 950 });
      if (!T.dead) a.design.drift(T, 2600, 10);
    })();
    if (ctx.pin) (async () => {
      if (!(await T.wait(520))) return;
      await a.pm.to(ctx.pinXY[0] + 34, ctx.pinXY[1] + 58, { token: T, dur: 1150 });
      if (T.dead) return;
      await a.pm.press(T);
      popIn(ctx.pin, T, { from: 0.9 });
      a.pm.drift(T, 2400, 10);
    })();
    (async () => {
      if (!(await T.wait(760))) return;
      await a.dev.to(1580, 770, { token: T, dur: 1100 });
      if (!T.dead) a.dev.drift(T, 3000, 14);
    })();
  },
});

/* ---------- section divider: cursors carry the section's key ideas ---------- */
const SEC_SPOTS = [
  { from: [-260, 520], to: [884, 590], side: 'left' },
  { from: [1500, -180], to: [1416, 446] },
  { from: [1900, 1260], to: [1150, 776] },
];
defLayout('section', {
  own: true, canvas: true, flyRho: 1.75, flyDur: 800,
  render: (c) => `
    <h2 class="L-sec-title" data-enter style="font-size:${fitSize(c.title, 1700, 0.42, 110, 220)}px">${esc(c.title || '')}</h2>
    ${c.line ? `<p class="L-sec-line" data-enter ${at(2)}>${fmt(c.line)}</p>` : ''}
    ${(c.concepts || []).length ? `<p class="L-sec-model label" data-enter ${at(3)}>${esc(c.model ? c.model + ': ' : '')}${(c.concepts || []).map((x) => esc(x.title)).join(', ')}</p>` : ''}
    ${c.art !== false ? `<div class="L-sec-art" data-enter="scale" ${at(1)} aria-hidden="true">${c.art ? `<span class="L-sec-art-l">${esc(c.art)}</span>` : ''}<i></i><i></i><i></i></div>` : ''}
    <span class="L-sec-num" data-enter="fade" aria-hidden="true">${String(c._sec || '').padStart(2, '0')}</span>
    ${(c.concepts || []).length ? `<ol class="L-sec-concepts">${c.concepts.slice(0, 4).map((x, i) => `<li data-enter ${at(i + 4)}><b>${fmt(x.title)}</b>${x.text ? `<span>${fmt(x.text)}</span>` : ''}</li>`).join('')}</ol>` : ''}
    <ul class="sr-only">${(c.concepts || []).map((x) => `<li>${esc(x.title)}: ${esc(x.text || '')}</li>`).join('')}</ul>`,
  setup(ctx) {
    if (CURSORS === 'off') { ctx.a = []; return; }
    ctx.a = (ctx.c.concepts || []).slice(0, 3).map((x, i) => new Actor(ctx.fi, 'concept', {
      side: SEC_SPOTS[i].side, cls: 'concept',
      html: `<span class="cc"><b>${esc(x.title)}</b>${x.text ? `<small>${esc(x.text)}</small>` : ''}</span>`,
    }));
  },
  final(ctx) { ctx.a.forEach((a, i) => a.set(...SEC_SPOTS[i].to).show()); },
  prepare(ctx) { ctx.a.forEach((a, i) => a.set(...SEC_SPOTS[i].from)); },
  enter(ctx) {
    if (reduced()) { this.final(ctx); return; }
    const T = ctx.token;
    ctx.a.forEach((a, i) => {
      a.to(...SEC_SPOTS[i].to, { token: T, dur: 1000, delay: 250 + i * 180 }).then(() => { if (!T.dead) a.drift(T, 2400, 8); });
    });
  },
});

/* ---------- agenda: the sections as a layers panel ---------- */
defLayout('agenda', {
  own: true,
  render: (c) => `
    <div class="L-ag-left">
      <h2 class="ft L-ag-title" data-enter>${esc(c.title || C.ui.agenda)}</h2>
      <p class="L-ag-hint" data-enter ${at(2)}>${esc(c.hint || C.ui.agendaHint)}</p>
    </div>
    <nav class="L-ag-panel" aria-label="${esc(c.title || C.ui.agenda)}" data-enter="right" ${at(1)}>
      <div class="L-ag-head">${icon('stack')}<span>${esc(C.ui.layers)}</span></div>
      <ol class="L-ag-list">
        ${C.sections.slice(1, APPX).map((name, k) => {
          const i = k + 1, core = i === c.focus;
          return `<li data-enter ${at(i + 2)}><button type="button" class="L-ag-row${core ? ' is-core' : ''}" data-sec="${i}">${icon('hash')}<span class="n tnum">${i}</span><span class="nm">${esc(name)}</span>${core && c.focusTag ? `<span class="tag sel">${esc(c.focusTag)}</span>` : ''}</button></li>`;
        }).join('')}
      </ol>
    </nav>`,
  setup(ctx) {
    ctx.core = $('.L-ag-row.is-core', ctx.fi);
    ctx.fi.addEventListener('click', (e) => { const b = e.target.closest('.L-ag-row'); if (b) goSection(Number(b.dataset.sec)); });
    ctx.a = new Actor(ctx.fi, 'pm', { hidden: !ctx.core });
  },
  corePos(ctx) {
    const b = boxIn(ctx.core, ctx.fi);
    return [b.x + Math.min(560, b.w - 300), b.y + b.h * 0.6];
  },
  final(ctx) { if (!ctx.core) return; ctx.core.classList.add('is-selected'); const [x, y] = this.corePos(ctx); ctx.a.set(x, y).show(); },
  prepare(ctx) {
    if (!ctx.core) return;
    ctx.core.classList.remove('is-selected');
    const [x, y] = this.corePos(ctx);
    ctx.a.set(x + 380, y + 420);
  },
  enter(ctx) {
    if (!ctx.core) return;
    if (reduced()) { this.final(ctx); return; }
    const T = ctx.token;
    if (CURSORS === 'off') { T.later(560, () => ctx.core.classList.add('is-selected')); return; }
    const [x, y] = this.corePos(ctx);
    (async () => {
      if (!(await T.wait(700))) return;
      await ctx.a.to(x, y, { token: T, dur: 900 });
      if (T.dead) return;
      await ctx.a.press(T);
      ctx.core.classList.add('is-selected');
      ctx.a.drift(T, 2200, 8);
    })();
  },
});

/* ---------- bullets: up to 5 points, optional aside ---------- */
defLayout('bullets', {
  steps: listSteps((c) => (c.points || []).length),
  items: (c) => (c.points || []).map((p) => (typeof p === 'object' ? p : { text: p })),
  render: (c) => {
    const pts = (c.points || []).map((p) => (typeof p === 'object' ? p : { text: p }));
    return `<div class="L L-bullets${c.aside ? ' has-aside' : ''}">
      ${headHTML(c)}
      <div class="L-body">
        <ul class="L-points">${pts.map((p, i) => `<li ${itemAttr(c, i)}>${fmt(p.text)}</li>`).join('')}</ul>
        ${asideHTML(c.aside)}
      </div>
      ${footHTML(c, pts.length)}
    </div>`;
  },
  targets: (ctx) => $$('.L-points > li', ctx.fi).concat($$('.L-foot', ctx.fi)),
});

/* ---------- cards: 2 to 6 ideas side by side ---------- */
defLayout('cards', {
  steps: listSteps((c) => (c.cards || []).length),
  items: (c) => c.cards || [],
  render: (c) => {
    const n = (c.cards || []).length;
    const cols = n === 4 ? 2 : Math.min(3, Math.max(1, n));
    return `<div class="L L-cards">
      ${headHTML(c)}
      <div class="L-body"><div class="L-grid" style="--cols:${cols}">
        ${(c.cards || []).map((k, i) => `<article class="panel L-card"${whoAttr(k.who)} ${itemAttr(c, i)}>
          ${k.icon ? `<span class="L-card-ic">${icon(k.icon)}</span>` : ''}
          <h3 class="L-card-h">${fmt(k.title || '')}</h3>
          ${k.text ? `<p class="L-card-t">${fmt(k.text)}</p>` : ''}
          ${k.tag ? `<span class="tag ghost L-card-tag">${esc(k.tag)}</span>` : ''}
        </article>`).join('')}
      </div></div>
      ${footHTML(c, n)}
    </div>`;
  },
  targets: (ctx) => $$('.L-card', ctx.fi).concat($$('.L-foot', ctx.fi)),
});

/* ---------- split: two sides (before/after, pros/cons, A vs B) ---------- */
defLayout('split', {
  steps: listSteps(() => 2),
  items: (c) => [c.left || {}, c.right || {}],
  render: (c) => {
    const side = (s, i) => `<section class="panel L-side"${whoAttr(s.who)} data-tone="${esc(s.tone || '')}" ${itemAttr(c, i, i ? 'right' : 'left')}>
      <h3 class="L-side-h">${s.icon ? icon(s.icon) : ''}<span>${fmt(s.title || '')}</span></h3>
      ${s.text ? `<p class="L-side-t">${fmt(s.text)}</p>` : ''}
      ${(s.points || []).length ? `<ul class="L-mini">${s.points.map((p) => `<li>${fmt(p)}</li>`).join('')}</ul>` : ''}
    </section>`;
    return `<div class="L L-split">
      ${headHTML(c)}
      <div class="L-body"><div class="L-split-row">
        ${side(c.left || {}, 0)}
        <span class="L-vs" aria-hidden="true">${c.vs ? esc(c.vs) : icon('arrow-right')}</span>
        ${side(c.right || {}, 1)}
      </div></div>
      ${footHTML(c, 2)}
    </div>`;
  },
  targets: (ctx) => $$('.L-side', ctx.fi).concat($$('.L-foot', ctx.fi)),
});

/* ---------- stats: 2 to 4 big numbers that count up ---------- */
const numText = (s, v) => `${s.prefix || ''}${typeof s.value === 'number' ? v.toLocaleString(LANG, { minimumFractionDigits: s.decimals || 0, maximumFractionDigits: s.decimals || 0 }) : esc(s.value)}${s.suffix || ''}`;
defLayout('stats', {
  items: (c) => c.stats || [],
  render: (c) => {
    const n = (c.stats || []).length;
    return `<div class="L L-stats">
      ${headHTML(c)}
      <div class="L-body"><div class="L-stat-grid" style="--cols:${n === 4 ? 2 : Math.max(1, n)}">
        ${(c.stats || []).map((s, i) => `<div class="L-statc" data-enter ${at(i + 2)}>
          <div class="L-stat-n tnum" data-i="${i}">${numText(s, s.value)}</div>
          <p class="L-stat-l">${fmt(s.label || '')}</p>
          ${s.source ? `<p class="label L-stat-s">${esc(s.source)}</p>` : ''}
        </div>`).join('')}
      </div></div>
      ${c.takeaway ? `<p class="L-foot" data-enter ${at(n + 3)}>${fmt(c.takeaway)}</p>` : ''}
    </div>`;
  },
  targets: (ctx) => $$('.L-statc', ctx.fi),
  enter(ctx) {
    if (reduced()) return;
    const T = ctx.token, stats = ctx.c.stats || [], t0 = performance.now(), dur = 1300;
    const els = $$('.L-stat-n', ctx.fi);
    const tick = () => {
      if (T.dead) { els.forEach((el, i) => { el.textContent = numText(stats[i], stats[i].value); }); return; }
      const p = EASE.out(Math.min(1, (performance.now() - t0 - 200) / dur));
      els.forEach((el, i) => { const s = stats[i]; if (typeof s.value === 'number') el.textContent = numText(s, s.value * Math.max(0, p)); });
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  },
});

/* ---------- timeline: one event per keypress ---------- */
defLayout('timeline', {
  cast: false,
  steps: (c) => Math.max(0, (c.events || []).length - 1),
  render: (c) => {
    const ev = c.events || [], n = ev.length;
    return `<div class="L L-timeline">
      ${headHTML(c)}
      <div class="L-body L-tl" data-enter="fade" ${at(2)}>
        <div class="L-tl-card panel"><div class="L-tl-when mono"></div><h3 class="L-tl-h"></h3><p class="L-tl-t"></p></div>
        <i class="L-tl-stem" aria-hidden="true"></i>
        <div class="L-tl-axis" aria-hidden="true"><i class="L-tl-fill"></i>
          ${ev.map((e, i) => `<span class="L-tl-dot" style="--x:${n > 1 ? (i / (n - 1)) * 100 : 50}%"><i></i><b>${esc(e.when || '')}</b></span>`).join('')}
        </div>
        <ol class="L-tl-list">${ev.map((e) => `<li><span class="mono">${esc(e.when || '')}</span><b>${fmt(e.title || '')}</b>${e.text ? `<span>${fmt(e.text)}</span>` : ''}</li>`).join('')}</ol>
      </div>
    </div>`;
  },
  setup(ctx) {
    ctx.card = $('.L-tl-card', ctx.fi);
    ctx.dots = $$('.L-tl-dot', ctx.fi);
    ctx.axis = $('.L-tl-axis', ctx.fi);
    ctx.stem = $('.L-tl-stem', ctx.fi);
  },
  show(ctx, k, animate) {
    const ev = ctx.c.events || [];
    const e = ev[k];
    if (!e) return;
    ctx.dots.forEach((d, i) => { d.classList.toggle('on', i <= k); d.classList.toggle('cur', i === k); });
    const n = ev.length;
    ctx.axis.style.setProperty('--p', n > 1 ? k / (n - 1) : 1);
    const fill = () => {
      $('.L-tl-when', ctx.card).textContent = e.when || '';
      $('.L-tl-h', ctx.card).innerHTML = fmt(e.title || '');
      $('.L-tl-t', ctx.card).innerHTML = fmt(e.text || '');
      const W = ctx.axis.offsetWidth, x = (n > 1 ? k / (n - 1) : 0.5) * W;
      const cw = ctx.card.offsetWidth;
      ctx.card.style.translate = `${clamp(x - 120, 0, Math.max(0, W - cw))}px 0`;
      ctx.stem.style.translate = `${x}px 0`;
    };
    if (!animate || reduced()) { fill(); return; }
    const a = anim(ctx.card, [{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(3px)' }], { duration: 120, fill: 'none' }, ctx.token);
    ctx.token.later(120, () => {
      fill();
      anim(ctx.card, [{ opacity: 0, filter: 'blur(3px)' }, { opacity: 1, filter: 'blur(0px)' }], { duration: 260, fill: 'none' }, ctx.token);
    });
    return a;
  },
  final(ctx) { this.show(ctx, ctx.s.steps, false); },
  prepare(ctx) { this.show(ctx, 0, false); },
  enterBack(ctx) { this.show(ctx, ctx.step, false); },
  step(ctx, k, prev, instant) { this.show(ctx, k, !instant); },
});

/* ---------- compare: a table that fills in row by row ---------- */
defLayout('compare', {
  steps: listSteps((c) => (c.rows || []).length),
  render: (c) => {
    const cols = Math.max((c.head || []).length, ...(c.rows || []).map((r) => r.length), 1);
    const hl = c.highlight;
    const cell = (v, j, tag) => `<${tag} role="${tag === 'div' ? 'cell' : 'columnheader'}" class="${j === 0 ? 'k' : ''}${j === hl ? ' hl' : ''}">${fmt(v ?? '')}</${tag}>`;
    return `<div class="L L-compare">
      ${headHTML(c)}
      <div class="L-body"><div class="L-table" role="table" aria-label="${esc(String(c.title || '').replace(/[*`]/g, ''))}" style="--cols:${cols}">
        ${(c.head || []).length ? `<div class="L-tr L-th" role="row" data-enter ${at(2)}>${c.head.map((h, j) => cell(h, j, 'span')).join('')}</div>` : ''}
        ${(c.rows || []).map((r, i) => `<div class="L-tr" role="row" ${itemAttr(c, i, 'left')}>${r.map((v, j) => cell(v, j, 'div')).join('')}</div>`).join('')}
      </div></div>
      ${footHTML(c, (c.rows || []).length)}
    </div>`;
  },
  targets: (ctx) => $$('.L-tr:not(.L-th)', ctx.fi).concat($$('.L-foot', ctx.fi)),
});

/* ---------- process: a pipeline; a packet travels to each new step ---------- */
defLayout('process', {
  steps: listSteps((c) => (c.nodes || []).length),
  items: (c) => c.nodes || [],
  render: (c) => `<div class="L L-process">
      ${headHTML(c)}
      <div class="L-body"><div class="L-proc">
        ${(c.nodes || []).map((k, i) => `${i ? `<span class="L-arrow" aria-hidden="true" ${itemAttr(c, i, 'fade')}>${icon('arrow-right')}</span>` : ''}<div class="panel L-node"${whoAttr(k.who)} ${itemAttr(c, i, 'scale')}>
          ${k.icon ? `<span class="L-card-ic">${icon(k.icon)}</span>` : ''}
          <h3 class="L-node-h">${fmt(k.title || '')}</h3>
          ${k.text ? `<p class="L-node-t">${fmt(k.text)}</p>` : ''}
        </div>`).join('')}
      </div>
      ${c.note ? `<p class="L-note" data-enter ${at(3)}>${c.noteIcon ? icon(c.noteIcon) : ''}${fmt(c.note)}</p>` : ''}</div>
      ${footHTML(c, (c.nodes || []).length)}
    </div>`,
  targets: (ctx) => $$('.L-node', ctx.fi).concat($$('.L-foot', ctx.fi)),
  step(ctx, k, prev, instant) {
    if (instant || reduced() || k !== prev + 1 || k < 2) return;
    const nodes = $$('.L-node', ctx.fi);
    const a = nodes[k - 2], b = nodes[k - 1];
    if (!a || !b) return;
    const stage = $('.L-proc', ctx.fi);
    const p = (el) => { const r = boxIn(el, stage); return [r.x + r.w / 2, r.y + r.h / 2]; };
    sendPacket(stage, p(a), p(b), { token: ctx.token, dur: 520 });
  },
});

/* ---------- matrix: a 2x2 grid that fills cell by cell ---------- */
defLayout('matrix', {
  steps: (c) => (reveals(c) ? 4 : 0),
  render: (c) => {
    const ax = c.axes || {}, cols = ax.cols || ['', ''], rows = ax.rows || ['', ''], subs = ax.rowNotes || [];
    const cells = c.cells || [[], [], [], []];
    const chip = (x) => (typeof x === 'object' ? `<span class="chip" title="${esc(x.tip || '')}">${fmt(x.text)}</span>` : `<span class="chip">${fmt(x)}</span>`);
    return `<div class="L L-matrix">
      ${headHTML(c)}
      <div class="L-body"><div class="L-mx" role="table">
        <span></span>${cols.map((h) => `<span class="L-mx-ch" role="columnheader" data-enter ${at(2)}>${fmt(h)}</span>`).join('')}
        ${[0, 1].map((r) => `<div class="L-mx-rh" role="rowheader" data-enter ${at(3)}><b>${fmt(rows[r])}</b>${subs[r] ? `<span class="label">${esc(subs[r])}</span>` : ''}</div>
          ${[0, 1].map((cc) => { const i = r * 2 + cc; return `<div class="L-mx-cell" role="cell"><span class="L-mx-cl label">${fmt(cols[cc])}</span><div class="L-mx-chips" ${itemAttr(c, i, 'scale')}>${(cells[i] || []).map(chip).join('')}</div></div>`; }).join('')}`).join('')}
      </div></div>
    </div>`;
  },
  targets: (ctx) => $$('.L-mx-cell', ctx.fi),
});

/* ---------- code: highlighted lines with one explanation per step ---------- */
defLayout('code', {
  steps: (c) => (reveals(c) ? (c.highlights || []).length : 0),
  items: (c) => (c.points || []).map(() => ({ who: c.agent ? 'agent' : 'dev' })),
  render: (c) => `<div class="L L-code${(c.points || []).length ? ' has-points' : ''}">
      ${headHTML(c)}
      <div class="L-body">
        <figure class="L-codebox" data-enter="left" ${at(2)}>${c.file ? `<figcaption class="label L-cap">${esc(c.file)}</figcaption>` : ''}<pre class="code">${highlight(c.code || '', c.lang || 'ts')}</pre></figure>
        ${(c.points || []).length ? `<ol class="L-cpoints">${c.points.map((p, i) => `<li data-k="${i + 1}" ${reveals(c) ? '' : `data-enter ${at(i + 3)}`}><span class="L-cn mono">${i + 1}</span><span>${fmt(p)}</span></li>`).join('')}</ol>` : ''}
      </div>
      ${c.takeaway ? `<p class="L-foot" data-enter ${at(8)}>${fmt(c.takeaway)}</p>` : ''}
    </div>`,
  targets: (ctx) => $$('.L-cpoints > li', ctx.fi),
  mark(ctx, k) {
    const hl = (ctx.c.highlights || [])[k - 1] || [];
    $$('.code .ln', ctx.fi).forEach((ln) => ln.classList.toggle('hl', hl.includes(Number(ln.dataset.ln))));
    $$('.L-cpoints > li', ctx.fi).forEach((li) => {
      const n = Number(li.dataset.k);
      li.classList.toggle('on', !reveals(ctx.c) || n === k);
      li.classList.toggle('done', reveals(ctx.c) && n < k);
    });
  },
  final(ctx) { this.mark(ctx, ctx.s.steps); },
  prepare(ctx) { this.mark(ctx, 0); },
  enterBack(ctx) { this.mark(ctx, ctx.step); },
  step(ctx, k) { this.mark(ctx, k); },
});

/* ---------- quote ---------- */
defLayout('quote', {
  render: (c) => `<div class="L L-quote">
      <blockquote class="L-q" data-enter>${fmt(c.quote || '')}</blockquote>
      ${c.by ? `<p class="L-q-by" data-enter ${at(2)}><b>${esc(c.by)}</b>${c.role ? `<span class="ink3">${esc(c.role)}</span>` : ''}</p>` : ''}
      ${c.takeaway ? `<p class="L-foot" data-enter ${at(4)}>${fmt(c.takeaway)}</p>` : ''}
    </div>`,
  targets: () => [],
});

/* ---------- image: a screenshot or figure with its explanation ---------- */
defLayout('image', {
  sizeBadge: true,
  render: (c) => `<div class="L L-image${(c.points || []).length ? ' has-points' : ''}">
      ${headHTML(c)}
      <div class="L-body">
        ${(c.points || []).length ? `<ul class="L-points">${c.points.map((p, i) => `<li data-enter ${at(i + 3)}>${fmt(p)}</li>`).join('')}</ul>` : ''}
        <div class="L-imgwrap" data-enter="scale" ${at(2)}>${phHTML(c)}</div>
      </div>
      ${c.caption ? `<p class="label L-caption" data-enter ${at(6)}>${esc(c.caption)}</p>` : ''}
    </div>`,
  targets: (ctx) => $$('.L-imgwrap', ctx.fi),
});

/* ---------- takeaways: numbered conclusions ---------- */
defLayout('takeaways', {
  steps: listSteps((c) => (c.items || []).length),
  items: (c) => (c.items || []).map((x) => (typeof x === 'object' ? x : { text: x })),
  render: (c) => {
    const items = (c.items || []).map((x) => (typeof x === 'object' ? x : { text: x }));
    return `<div class="L L-takeaways">
      ${headHTML(c)}
      <div class="L-body"><ol class="L-tk">${items.map((x, i) => `<li ${itemAttr(c, i)}><span class="L-tk-n">${i + 1}</span><div>${x.title ? `<h3 class="L-tk-h">${fmt(x.title)}</h3>` : ''}<p class="L-tk-t">${fmt(x.text || '')}</p></div></li>`).join('')}</ol></div>
      ${footHTML(c, items.length)}
    </div>`;
  },
  targets: (ctx) => $$('.L-tk > li', ctx.fi).concat($$('.L-foot', ctx.fi)),
});

/* ---------- questions + sources (last slide) ---------- */
defLayout('questions', {
  own: true,
  render: (c) => `
    <h2 class="L-qq" data-enter>${esc(c.title || C.ui.questions)}</h2>
    <p class="L-qq-who lead" data-enter ${at(1)}>${esc(cfgText(CONFIG.PRESENTER))}<br><span class="ink3">${esc(cfgText(CONFIG.SCHOOL))}</span></p>
    <img class="L-qq-qr" src="${esc(c.qr || 'assets/qr.png')}" alt="QR code" data-optional>
    ${c.comment !== false ? pinHTML({ x: 1000, y: 210, who: 'pm', text: c.comment || C.ui.yourQuestion || 'Your question here' }) : ''}
    ${(c.sources || []).length ? `<section class="L-qq-src" data-enter ${at(3)}>
      <h3 class="label">${esc(c.sourcesTitle || C.ui.sources)}</h3>
      <ol>${c.sources.map((s) => `<li>${fmt(s)}</li>`).join('')}</ol>
    </section>` : ''}`,
  setup(ctx) { ctx.a = [new Actor(ctx.fi, 'design', { x: 1500, y: 160 }), new Actor(ctx.fi, 'dev', { x: 960, y: 420 })]; },
  enter(ctx) { ctx.a.forEach((a) => a.drift(ctx.token, 3000, 10)); },
});

/* ---------- qa: a backup question and its answer (appendix) ---------- */
defLayout('qa', {
  own: true,
  render: (c) => `
    <div class="L-qa">
      <span class="pin-av L-qa-av" data-who="guest" aria-hidden="true">${icon('question')}</span>
      <h2 class="ft L-qa-q" data-enter>${fmt(c.q || c.title || '')}</h2>
      <p class="L-qa-a" data-enter ${at(2)}>${fmt(c.a || '')}</p>
      ${(c.points || []).length ? `<ul class="L-mini L-qa-pts" data-enter ${at(3)}>${c.points.map((p) => `<li>${fmt(p)}</li>`).join('')}</ul>` : ''}
    </div>`,
});

/* ---------- statement: one sentence, set large (a pause between dense slides) ---------- */
defLayout('statement', {
  cast: false,
  render: (c) => `<div class="L L-statement">
      <p class="L-st" data-enter style="font-size:${fitSize(c.text, 9000, 0.52, 64, 132)}px">${fmt(c.text || c.title || '')}</p>
      ${c.by ? `<p class="L-st-by" data-enter ${at(2)}>${fmt(c.by)}</p>` : ''}
    </div>`,
});

/* ---------- cover: a full-bleed image with a title over it ---------- */
defLayout('cover', {
  cast: false,
  render: (c) => `<div class="L-cover">
      <div class="L-cover-img" data-enter="fade">${phHTML({ ...c, src: c.src, placeholder: c.placeholder || c.src || 'cover image' })}</div>
      <div class="L-cover-text">
        <h2 class="L-cover-t" data-enter ${at(1)}>${fmt(c.title || '')}</h2>
        ${c.lead ? `<p class="L-cover-l" data-enter ${at(2)}>${fmt(c.lead)}</p>` : ''}
      </div>
      ${c.credit ? `<p class="L-cover-cr label" data-enter ${at(3)}>${esc(c.credit)}</p>` : ''}
    </div>`,
});

/* ---------- custom: raw HTML for a one-off slide (author's responsibility) ---------- */
defLayout('custom', {
  own: true,
  /* steps: N in content makes the slide a build-up; its HTML uses
     data-step="k" (shown from step k) and data-step-out="k" (hidden from k). */
  steps: (c) => c.steps || 0,
  render: (c) => `<div class="L L-custom">${c.title ? headHTML(c) : ''}<div class="L-body">${c.html || ''}</div></div>`,
});
