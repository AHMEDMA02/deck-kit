/* A three-slide deck with one 3D film, the smallest complete example. Slides: KIT.md. Film: film.js and ../FILM.md */
window.DECK = {
  title: 'From wind to light',
  lang: 'en',
  sections: ['Opening', 'The film', 'Questions'],
  slides: [
    {
      layout: 'title',
      title: 'Wind', title2: 'From a gust to a lit window', subtitle: 'An example of a 3D film inside a deck', logo: false,
      notes: 'While this slide is on screen, the film of the next slide gets ready in the background.',
    },
    {
      layout: 'film', section: 1,
      film: 'wind',
      title: 'From wind to light', // used by the overview, the presenter window and the tab; not drawn on the picture
      notes: 'The film lasts 35 seconds.\n\nSpace pauses it, Shift + arrows jump 5 seconds, M mutes the sound. Move the mouse to show the bar. The right arrow goes to the next slide at any time.',
    },
    { layout: 'questions', section: 2, sources: ['deck-kit/film/FILM.md: how to make a film'], notes: 'End of the example.' },
  ],
};
