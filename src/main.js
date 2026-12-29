/* =====================================================================
   Boot
   ===================================================================== */
function boot() {
  const root = document.documentElement;
  root.dataset.pack = PACK.id;
  root.dataset.cursors = CURSORS;
  root.classList.add('stage-' + STAGE);
  const mode = CONFIG.DEFAULT_THEME || PACK.mode || 'dark';
  let theme = mode === 'light' ? 'light' : 'dark';
  try { theme = localStorage.getItem(STORE_KEY + '-' + PACK.id + '-theme') || theme; } catch (e) { /* storage blocked */ }
  if (params.get('theme')) theme = params.get('theme') === 'light' ? 'light' : 'dark';
  setTheme(theme);
  if (IS_HANDOUT) document.documentElement.classList.add('handout');
  // Mode class first, so off-screen frames are skipped from the very first layout.
  document.documentElement.classList.add(flowMQ.matches && !IS_PRESENTER ? 'mode-flow' : 'mode-camera');
  applyThemeHues();
  registerSlides();
  const tR = performance.now();
  render();
  if (params.has('debug')) console.log('render total', Math.round(performance.now() - tR) + 'ms');
  buildHud();
  bindInput();
  // Slides stage: the HUD wakes on pointer movement and sleeps after 2.2s.
  if (STAGE === 'slides') {
    let hudT = 0;
    const wake = () => { document.body.classList.add('hud-awake'); clearTimeout(hudT); hudT = setTimeout(() => document.body.classList.remove('hud-awake'), 2200); };
    document.addEventListener('pointermove', wake, { passive: true });
    document.addEventListener('pointerdown', wake, { passive: true });
  }
  Sync.init();
  if (IS_PRESENTER) presenterSetup();
  setFlow(flowMQ.matches);
  // Printing re-evaluates media queries against the paper; keep the camera layout then.
  flowMQ.addEventListener('change', (e) => { if (!deck.printing) setFlow(e.matches); });
  const h = fromHash();
  const start = h ? h.s : deck.main[0];
  updateLabelScale();
  const begin = () => go(start, h ? h.step : 0, { dir: 1, instant: true, first: true });
  // Wait briefly for the fonts so the opening choreography measures real text.
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise((r) => setTimeout(r, 900))]).then(begin);
  window.addEventListener('beforeprint', () => {
    deck.printing = true;
    if (deck.flow) setFlow(false);
    clearGhosts();
    deck.all.forEach((s) => applySteps(s, s.steps, true));
  });
  window.addEventListener('afterprint', () => {
    deck.printing = false;
    deck.all.forEach((s) => { if (s !== deck.cur) applySteps(s, s.steps, true); });
    if (deck.cur) applySteps(deck.cur, deck.step, true);
    setFlow(flowMQ.matches);
  });
  // Lay out off-screen frames during idle time so overview and long flights stay smooth.
  const idle = window.requestIdleCallback || ((cb) => setTimeout(() => cb({ timeRemaining: () => 8 }), 60));
  let warm = 0;
  const warmNext = (dl) => {
    while (warm < deck.all.length && dl.timeRemaining() > 4) { void deck.all[warm].fi.firstElementChild?.offsetWidth; warm++; }
    if (warm < deck.all.length) idle(warmNext, { timeout: 1500 });
  };
  setTimeout(() => idle(warmNext, { timeout: 1500 }), 1800);
  // Dev aid: report frames whose content overflows the 1920x1080 artboard.
  if (params.has('debug')) setTimeout(checkOverflow, 1500);
}
function checkOverflow() {
  const out = [];
  deck.all.forEach((s) => {
    const fi = s.fi;
    const r = fi.getBoundingClientRect();
    $$('*', fi).forEach((el) => {
      if (el.closest('.actor, .pin, .selbox, .packet')) return;
      const b = el.getBoundingClientRect();
      if (!b.width) return;
      const k = cam.s;
      const over = (b.right - r.right) / k > 2 || (b.bottom - r.bottom) / k > 2 || (r.left - b.left) / k > 2 || (r.top - b.top) / k > 2;
      if (over) out.push(`${s.def.id}: <${el.tagName.toLowerCase()} class="${el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className}"> overflows`);
    });
  });
  console.log('OVERFLOW_REPORT ' + JSON.stringify(out.slice(0, 60)));
}
boot();
