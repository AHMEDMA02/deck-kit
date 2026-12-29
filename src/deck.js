/* =====================================================================
   Deck model: turns window.DECK (content) + window.CONFIG (settings)
   into the content map C and the slide registry the engine renders.
   A deck author never edits this file: they write DECK and CONFIG only.
   ===================================================================== */

/* Built-in interface strings. DECK.ui (and DECK_I18N[lang].ui) override any key. */
const UI = {
  en: {
    slide: 'slide', overview: 'Overview', notes: 'Speaker notes', shortcuts: 'Keyboard shortcuts',
    prev: 'Previous', next: 'Next', people: 'People in this file', step: 'step', nextSlide: 'Next',
    sectionLbl: 'Section', elapsed: 'Elapsed', clock: 'Time', timerHint: 'Click to start or pause the timer',
    end: 'End of the deck', stepCtl: 'Step', replay: 'Replay', appendix: 'Appendix',
    meta: { module: 'Module', presenter: 'Presenter', school: 'School', date: 'Year' },
    agenda: 'Agenda', agendaHint: 'Click a layer to jump there.', layers: 'Layers', questions: 'Questions?',
    sources: 'Sources', backup: 'Backup question', letsStart: "Let's start", yourQuestion: 'Your question here',
    keys: [
      ['→ Space', 'Next step or slide'],
      ['←', 'Previous'],
      ['Wheel', 'Scroll down for next, up for previous'],
      ['Home End', 'First or last slide'],
      ['O', 'Overview of the whole canvas'],
      ['S', 'Speaker notes'],
      ['P', 'Presenter window (synced)'],
      ['F', 'Fullscreen'],
      ['T', 'Dark or light theme'],
      ['G', 'Dot grid on or off'],
      ['L', 'Switch language'],
      ['1 … 9', 'Jump to a section'],
      ['?', 'This help'],
    ],
  },
  fr: {
    slide: 'diapositive', overview: "Vue d'ensemble", notes: 'Notes du présentateur', shortcuts: 'Raccourcis clavier',
    prev: 'Précédent', next: 'Suivant', people: 'Personnes dans ce fichier', step: 'étape', nextSlide: 'Suivante',
    sectionLbl: 'Section', elapsed: 'Écoulé', clock: 'Heure', timerHint: 'Cliquer pour démarrer ou mettre en pause le chronomètre',
    end: 'Fin de la présentation', stepCtl: 'Étape', replay: 'Rejouer', appendix: 'Annexe',
    meta: { module: 'Module', presenter: 'Présentateur', school: 'École', date: 'Année' },
    agenda: 'Plan', agendaHint: 'Cliquez sur un calque pour y aller.', layers: 'Calques', questions: 'Questions ?',
    sources: 'Sources', backup: 'Question de réserve', letsStart: "C'est parti", yourQuestion: 'Votre question ici',
    keys: [
      ['→ Espace', 'Étape ou diapositive suivante'],
      ['←', 'Précédent'],
      ['Molette', 'Vers le bas : suivant, vers le haut : précédent'],
      ['Début Fin', 'Première ou dernière diapositive'],
      ['O', "Vue d'ensemble du canevas"],
      ['S', 'Notes du présentateur'],
      ['P', 'Fenêtre présentateur (synchronisée)'],
      ['F', 'Plein écran'],
      ['T', 'Thème sombre ou clair'],
      ['G', 'Grille de points'],
      ['L', 'Changer de langue'],
      ['1 … 9', 'Aller à une section'],
      ['?', 'Cette aide'],
    ],
  },
};

const DECK = window.DECK || { slides: [] };
const LANGS = [DECK.lang || 'en', ...Object.keys(window.DECK_I18N || {})].filter((v, i, a) => a.indexOf(v) === i);

/* Second-language content overrides the first slide by slide (array index), key by key. */
function mergeDeep(base, over) {
  if (over === undefined) return base;
  if (Array.isArray(base) && Array.isArray(over)) return base.map((b, i) => mergeDeep(b, over[i])).concat(over.slice(base.length));
  if (base && typeof base === 'object' && over && typeof over === 'object' && !Array.isArray(over)) {
    const out = { ...base };
    for (const k of Object.keys(over)) out[k] = mergeDeep(base[k], over[k]);
    return out;
  }
  return over;
}

/* Index of the appendix section: one past the author's sections. */
let APPX = 1;

