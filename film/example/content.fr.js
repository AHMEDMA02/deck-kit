/* French version: slides as in any deck, plus the words drawn in the film, keyed by the English text */
window.DECK_I18N = window.DECK_I18N || {};
window.DECK_I18N.fr = {
  title: 'Du vent à la lumière',
  sections: ['Ouverture', 'Le film', 'Questions'],
  slides: [
    { title: 'Vent', title2: 'D’une rafale à une fenêtre éclairée', subtitle: 'Un exemple de film 3D dans une présentation', notes: 'Pendant que cette diapositive est affichée, le film de la suivante se prépare en arrière-plan.' },
    { title: 'Du vent à la lumière', notes: 'Le film dure 35 secondes.\n\nEspace le met en pause, Maj + flèches avance ou recule de 5 secondes, M coupe le son.' },
    { sources: ['deck-kit/film/FILM.md : comment faire un film'], notes: 'Fin de l’exemple.' },
  ],
  film: {
    'The wind': 'Le vent', 'The turbines': 'Les éoliennes', 'The power line': 'La ligne électrique', 'The village': 'Le village', 'The island at night': 'L’île, la nuit',
    'The wind arrives': 'Le vent arrive', 'it crosses the sea and climbs the ridge': 'il traverse la mer et monte sur la crête',
    'It turns the blades': 'Il fait tourner les pales', 'each rotor drives a generator in its nacelle': 'chaque rotor entraîne une génératrice dans sa nacelle', Rotor: 'Rotor', Generator: 'Génératrice',
    'Power runs downhill': 'Le courant descend', 'cables carry it from the ridge to the village': 'des câbles le portent de la crête au village', Transformer: 'Transformateur',
    'The village lights up': 'Le village s’allume', 'house after house, as evening falls': 'maison après maison, à la tombée du soir',
    'From wind to light': 'Du vent à la lumière', 'one continuous shot, drawn live and offline': 'un seul plan, calculé en direct et hors ligne',
    '3D film. The wind crosses the sea and climbs an island ridge, where it turns five wind turbines. Pulses of light carry their power down a line of pylons to a village, whose windows light up one after the other as night falls.': 'Film 3D. Le vent traverse la mer et monte sur la crête d’une île, où il fait tourner cinq éoliennes. Des impulsions de lumière portent leur courant le long de pylônes jusqu’à un village, dont les fenêtres s’allument une à une à la tombée de la nuit.',
  },
};
