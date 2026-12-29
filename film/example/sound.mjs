// Soundtrack of the example film. Everything is synthesised and placed by the film's own geometry and camera.
//   node deck-kit/film/example/sound.mjs                  writes assets/film-wind.js
//   node deck-kit/film/example/sound.mjs --wav x.wav      also the uncompressed mix; --solo wind,blades to hear some parts only
// Run it again after any change to T, the camera or the trajectories in film.js. Guide: ../FILM.md, "Sound"
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFilm } from '../sound/read.mjs';
import { createStudio, SR, TAU, cl, mix, seg, sm, rng, SVF, Noise } from '../sound/studio.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), film = readFilm(HERE, 'wind'), { T, camera, hubs, spin, head, houses, END, light, height } = film;
const st = createStudio({ open: T.open, end: T.end, tail: 4, camera, air: 14 }), { part, run, put, place, tick, glass, thud, clunk, swoosh, grains } = st, LAST = T.end + 4;
const night = (t) => light(t).night;

part('wind', () => { // broad wind with slow gusts, then a softer evening breeze
  const w = [0, 1].map((ch) => ({ n: new Noise('pink', ch), a: new SVF(), b: new SVF() }));
  run(T.open, LAST, (t) => { const g = 0.55 + 0.25 * Math.sin(t * 0.7) + 0.2 * Math.sin(t * 1.6 + 2), up = sm(seg(t, T.open, T.turn + 3)) * (1 - 0.65 * sm(seg(t, T.line, T.town))); w.forEach((l, i) => { l.a.set(260 + 420 * g + i * 40, 0.8); l.b.set(820 + 700 * g - i * 50, 2); }); return { g: 0.16 * (0.45 + 0.55 * up) * (0.4 + g), pan: 0.3 * Math.sin(t * 0.4) }; }, (c, o) => { for (let k = 0; k < 2; k++) { const x = w[k].n.next(); o[k] = w[k].a.bp(x) + w[k].b.bp(x) * 0.25; } }, { fi: 1.2, fo: 2, lp: false });
});
part('sea', () => { // waves: louder when the camera is over the shore
  const n = [0, 1].map((ch) => new Noise('white', ch)), f = [new SVF(900, 0.5), new SVF(940, 0.5)];
  run(T.open, LAST, (t) => { const e = camera(t).eye, near = cl(1.2 - Math.max(0, height(e[0], e[2])) * 0.3); return { g: 0.05 * (0.25 + 0.75 * near) * (0.45 + 0.55 * Math.sin(t * 0.85) ** 2), pan: 0.4 * Math.sin(t * 0.23) }; }, (c, o) => { for (let k = 0; k < 2; k++) o[k] = f[k].lp(n[k].next()); }, { fi: 1.5, fo: 2, lp: false });
});
part('blades', () => { // one whoosh each time a blade passes the tower, as fast as the rotor really turns, plus the nacelle's hum
  hubs.forEach((h, i) => {
    const turn = (t) => (spin(t) * (1 + i * 0.013) - i * 0.7) / (TAU / 3); for (let t = T.open + 0.3; t < LAST - 1; t += 0.01) if (Math.floor(turn(t)) !== Math.floor(turn(t - 0.01))) { const q = place(h, t, 7, 1.2), d = 0.75; if (q.g > 0.03) swoosh(t - d / 2, d, 620, 260, 0.34 * Math.min(1, q.g), { k: 0.45, p0: q.pan - 0.2, p1: q.pan + 0.2, q: 1.1, rm: 0.1, fd: 0.2 }); }
    let a = 0; run(T.open, T.line + 3, (t) => { const q = place(h, t, 5, 1.3), v = (spin(t + 0.02) - spin(t - 0.02)) / 0.04; return { g: 0.045 * q.g, pan: q.pan, lp: 2400, f: 62 + 46 * v }; }, (c, o) => { a += (TAU * c.f) / SR; o[0] = o[1] = Math.sin(a) + 0.5 * Math.sin(a * 2.01) + 0.22 * Math.sin(a * 5.03); }, { fi: 1.5, fo: 1.5, fd: 0.1 });
  });
});
part('power', () => { // the pulse hums along the cables, a click at each pylon, then the transformer closes
  let a = 0, b = 0; const n = new Noise('white'), f = new SVF(3800, 1.4);
  run(T.line, T.town + 0.2, (t) => { const q = place(head(t), t, 9, 0.8), u = seg(t, T.line, T.town); return { g: 0.10 * Math.min(1, q.g), pan: q.pan, f: mix(150, 330, u) }; }, (c, o) => { a += (TAU * c.f) / SR; b += (TAU * 13) / SR; const x = Math.sin(a) + 0.5 * Math.sin(a * 2.003) + 0.3 * Math.sin(a * 3.99); o[0] = o[1] = x * (0.75 + 0.25 * Math.sin(b)) * 0.7 + f.bp(n.next()) * (Math.sin(b * 3.1) > 0.7 ? 0.5 : 0.08); }, { rm: 0.5, fi: 0.3, fo: 0.15 });
  swoosh(T.line - 0.1, 1.6, 300, 1500, 0.3, { k: 0.4 }); grains(60, (u) => T.line + u * (T.town - T.line), (u) => 900 + 1600 * u, 0.045); swoosh(T.town - 1, 1.05, 260, 1900, 0.34, { k: 0.9 });
  const q = place(END, T.town, 12); put(T.town, clunk(120), { g: 0.4 * q.g, pan: q.pan, rm: 0.3, fd: 0.2 }); put(T.town, thud(54, 0.35, 0.3), { g: 0.6, rm: 0.3 }); let c = 0; run(T.town, LAST, (t) => { const p = place(END, t, 6, 1.2); return { g: 0.05 * p.g, pan: p.pan, lp: 1500 }; }, (_, o) => { c += (TAU * 100) / SR; o[0] = o[1] = Math.sin(c) + 0.4 * Math.sin(c * 2) + 0.25 * Math.sin(c * 4); }, { fi: 0.4, fo: 1.5 });
});
part('lights', () => { // one soft note per house, higher as the light spreads
  const N = [293.7, 370, 440, 587.3, 740, 880]; [...houses].sort((a, b) => a.on - b.on).forEach((h, i, l) => { const q = place([h.x, 1, h.z], h.on, 16, 0.6); put(h.on, tick(1900 + (i % 5) * 90, 0.012), { g: 0.10 * q.g, pan: q.pan, rm: 0.3 }); if (i % 2 === 0) put(h.on, glass(N[Math.min(5, Math.floor((i / l.length) * 6))], 0.5), { g: 0.085 * q.g, pan: q.pan, rm: 0.5 }); });
});
part('evening', () => { // crickets, then a held chord under the last view
  let s = 0; run(T.town + 1, LAST, (t) => ({ g: 0.028 * night(t) }), (c, o) => { s += 1 / SR; o[0] = o[1] = 0; for (const [p, f, m, a] of [[-0.6, 4150, 17.3, 0], [0.5, 4480, 15.1, 1.7]]) { const e = Math.max(0, Math.sin(TAU * m * s)) * (Math.sin(TAU * 0.9 * s + a) > 0 ? 1 : 0), x = Math.sin(TAU * f * s) * e * e; o[0] += x * (1 - p); o[1] += x * (1 + p); } }, { fd: 0.2, fi: 1, fo: 1.5, lp: false });
  let a = 0; run(T.wide - 2, LAST, (t) => ({ g: 0.075 * sm(seg(t, T.wide - 2, T.wide + 2)) * (1 - sm(seg(t, T.end, LAST - 0.2))) }), (c, o) => { a += TAU / SR; const x = 0.6 * Math.sin(a * 146.83) + 0.4 * Math.sin(a * 73.42) + 0.4 * Math.sin(a * 220.1); o[0] = x + 0.28 * Math.sin(a * 369.9) + 0.14 * Math.sin(a * 587.1); o[1] = x + 0.28 * Math.sin(a * 370.4) + 0.14 * Math.sin(a * 587.9); }, { rm: 0.6, fi: 1.5, fo: 1.5, lp: false });
});

st.master({ out: path.join(HERE, 'assets', 'film-wind.js'), key: T, label: 'Soundtrack of the example film', by: 'film/example/sound.mjs', rate: 96 });