function buildContent() {
  const src = LANG !== (DECK.lang || 'en') && window.DECK_I18N && window.DECK_I18N[LANG]
    ? mergeDeep(DECK, window.DECK_I18N[LANG]) : DECK;
  const ui = mergeDeep(mergeDeep(UI.en, UI[LANG] || {}), src.ui || {});
  if (LANGS.length < 2) ui.keys = ui.keys.filter(([k]) => k !== 'L');
  if (STAGE !== 'canvas') ui.keys = ui.keys.filter(([k]) => k !== 'G');
  if (Object.keys(PACKS).length > 1) ui.keys = ui.keys.concat([['K', LANG === 'fr' ? 'Thème suivant' : 'Next theme pack']]);
  const sections = (src.sections && src.sections.length ? src.sections : ['Opening']).slice();
  APPX = sections.length;
  const C = { ui, sections: sections.concat(ui.appendix), title: src.title || '' };
  let sec = 0;
  (src.slides || []).forEach((sl, i) => {
    if (typeof sl.section === 'number') sec = sl.section;
    C['s' + String(i + 1).padStart(2, '0')] = { label: defaultLabel(sl, ui), ...sl, _sec: Math.min(sec, APPX - 1) };
  });
  (src.appendix || []).forEach((sl, i) => { C['a' + (i + 1)] = { label: defaultLabel(sl, ui), ...sl, _sec: APPX }; });
  return C;
}

/* Frame label when a slide has no title of its own. */
function defaultLabel(sl, ui) {
  const words = (s) => String(s || '').replace(/[*`“”"]/g, '').split(/\s+/).slice(0, 6).join(' ');
  if (sl.title) return undefined;
  if (sl.layout === 'agenda') return ui.agenda;
  if (sl.layout === 'questions') return ui.questions;
  if (sl.layout === 'quote') return words(sl.quote);
  if (sl.layout === 'qa') return words(sl.q);
  return sl.layout || '';
}

/* One registry entry per content slide; the layout supplies render and choreography. */
function registerSlides() {
  Object.keys(C).filter((k) => /^(s\d+|a\d+)$/.test(k)).forEach((id) => {
    const c = C[id];
    const L = LAYOUTS[c.layout] || LAYOUTS.custom;
    defSlide({
      ...L,
      id,
      sec: c._sec,
      optional: !!c.optional,
      agent: !!c.agent || !!L.agent,
      canvas: L.canvas || !!c.canvas,
    });
  });
}

/* Theme pack: the visual world (fonts, stage, transitions, cursors, chrome).
   build.mjs embeds one pack (or all with --packs all) as window.PACKS.
   Choice order: ?pack= in the URL, CONFIG.PACK, the first embedded pack. */
const PACKS = window.PACKS || { canvas: { id: 'canvas', stage: 'canvas', cursors: 'point', transition: 'fly' } };
const PACK = (() => {
  const want = new URLSearchParams(location.search).get('pack') || CONFIG.PACK;
  return PACKS[want] || PACKS[Object.keys(PACKS)[0]];
})();
const STAGE = PACK.stage === 'canvas' ? 'canvas' : 'slides';
/* Cursors: 'off' (none), 'point' (a named cursor glides to what was revealed),
   'full' (the original canvas choreography with drawn selection boxes). */
const CURSORS = (() => {
  const v = new URLSearchParams(location.search).get('cursors') || CONFIG.CURSORS || PACK.cursors || 'off';
  return ['off', 'point', 'full'].includes(v) ? v : 'off';
})();
/* Pack transition for a move between two slides: a string, or { slide, section }. */
function packTransition(prev, target) {
  if (target.c.transition) return target.c.transition;
  const t = PACK.transition || 'fade';
  if (typeof t === 'string') return t;
  return prev && prev.def.sec !== target.def.sec ? (t.section || t.slide || 'fade') : (t.slide || 'fade');
}

/* Theme: hues only. Lightness and chroma stay fixed so contrast stays AA.
   The pack supplies default hues; CONFIG.THEME overrides any of them. */
function applyThemeHues() {
  const t = { ...(PACK.hues || {}), ...(CONFIG.THEME || {}) };
  const r = document.documentElement.style;
  const set = (k, v) => { if (v !== undefined && v !== null && v !== '') r.setProperty(k, String(v)); };
  set('--hn', t.neutralHue);
  set('--hn0', t.neutralHue);
  set('--nk', t.neutralTint);
  set('--ha', t.accentHue);
  const p = t.peopleHues || [];
  ['--h-design', '--h-dev', '--h-pm', '--h-agent'].forEach((k, i) => set(k, p[i]));
}

const STORE_KEY = 'deck-' + String(DECK.title || document.title || 'slides').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
if (DECK.title) document.title = DECK.title;
