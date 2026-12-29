/* =====================================================================
   Actors: multiplayer cursors, selection boxes, comment pins, packets.
   Positions are in the coordinates of the "stage" element they live in
   (a frame's .fi is a 1920x1080 stage in camera mode).
   ===================================================================== */
const PEOPLE = ['design', 'dev', 'pm', 'agent'];
const personName = (who) => (CONFIG.CURSOR_NAMES || [])[PEOPLE.indexOf(who)] || who;
const personFirst = (who) => personName(who).split('·')[0].trim();
const personInitial = (who) => personFirst(who).charAt(0).toUpperCase();
const CURSOR_PATH = 'M234.35,129,152,152,129,234.35a8,8,0,0,1-15.21.27l-65.28-176A8,8,0,0,1,58.63,48.46l176,65.28a8,8,0,0,1-.28,15.21Z';

function currentXY(el) {
  const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
  return [m.m41, m.m42];
}

class Actor {
  constructor(stage, who, opt = {}) {
    this.stage = stage;
    this.who = who;
    this.el = document.createElement('div');
    this.el.className = 'actor' + (opt.side === 'left' ? ' tag-left' : '') + (opt.cls ? ' ' + opt.cls : '');
    this.el.dataset.who = who;
    this.el.setAttribute('aria-hidden', 'true');
    const label = opt.html ?? esc(opt.label ?? personName(who));
    this.el.innerHTML =
      `<svg class="actor-ptr" viewBox="0 0 256 256"><path d="${CURSOR_PATH}" fill="currentColor"/></svg>` +
      `<span class="actor-tag">${who === 'agent' ? icon('robot') : ''}${label}</span>`;
    stage.appendChild(this.el);
    this.x = opt.x ?? 0; this.y = opt.y ?? 0;
    this.cur = null;
    this.apply();
    if (opt.hidden) this.el.classList.add('gone');
  }
  apply() { this.el.style.transform = `translate(${this.x}px, ${this.y}px)`; }
  stop() {
    if (this.cur) {
      if (this.cur.playState === 'running') { const [x, y] = currentXY(this.el); this.x = x; this.y = y; }
      this.cur.cancel(); this.cur = null; this.apply();
    }
  }
  set(x, y) { this.stop(); this.x = x; this.y = y; this.apply(); return this; }
  show() { this.el.classList.remove('gone'); return this; }
  hide() { this.el.classList.add('gone'); return this; }
  /* Glide to (x, y). Moving on screen = ease-in-out family; retargets from
     the current visual position if called mid-move. */
  to(x, y, o = {}) {
    let fx = this.x, fy = this.y;
    if (this.cur && this.cur.playState === 'running') { [fx, fy] = currentXY(this.el); }
    if (this.cur) { this.cur.cancel(); this.cur = null; }
    this.x = x; this.y = y;
    if (reduced() || (o.token && o.token.dead)) { this.apply(); return Promise.resolve(); }
    const dist = Math.hypot(x - fx, y - fy);
    const dur = o.dur ?? clamp(dist * 0.55 + 260, 320, 900);
    this.el.style.transform = `translate(${fx}px, ${fy}px)`;
    const a = this.el.animate(
      [{ transform: `translate(${fx}px, ${fy}px)` }, { transform: `translate(${x}px, ${y}px)` }],
      { duration: dur, delay: o.delay || 0, easing: CSS_EASE[o.ease || 'move'] || o.ease, fill: 'forwards' });
    this.cur = a;
    if (o.token) o.token.track(a);
    return a.finished.then(() => { if (this.cur === a) { this.apply(); a.cancel(); this.cur = null; } }, () => {});
  }
  press(token) {
    const p = this.el.firstElementChild;
    const a = anim(p, [{ scale: 1 }, { scale: 0.9 }, { scale: 1 }], { duration: 200, easing: CSS_EASE.out, fill: 'none' }, token);
    return a ? a.finished.catch(() => {}) : Promise.resolve();
  }
  chat(text, ms = 2200, token) {
    let b = this.el.querySelector('.actor-chat');
    if (!b) { b = document.createElement('span'); b.className = 'actor-chat gone'; this.el.appendChild(b); }
    b.textContent = text;
    requestAnimationFrame(() => b.classList.remove('gone'));
    if (ms && token) token.later(ms, () => b.classList.add('gone'));
    return b;
  }
  unchat() { const b = this.el.querySelector('.actor-chat'); if (b) b.classList.add('gone'); }
  /* Idle drift: small wanders, then stop (ambient motion ends after ~4s).
     Only in the full choreography; 'point' cursors arrive and stay still. */
  async drift(token, ms = 3800, r = 14) {
    if (reduced() || CURSORS !== 'full') return;
    const bx = this.x, by = this.y, end = performance.now() + ms;
    while (!token.dead && performance.now() < end) {
      await this.to(bx + (Math.random() * 2 - 1) * r, by + (Math.random() * 2 - 1) * r, { dur: 900 + Math.random() * 500, ease: 'move', token });
      if (!(await token.wait(120 + Math.random() * 300))) return;
    }
    if (!token.dead) await this.to(bx, by, { dur: 700, token });
  }
  remove() { this.stop(); this.el.remove(); }
}

