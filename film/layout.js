/* ---------- film: a full-bleed 3D film (opt-in, film/FILM.md). Added to the build only when the deck has a film.js ---------- */
defLayout('film', {
  own: true,
  render: (c) => window.FILM.html(c.film),
  setup: ({ frame }) => window.FILM.mount(frame),
});
C.ui.keys.push(...(LANG === 'fr'
  ? [['Espace', 'Film : pause ou lecture'], ['Maj ← →', 'Film : 5 secondes en arrière ou en avant'], ['M', 'Film : couper ou remettre le son']]
  : [['Space', 'Film: pause or play'], ['Shift ← →', 'Film: back or forward 5 seconds'], ['M', 'Film: mute or unmute']]));
