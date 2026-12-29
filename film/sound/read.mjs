// Runs a deck's film.js outside the browser and returns the film: T, camera(t) and everything make() returned.
// The sound script then reads the same positions, speeds and hours as the picture.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export function readFilm(deck, id) {
  const window = {}, box = vm.createContext({ window, console }), run = (f) => vm.runInContext(fs.readFileSync(f, 'utf8'), box, { filename: f });
  run(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'film.js')); box.FILM = window.FILM;
  if (fs.existsSync(path.join(deck, 'data.js'))) run(path.join(deck, 'data.js')); run(path.join(deck, 'film.js'));
  return window.FILM.open(id || Object.keys(window.FILM.films)[0]);
}
