/* All on-screen text and speaker notes. Inline: **bold**, *italic*, `code`.
   Notes: a blank line (\n\n) starts a new paragraph. Every slide names a layout;
   see KIT.md for the fields each layout reads. */
window.DECK = {
  title: 'Deck Kit: content in, presentation out',
  lang: 'en',
  sections: ['Opening', 'The idea', 'Layouts', 'Motion & people', 'Presenting', 'Wrap-up'],

  slides: [
    // ---------- 0 · Opening ----------
    {
      layout: 'title', section: 0,
      title: 'Deck Kit',
      title2: 'Content in, presentation out',
      subtitle: 'A reusable canvas-camera template: write the content, keep the engine, the motion and the presenter tools.',
      comment: "Let's start",
      notes: 'Introduce the idea: this whole deck is generated from one content file. Nothing on screen was laid out by hand.',
    },
    {
      layout: 'agenda',
      focus: 2, focusTag: 'most slides',
      notes: 'Click a row to jump to that section. Keys 1 to 9 do the same.',
    },

    // ---------- 1 · The idea ----------
    {
      layout: 'section', section: 1,
      title: 'The idea',
      line: 'You write the content. The kit renders, animates and presents it.',
      model: 'Three parts',
      concepts: [
        { title: 'Content', text: 'one DECK block' },
        { title: 'Theme', text: 'four hues' },
        { title: 'Engine', text: 'never edited' },
      ],
      art: 'content.js',
      notes: 'The three cursors carry the three parts of the kit.',
    },
    {
      layout: 'bullets',
      title: 'What you write',
      lead: 'Each slide is a small object: a layout name, its text, its notes.',
      points: [
        'Pick a **layout** for every slide',
        'Fill its fields: titles, points, cards, rows',
        'Put the detail in **notes**, not on screen',
        'Choose four **hues** for the theme',
      ],
      aside: { type: 'code', file: 'content.js', lang: 'js', code: "{\n  layout: 'bullets',\n  title: 'What you write',\n  points: [\n    'Pick a **layout**',\n    'Fill its fields',\n  ],\n  notes: 'Say this aloud.',\n}" },
      takeaway: 'No CSS, no HTML, no animation code.',
      notes: 'Each → reveals one point, and a cursor selects it.\n\nThe takeaway line is the last step.',
    },
    {
      layout: 'split',
      title: 'Starting over vs. reusing the kit',
      left: { title: 'Starting over', icon: 'x', tone: 'bad', points: ['Rebuild the engine and the camera', 'Re-tune motion and contrast', 'Re-test print, phone and presenter view'] },
      right: { title: 'With the kit', icon: 'check', tone: 'ok', points: ['Write the content file', 'Pick four hues', 'Build and check'] },
      vs: 'vs',
      notes: 'Left appears first, then right.',
    },
    {
      layout: 'stats',
      title: 'The kit in numbers',
      stats: [
        { value: 18, label: 'layouts to choose from' },
        { value: 4, label: 'named cursors, one colour each' },
        { value: 0, label: 'runtime dependencies' },
        { value: 13, label: 'keyboard shortcuts' },
      ],
      focus: 0,
      notes: 'Numbers count up when the slide arrives.',
    },

    // ---------- 2 · Layouts ----------
    {
      layout: 'section', section: 2,
      title: 'Layouts',
      line: 'Eighteen slide types cover a talk from title to questions.',
      art: 'LAYOUTS',
      notes: 'A section divider sits on the canvas itself, without an artboard.',
    },
    {
      layout: 'cards',
      title: 'Six families of layouts',
      cards: [
        { icon: 'presentation', title: 'Framing', text: 'title, agenda, section, questions' },
        { icon: 'list', title: 'Explaining', text: 'bullets, cards, split' },
        { icon: 'chart-line-up', title: 'Evidence', text: 'stats, compare, quote' },
        { icon: 'flow-arrow', title: 'Mechanisms', text: 'process, timeline, matrix' },
        { icon: 'code', title: 'Technical', text: 'code, image' },
        { icon: 'flag', title: 'Closing', text: 'takeaways, qa, custom' },
      ],
      notes: 'Each card is one keypress.',
    },
    {
      layout: 'compare',
      title: 'Which layout for which idea',
      head: ['Layout', 'Best for', 'Steps'],
      rows: [
        ['bullets', 'up to five short points', 'one per point'],
        ['cards', 'two to six parallel ideas', 'one per card'],
        ['compare', 'mappings, A versus B', 'one per row'],
        ['process', 'a pipeline or a flow', 'one per node'],
        ['timeline', 'dates and milestones', 'one per event'],
      ],
      highlight: 1,
      notes: 'Rows fill in one by one.',
    },
    {
      layout: 'process',
      title: 'From brief to slides',
      nodes: [
        { icon: 'note-pencil', title: 'Write', text: 'content.js and config.js' },
        { icon: 'package', title: 'Build', text: 'node build.mjs my-deck' },
        { icon: 'magnifying-glass', title: 'Check', text: 'screenshots, contrast, sizes' },
        { icon: 'presentation', title: 'Present', text: 'open index.html' },
      ],
      note: 'The build embeds the fonts, so the result works offline.', noteIcon: 'wifi-slash',
      notes: 'A packet travels to each new step.',
    },
    {
      layout: 'timeline',
      title: 'A 30-minute talk, planned',
      events: [
        { when: 'min 0', title: 'Title and hook', text: 'Why the audience should care.' },
        { when: 'min 3', title: 'Context', text: 'What exists today.' },
        { when: 'min 10', title: 'Core mechanism', text: 'The richest visuals and demos.' },
        { when: 'min 22', title: 'Limits', text: 'An honest critical view.' },
        { when: 'min 27', title: 'Takeaways', text: 'Three ideas to remember.' },
      ],
      optional: true,
      notes: 'An illustrative plan. Each → moves to the next event.',
    },
    {
      layout: 'matrix',
      title: 'Where each layout fits',
      lead: 'Pick by what the slide does and how much it holds.',
      axes: { cols: ['One idea', 'Several ideas'], rows: ['Telling', 'Showing'], rowNotes: ['words carry it', 'a visual carries it'] },
      cells: [
        ['quote', 'section'],
        ['bullets', 'cards', 'split', 'takeaways'],
        ['image', 'stats'],
        ['process', 'timeline', 'compare', 'code'],
      ],
      notes: 'One cell per keypress.',
    },
    {
      layout: 'code',
      title: 'One slide, in code',
      file: 'content.js',
      lang: 'js',
      code: "{\n  layout: 'process',\n  title: 'From brief to slides',\n  nodes: [\n    { icon: 'note-pencil', title: 'Write' },\n    { icon: 'package', title: 'Build' },\n  ],\n  notes: 'A packet travels to each step.',\n}",
      highlights: [[2], [3], [4, 5, 6, 7], [8]],
      points: ['The **layout** decides the look', 'The **title** goes top left', '**nodes** become the pipeline', '**notes** stay off screen'],
      notes: 'Each step highlights lines and the matching explanation.',
    },

    // ---------- 3 · Motion & people ----------
    {
      layout: 'section', section: 3,
      title: 'Motion & people',
      line: 'Named cursors act out what the slide explains.',
      concepts: [
        { title: 'Select', text: 'what was revealed' },
        { title: 'Comment', text: 'pinned to an element' },
        { title: 'Agent', text: 'only where AI acts' },
      ],
      art: 'cursors',
      notes: 'Cursors are actors, not decoration.',
    },
    {
      layout: 'bullets',
      title: 'Motion rules the kit keeps for you',
      points: [
        'UI responses stay under **300 ms**',
        'Camera and build-ups: **380 to 800 ms**',
        'Only transform and opacity animate',
        'Reduced motion turns flights into crossfades',
      ],
      aside: { type: 'list', icon: 'sparkle', title: 'Easing', items: ['`ease-out` for entrances', '`ease-in-out` for the camera', 'never `scale(0)`'] },
      comment: { text: 'Same feel in every deck', who: 'pm', step: 1 },
      notes: 'A comment pin appears with the first point.',
    },
    {
      layout: 'image',
      title: 'Your screenshots, framed',
      lead: 'Drop a file in assets/; until then a placeholder shows the expected name.',
      src: 'assets/screens/example.png', placeholder: 'Screenshot: assets/screens/example.png',
      points: ['Any size, scaled to fit', 'A cursor measures it', 'Missing files never break the slide'],
      focus: 0,
      notes: 'The selection badge shows the rendered size.',
    },
    {
      layout: 'quote',
      quote: 'The deck is a design file.',
      by: 'The Cooperative Canvas', role: 'direction of the original deck',
      comment: { text: 'Every slide is a frame', who: 'design' },
      notes: 'A quote slide: one sentence, an attribution, an optional comment. Do not type quotation marks: the pack draws them.',
    },
    {
      layout: 'statement',
      text: 'One idea per slide. **The theme does the rest.**',
      by: 'A pause between two dense slides',
      notes: 'A statement slide: one sentence set large. Use it to reset attention between dense slides.',
    },
    {
      // A drawn scene: DRAW (src/draw.js) builds the SVG, styles.draw.css animates it.
      layout: 'custom',
      title: 'Draw the idea, do not write it',
      html: (() => {
        const { svg, T, d, mosaic, cen, run, rampAt, P } = window.DRAW;
        const lines = [380, 420, 340, 400, 300, 360].map((w, i) => `<rect class="txl a-spend" x="0" y="${60 + i * 46}" width="${w}" height="18" rx="9" ${d(900 + i * 140)}/>`).join('');
        const s = 30, path = [[1, 4], [2, 3], [3, 3], [4, 2], [5, 2], [6, 1], [7, 1], [8, 0], [9, 0]].map(([c, r]) => cen(c, r, s));
        const tok = run(path.map(([x, y]) => [x - path[0][0], y - path[0][1]]), path.map((_, i) => i * 260));
        const hue = (k, x, y) => rampAt(0.5 + 0.3 * Math.sin(x / 70) * Math.cos(y / 60) + 0.15 * Math.sin((x + y) / 45));
        return svg(560, `
          ${T(0, 30, 'tk s', 'Text', 100)}${lines}
          ${P.arrow(450, 190, 580, 190, 1700)}
          ${T(620, 30, 'tk s', 'Drawing', 1800)}
          ${mosaic(hue, 620, 50, 460, 300, s, { sweep: [1900, 1200] })}
          <rect class="box" x="620" y="50" width="460" height="300"/>
          <polyline class="plan a-draw" pathLength="100" transform="translate(620,50)" points="${path.map((p) => p.join(',')).join(' ')}" ${d(3000, '--t:1800ms')}/>
          <g class="${tok}" ${d(3000, `--t:${(path.length - 1) * 260}ms`)}><g transform="translate(${620 + path[0][0]},${50 + path[0][1]})">${P.unit(0, 0, 40, 'inf', 'ally')}</g></g>
          ${P.arrow(1110, 190, 1240, 190, 4200)}
          ${T(1280, 30, 'tk s', 'Picture', 4300)}
          ${[['person', 'Audience'], ['gear', 'Mechanism'], ['db', 'Data']].map(([k, n], i) => `<g class="a-pop" ${d(4400 + i * 160)}>${P[k](1320, 100 + i * 110, 52)}</g>${T(1380, 110 + i * 110, 'ts', n, 4450 + i * 160)}${P.check(1640, 100 + i * 110, 18, `a-pop" style="--d:${4600 + i * 160}ms`)}`).join('')}
          ${T(0, 470, 'th', 'Words', 300)}${T(0, 510, 'ts', 'Read once, then forgotten', 380)}
          ${T(620, 470, 'th', 'A scene', 1900)}${T(620, 510, 'ts', 'Built in front of the room', 1980)}
          ${T(1280, 470, 'th', 'Pictograms', 4300)}${T(1280, 510, 'ts', 'Carry the idea', 4380)}`);
      })(),
      notes: 'A custom slide drawn with the DRAW helpers: a hex mosaic sweeps in, a unit follows a path, pictograms pop. Every element is drawn in its final state; the motion classes only replay it when the slide arrives, so print, overview and reduced motion show the finished picture. See KIT.md section 10.',
    },
    {
      layout: 'cover',
      title: 'Images carry the room',
      lead: 'A full-bleed photo with the title over it, for openers and turning points.',
      src: 'assets/cover.jpg', placeholder: 'Photo: assets/cover.jpg',
      credit: 'Photo credit goes here',
      notes: 'A cover slide. Put the image in assets/; until then the placeholder shows the file name.',
    },

    // ---------- 4 · Presenting ----------
    {
      layout: 'cards', section: 4,
      title: 'Presenter tools, built in',
      cards: [
        { icon: 'note', title: 'Notes', text: 'Press **S** for the notes drawer.' },
        { icon: 'browsers', title: 'Presenter window', text: 'Press **P**: notes, timer, next slide, synced.' },
        { icon: 'frame-corners', title: 'Overview', text: 'Press **O** to see the whole canvas.' },
        { icon: 'file', title: 'Print', text: 'Ctrl+P: one slide per page; `?handout` adds notes.' },
      ],
      reveal: false,
      notes: 'With reveal: false the cards enter together.',
    },

    // ---------- 5 · Wrap-up ----------
    {
      layout: 'takeaways', section: 5,
      title: 'Three things to remember',
      items: [
        { title: 'Content only', text: 'A new deck is a **content.js** and a **config.js**.' },
        { title: 'Same quality', text: 'Motion, contrast, print and phone layout come for free.' },
        { title: 'Theme by hue', text: 'Four hues give each subject its own colour.' },
      ],
      notes: 'One takeaway per keypress.',
    },
    {
      layout: 'questions',
      sources: ['deck-kit/KIT.md: layouts and fields', 'deck-kit/src: engine, layouts, styles', 'DESIGN.md: the visual system'],
      notes: 'Leave this slide up during questions.',
    },
  ],

  appendix: [
    {
      layout: 'qa',
      q: 'Can a slide have its own design?',
      a: 'Yes: the **custom** layout takes raw HTML, and the kit\'s classes (`ft`, `lead`, `panel`, `chip`, `tag`, `code`) keep it on-brand.',
      notes: 'Backup answer.',
    },
    {
      layout: 'custom',
      title: 'A custom slide',
      html: '<div class="panel" style="padding:40px;max-width:900px"><p class="body">Anything goes here. Keep text at 20px or more and use the theme tokens.</p></div>',
      notes: 'Example of the custom layout.',
    },
  ],
};