/* Selection box (static, final state). */
function selboxHTML({ x, y, w, h, who, size }) {
  const whoAttr = who ? ` data-who="${who}"` : '';
  return `<div class="selbox"${whoAttr} style="left:${x}px;top:${y}px;width:${w}px;height:${h}px" aria-hidden="true">` +
    `<i class="e t"></i><i class="e b"></i><i class="e l"></i><i class="e r"></i>` +
    `<i class="h tl"></i><i class="h tr"></i><i class="h bl"></i><i class="h br"></i>` +
    (size ? `<span class="size">${esc(size)}</span>` : '') + `</div>`;
}
/* Draw a selection box by dragging an actor from its top-left corner to its
   bottom-right corner; edges and handles share the cursor's timing so the
   box grows exactly under the pointer. */
async function dragSelect(box, actor, token, o = {}) {
  const x = parseFloat(box.style.left), y = parseFloat(box.style.top);
  const w = box.offsetWidth, h = box.offsetHeight;
  // 'point': no box is drawn; the cursor simply glides to the corner of what it points at.
  if (CURSORS !== 'full') {
    if (reduced()) { actor.set(x + w, y + h); return; }
    await actor.to(x + w, y + h, { token, dur: o.approach ? Math.min(o.approach, 700) : 560, ease: 'move' });
    return;
  }
  const size = box.querySelector('.size');
  const parts = {
    t: box.querySelector('.e.t'), b: box.querySelector('.e.b'), l: box.querySelector('.e.l'), r: box.querySelector('.e.r'),
    tr: box.querySelector('.h.tr'), bl: box.querySelector('.h.bl'), br: box.querySelector('.h.br'),
  };
  if (size) size.classList.add('gone');
  if (reduced()) { box.style.opacity = 1; actor.set(x + w, y + h); if (size) size.classList.remove('gone'); return; }
  box.style.opacity = 0;
  await actor.to(x, y, { token, dur: o.approach });
  if (token.dead) { box.style.opacity = 1; if (size) size.classList.remove('gone'); return; }
  box.style.opacity = 1;
  const dur = o.dur || 900, easing = CSS_EASE.move;
  const opt = { duration: dur, easing, fill: 'both' };
  const A = (el, fr) => token.track(el.animate(fr, opt));
  A(parts.t, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }]);
  A(parts.l, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }]);
  A(parts.b, [{ transform: `translateY(${-h}px) scaleX(0)` }, { transform: 'translateY(0) scaleX(1)' }]);
  A(parts.r, [{ transform: `translateX(${-w}px) scaleY(0)` }, { transform: 'translateX(0) scaleY(1)' }]);
  A(parts.tr, [{ transform: `translateX(${-w}px)` }, { transform: 'none' }]);
  A(parts.bl, [{ transform: `translateY(${-h}px)` }, { transform: 'none' }]);
  A(parts.br, [{ transform: `translate(${-w}px, ${-h}px)` }, { transform: 'none' }]);
  await actor.to(x + w, y + h, { dur, ease: 'move', token });
  if (size) size.classList.remove('gone');
}
function resetSelbox(box) {
  box.getAnimations({ subtree: true }).forEach((a) => a.cancel());
  box.style.opacity = '';
  const size = box.querySelector('.size');
  if (size) size.classList.remove('gone');
}

/* Comment pin + thread (static). */
function pinHTML({ x, y, who, text, name, iconName, cls = '', attrs = '' }) {
  const av = iconName ? icon(iconName) : esc(personInitial(who));
  return `<div class="pin ${cls}" data-who="${who || ''}" style="left:${x}px;top:${y}px" ${attrs}>` +
    `<span class="pin-av" aria-hidden="true">${av}</span>` +
    (text != null ? `<div class="pin-body">${name !== false ? `<div class="pin-name">${esc(name || personFirst(who))}</div>` : ''}<div class="pin-text">${fmt(text)}</div></div>` : '') +
    `</div>`;
}
function popIn(el, token, o = {}) {
  el.style.visibility = '';
  return anim(el, [{ opacity: 0, scale: o.from ?? 0.92 }, { opacity: 1, scale: 1 }],
    { duration: o.dur || 320, easing: CSS_EASE.out, delay: o.delay || 0 }, token);
}

/* A packet traveling from (x1,y1) to (x2,y2) inside a stage. Constant
   motion = linear. Resolves when it arrives (immediately when reduced). */
function sendPacket(stage, from, to, o = {}) {
  if (reduced() || o.dur === 0) return Promise.resolve();
  const p = document.createElement('span');
  p.className = 'packet ' + (o.cls || '');
  p.setAttribute('aria-hidden', 'true');
  if (o.who) p.dataset.who = o.who;
  p.innerHTML = o.html || (o.label ? esc(o.label) : '');
  stage.appendChild(p);
  const a = p.animate(
    [{ transform: `translate(${from[0]}px, ${from[1]}px) translate(-50%, -50%)`, opacity: 0 },
     { opacity: 1, offset: 0.08 },
     { opacity: 1, offset: 0.92 },
     { transform: `translate(${to[0]}px, ${to[1]}px) translate(-50%, -50%)`, opacity: 0 }],
    { duration: o.dur || 700, easing: o.easing || 'linear', fill: 'forwards' });
  if (o.token) o.token.track(a);
  return a.finished.then(() => p.remove(), () => p.remove());
}
