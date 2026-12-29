/* Example film: from wind to light, 35 s, one continuous shot.
   An island, five wind turbines, a power line, a village at dusk. It is here to show the engine at work, not to be reused:
   a real film tells the story of its own talk. Everything below is a function of the film time t. Guide: ../FILM.md */
FILM.define('wind', {
  title: 'From wind to light',
  label: '3D film. The wind crosses the sea and climbs an island ridge, where it turns five wind turbines. Pulses of light carry their power down a line of pylons to a village, whose windows light up one after the other as night falls.',
  sound: 'assets/film-wind.js',
  poster: 'assets/film-wind.jpg',
  still: 33,

  /* storyboard, in seconds: change a time here and the picture, the bar and the sound script all follow */
  T: { open: 0, turn: 6.5, line: 15, down: 17.2, town: 22, wide: 29, end: 35 },
  acts: [['open', 'The wind'], ['turn', 'The turbines'], ['line', 'The power line'], ['town', 'The village'], ['wide', 'The island at night']],

  make(F) {
    const { T, pal, M, Mesh, PI, cl, seg, mix, sm, smr, eo, rng, c3, mT, mS, mY, mZ, chain, path, makeNoise, daylight } = F;
    const { fbm } = makeNoise(11), accent = c3(pal.accent), WARM = [1, 0.62, 0.26], TOWN = [10, 13];

    /* ---------------- the island: one height function, used by the ground, the objects and the camera ---------------- */
    const ridgeZ = (x) => -9 - 3 * Math.sin(x * 0.12);
    const height = (x, z) => {
      const r = Math.hypot(x * 0.82, z) + (fbm(x * 0.07 + 3, z * 0.07 + 8, 4) - 0.5) * 15, land = 1 - sm(seg(r, 15, 33)), d = (z - ridgeZ(x)) / 6.5;
      let y = -3 + 5.2 * land + 5.4 * land * Math.exp(-d * d) * (1 - sm(seg(Math.abs(x), 17, 28))) + (fbm(x * 0.16, z * 0.16, 4) - 0.5) * 2.6 * land;
      const v = Math.hypot(x - TOWN[0], z - TOWN[1]); return mix(0.95, y, sm(seg(v, 6, 12))); // flat ground under the village
    };
    const SAND = c3('#c9b183'), GRASS = [c3('#5f7a3a'), c3('#7f8f46')], ROCK = c3('#77706a');
    const ground = () => F.ground({ size: 96, n: 190, height, color: (x, z, y, n) => { const k = fbm(x * 0.3, z * 0.3, 3), g = F.lerp3(GRASS[0], GRASS[1], k), c = F.lerp3(SAND, g, sm(seg(y + (k - 0.5) * 0.8, 0.35, 0.9))); return F.lerp3(c, ROCK, sm(seg(n[1] + (k - 0.5) * 0.2, 0.86, 0.7))); } });
    const on = (x, z, y = 0) => [x, height(x, z) + y, z];

    /* ---------------- turbines ---------------- */
    const WHITE = c3('#e9ecef'), DARK = c3('#2b3036'), TX = [-18, -9.5, -1, 7.5, 16], TALL = 7.4, hubs = TX.map((x) => on(x, ridgeZ(x), TALL + 0.1)), front = (h) => [h[0], h[1], h[2] + 0.95];
    const tower = () => { const m = new Mesh(); m.lathe([[0.34, -0.6], [0.26, 0.3], [0.2, 3], [0.14, TALL]], 18, WHITE, M.gloss); m.push(mT(0, TALL + 0.1, 0)); m.prism([[-0.2, -0.2], [-0.24, 0.1], [-0.12, 0.24], [0.12, 0.24], [0.24, 0.1], [0.2, -0.2]], -0.95, 0.62, WHITE, M.gloss); m.box(0, 0.28, -0.6, 0.1, 0.08, 0.16, DARK); return m.pop(); };
    const rotor = () => { const m = new Mesh(); m.push(F.mX(PI / 2)); m.lathe([[0.2, -0.28], [0.21, 0], [0.16, 0.18], [0.0001, 0.3]], 16, WHITE, M.gloss); m.pop(); for (let i = 0; i < 3; i++) { m.push(mZ((i * 2 * PI) / 3)); const s = (y, w, d, o, tw) => [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [o + a * Math.cos(tw) - b * Math.sin(tw), y, a * Math.sin(tw) + b * Math.cos(tw)]); m.hull(s(0.12, 0.09, 0.07, 0, 0.5), s(0.9, 0.24, 0.045, 0.1, 0.4), WHITE, M.gloss); m.hull(s(0.9, 0.24, 0.045, 0.1, 0.4), s(4.1, 0.06, 0.015, 0, 0.1), WHITE, M.gloss); m.pop(); } return m; };
    const spin = F.tempo([[T.open, 0.5], [T.turn - 1, 0.6], [T.turn + 5, 2.3]], T.open, T.end); // the wind picks up, the rotors follow

    /* ---------------- power: buried cables along the ridge, then a line of pylons ---------------- */
    const YARD = on(3, -3.4), cables = TX.map((x) => { const a = [x, ridgeZ(x) + 0.3]; return path(Array.from({ length: 15 }, (_, i) => { const u = i / 14; return on(mix(a[0], YARD[0], u), mix(a[1], YARD[2], sm(u)), 0.09); })); });
    const POLE = [[3, -3.4], [4.6, 0.6], [6.1, 4.4], [7.6, 8.2]].map(([x, z]) => on(x, z)), ARM = 2.7, END = on(8.8, 10.6, 1.0);
    const wire = (dx) => { const P = []; for (let i = 0; i < POLE.length; i++) { const a = F.add(POLE[i], [dx, ARM, 0]), b = i + 1 < POLE.length ? F.add(POLE[i + 1], [dx, ARM, 0]) : F.add(END, [dx * 0.4, 0, 0]); for (let j = 0; j < 12; j++) { const u = j / 12, p = F.lerp3(a, b, u); p[1] -= 0.42 * 4 * u * (1 - u); P.push(p); } } P.push(F.add(END, [dx * 0.4, 0, 0])); return path(P, false); };
    const wires = [wire(-0.55), wire(0.55)];
    const pylon = () => { const m = new Mesh(), c = c3('#6b737b'); for (const a of [-1, 1]) for (const b of [-1, 1]) { m.cyl([a * 0.3, -0.4, b * 0.3], [a * 0.06, ARM + 0.25, b * 0.06], 0.026, 0.018, 5, c, M.gloss); for (let i = 0; i < 4; i++) { const r = (y) => 0.3 - 0.24 * (y / ARM), y = i * 0.62; m.cyl([a * r(y), y, b * r(y)], [-a * r(y + 0.62), y + 0.62, b * r(y + 0.62)], 0.011, 0.011, 4, c); } } m.box(0, ARM + 0.05, 0, 1.3, 0.05, 0.07, c, M.gloss); return m; };
    const yard = () => { const m = new Mesh(), g = c3('#8b949c'), d = c3('#4c545c'); m.push(mT(END[0], END[1] - 1, END[2])); m.box(0, 0.05, 0, 1.3, 0.1, 1, c3('#a29e96')); m.box(0, 0.42, 0, 0.7, 0.66, 0.5, g, M.gloss); for (let i = 0; i < 6; i++) m.box(-0.3 + i * 0.12, 0.42, 0.3, 0.05, 0.54, 0.1, d); for (const x of [-0.22, 0, 0.22]) { m.cyl([x, 0.74, 0], [x, 1, 0], 0.05, 0.03, 8, c3('#b8673a'), M.gloss); m.ball([x, 1.02, 0], 0.045, g, M.gloss, 8); } return m.pop(); };
    /* where the pulse is: first along the ridge, then down the wires. The camera, the light and the sound all read it */
    const reach = (t) => smr(seg(t, T.line, T.down)), run = (t) => sm(seg(t, T.down - 0.1, T.town)), head = (t) => (t < T.down ? cables[2].at(cables[2].L * reach(t)) : F.lerp3(wires[0].at(wires[0].L * run(t)), wires[1].at(wires[1].L * run(t)), 0.5));

    /* ---------------- village: walls and roofs baked into one mesh, windows drawn apart so each can light at its hour ---------------- */
    const R = rng(29), houses = []; for (let k = 0; k < 900 && houses.length < 36; k++) { const a = R() * 2 * PI, r = 1.2 + Math.sqrt(R()) * 5.4, x = TOWN[0] + Math.cos(a) * r, z = TOWN[1] + Math.sin(a) * r * 0.9; if (Math.hypot(x - END[0], z - END[2]) < 1.5 || houses.some((h) => Math.hypot(h.x - x, h.z - z) < 1.55)) continue; houses.push({ x, z, yaw: Math.round(R() * 4) * (PI / 2) + (R() - 0.5) * 0.5, s: 0.85 + R() * 0.4, c: Math.floor(R() * 4), on: T.town + 0.3 + Math.hypot(x - END[0], z - END[2]) * 0.52 + R() * 0.5 }); }
    const at = (h) => chain(mT(h.x, height(h.x, h.z), h.z), mY(h.yaw), mS(h.s)), GLASS = [[-0.28, 0.36], [0.28, 0.36]];
    const panes = (m, col, mat, out) => { for (const [x, y] of GLASS) for (const s of [-1, 1]) m.box(x, y, s * 0.4, 0.2, 0.24, out, col, mat); m.box(0.55, 0.36, 0, out, 0.24, 0.22, col, mat); m.box(-0.55, 0.36, 0, out, 0.24, 0.22, col, mat); return m; };
    const village = () => { const m = new Mesh(), W = ['#e8e0d0', '#d9c7a6', '#e4d4c4', '#cfd4d2'].map((c) => c3(c)), T3 = ['#a4553a', '#8d4a38', '#b0684a', '#5d6670'].map((c) => c3(c)); houses.forEach((h) => { const b = new Mesh(); b.box(0, 0.2, 0, 1.1, 0.8, 0.8, W[h.c]); b.push(mY(PI / 2)); b.prism([[-0.5, 0.58], [0.5, 0.58], [0, 1.02]], -0.62, 0.62, T3[h.c]); b.pop(); b.box(0.28, 0.98, 0.12, 0.12, 0.3, 0.12, T3[(h.c + 1) % 4]); b.box(0.02, 0.16, 0.405, 0.17, 0.34, 0.02, c3('#4b3a2c')); panes(b, c3('#1c2730'), M.gloss, 0.02); m.add(b, at(h)); }); return m; };
    const windows = () => panes(new Mesh(), [1, 0.60, 0.24], M.glow, 0.034);

    /* ---------------- trees: baked; a few poplars drawn one by one, to sway ---------------- */
    const forest = () => { const m = new Mesh(), q = rng(17), kinds = ['#3f5a2c', '#4d6a30', '#5c7434'].map((c) => { const a = new Mesh(); a.cyl([0, -0.2, 0], [0, 0.3, 0], 0.05, 0.04, 5, c3('#5b4633')); a.ball([0, 0.62, 0], 0.36, c3(c), M.soft, 8); a.ball([0.16, 0.48, 0.1], 0.24, c3(c, 0.85), M.soft, 8); return a; }); for (let i = 0, n = 0; i < 4000 && n < 300; i++) { const x = (q() - 0.5) * 56, z = (q() - 0.5) * 50, y = height(x, z), k = fbm(x * 0.12 + 9, z * 0.12 + 4, 3); if (y < 0.9 || k < 0.5 || Math.hypot(x - TOWN[0], z - TOWN[1]) < 7.5 || Math.abs(z - ridgeZ(x)) < 2.2 || POLE.some((p) => Math.hypot(p[0] - x, p[2] - z) < 1.6)) continue; n++; m.add(kinds[i % 3], chain(mT(x, y, z), mY(q() * 6), mS(0.8 + q() * 0.9))); } return m; };
    const poplar = () => { const m = new Mesh(); m.cyl([0, -0.2, 0], [0, 0.5, 0], 0.05, 0.04, 6, c3('#5b4633')); return m.lathe([[0.02, 0.3], [0.2, 0.6], [0.24, 1.1], [0.15, 1.7], [0.001, 2.15]], 10, c3('#49652f'), M.soft); };
    const POP = Array.from({ length: 13 }, (_, i) => { const a = 0.2 + i * 0.34; return on(TOWN[0] + Math.cos(a) * 7.6, TOWN[1] + Math.sin(a) * 6.9); }).filter((p) => p[1] > 0.5);

    /* ---------------- the hour: late afternoon, dusk while the pulse runs, night ---------------- */
    const hour = (t) => mix(mix(15.6, 17.2, seg(t, T.open, T.line)), 20.4, sm(seg(t, T.line, T.wide + 1.5)));
    const light = (t) => { const d = daylight(hour(t), { azimuth: 0.5, fog: 0.0035 }); return { ...d, cloud: 0.5, exposure: mix(1.05, 1.5, d.night), flash: 0.05 * Math.exp(-Math.max(0, t - T.town) * 6) * (t > T.town ? 1 : 0), focus: 0.8 * sm(seg(t, T.turn, T.turn + 2)) * (1 - sm(seg(t, T.line - 1, T.line + 0.5))) }; };

    const camera = F.camera([
      //  t        looks at        az   el  dist fov  shift
      [T.open, [0, 3, -4], -30, 6, 84, 34, 0, 0.02], [5.2, [0, 4, -7], -14, 8, 50, 34, 0, 0.04],
      [8.8, front(hubs[2]), 26, 5, 15, 34, 0.14, 0.06], [13.6, front(hubs[2]), 54, -3, 9.6, 34, 0.12, 0.06],
      [T.down, head, 34, 24, 17, 36, 0.06, 0.08], [T.town - 0.8, head, 12, 22, 14, 36, 0.06, 0.08],
      [T.town + 3, [TOWN[0], 1.4, TOWN[1]], -16, 21, 17.5, 36, 0.06, 0.06], [T.wide - 1, [TOWN[0], 1.4, TOWN[1]], -40, 16, 19, 36, 0.06, 0.06],
      [T.wide + 3.6, [3, 3.4, -1], -24, 11, 60, 36, 0, 0.06], [T.end + 8, [3, 3.4, -1], -14, 12, 64, 36, 0, 0.06],
    ], { sway: 0.0012, floor: (x, z) => Math.max(0, height(x, z)), clear: 1 });

    return {
      camera, light, far: 700, shadow: 70,
      meshes: { ground, sea: () => new Mesh().quad([-600, 0, -600], [600, 0, -600], [600, 0, 600], [-600, 0, 600], [0, -1, 0], c3('#1d5566'), M.water), tower, rotor, pylon, yard, village, windows, forest, poplar, ...Object.fromEntries(cables.map((c, i) => ['cable' + i, () => new Mesh().tube(c, 0.045, { n: 5, mat: M.flow })])), ...Object.fromEntries(wires.map((c, i) => ['wire' + i, () => new Mesh().tube(c, 0.022, { n: 5, mat: M.flow })])) },

      draw(t, put) {
        put('ground', undefined, { grain: 0.5 }); put('sea', undefined, { shadow: false }); put('village', undefined, { grain: 0.15 }); put('forest', undefined, { grain: 0.5 }); put('yard'); POLE.forEach((p) => put('pylon', chain(mT(...p), mY(0.35))));
        hubs.forEach((h, i) => { put('tower', mT(h[0], h[1] - TALL - 0.1, h[2])); put('rotor', chain(mT(...front(h)), mZ(-spin(t) * (1 + i * 0.013) + i * 0.7))); });
        POP.forEach((p) => put('poplar', mT(...p), { sway: 0.05 }));
        /* cables draw themselves behind the pulse; afterwards power keeps flowing as regular, quieter pulses */
        const flow = (L, u, t1) => (t < t1 ? { to: L * u, head: L * u, width: 1.6, power: 7 } : { head: ((t - t1) * 5) % (L + 6), width: 1.4, power: 2.4 });
        if (t > T.line) cables.forEach((c, i) => put('cable' + i, undefined, { tint: accent, glow: 1.1, shadow: false, flow: flow(c.L, reach(t), T.down) }));
        wires.forEach((c, i) => put('wire' + i, undefined, { tint: accent, glow: mix(0.04, 0.5, sm(seg(t, T.town, T.town + 1))), shadow: false, flow: t < T.down - 0.1 ? {} : { ...flow(c.L, run(t), T.town), to: 1e9 } }));
        houses.forEach((h, i) => { if (t > h.on) put('windows', at(h), { glow: 2.1 * eo(seg(t, h.on, h.on + 0.5)) * (0.75 + 0.25 * ((i * 7) % 5) / 4), shadow: false }); });
      },
      lamps(t) { const a = sm(seg(t, T.line, T.line + 0.4)) * (1 - sm(seg(t, T.town + 0.3, T.town + 1.4))), w = sm(seg(t, T.town + 0.8, T.town + 4)); return [[F.add(head(t), [0, 0.35, 0]), 1.6 * a, accent], [[TOWN[0] - 2, 2.6, TOWN[1] - 1], 2.6 * w, WARM], [[TOWN[0] + 2.6, 2.6, TOWN[1] + 2], 2.6 * w, WARM]]; },
      glows(t, glow) {
        const a = sm(seg(t, T.line, T.line + 0.4)) * (1 - sm(seg(t, T.town, T.town + 0.8))); if (a > 0) (t < T.down ? cables.map((c) => c.at(c.L * reach(t))) : wires.map((c) => c.at(c.L * run(t)))).forEach((p) => glow(p, 0.55, 1.1 * a, accent));
        const b = t - T.town; if (b > 0 && b < 1.5) glow(END, 1.6 + b, 1.6 * Math.exp(-b * 4), accent);
        houses.forEach((h) => { if (t > h.on) glow([h.x, height(h.x, h.z) + 0.4 * h.s, h.z], 0.95, 0.09 * eo(seg(t, h.on, h.on + 0.8)), WARM); });
        const n = light(t).night; if (n > 0.1) hubs.forEach((h, i) => glow([h[0], h[1] + 0.36, h[2] - 0.6], 0.5, 1.3 * n * Math.max(0, Math.sin(t * 2.6 + i * 0.4)) ** 6, [1, 0.12, 0.06]));
      },
      particles: F.particles((group, r) => {
        group(T.open, T.line + 2, (emit) => { for (let i = 0; i < 620; i++) { const x = (r() - 0.5) * 66, z = 34 - r() * 46, y = Math.max(0, height(x, z - 6)) + 1.2 + r() * 8; emit('streak', [x, y, z], T.open - 2 + r() * (T.line + 1), [0.6, 0.5 * (z < 4 ? 1 : 0), -7 - r() * 5], 1.2 + r() * 1.2, 0.026, 1.4 + r() * 1.6, { drag: 0.02, bright: 0.3 + r() * 0.4 }); } });
        group(T.town, T.town + 2, (emit) => { for (let i = 0; i < 46; i++) { const a = r() * 2 * PI, v = 0.8 + r() * 2.2; emit('spark', END, T.town + r() * 0.1, [Math.cos(a) * v, 1 + r() * 2.4, Math.sin(a) * v], 0.4 + r() * 0.7, 0.012, 0.008, { drag: 1, gravity: 4, color: [0.7, 0.9, 1] }); } });
        group(T.town - 6, T.end + 8, (emit) => { houses.forEach((h, i) => { if (i % 4) return; for (let k = 0; k < 26; k++) emit('smoke', [h.x, height(h.x, h.z) + 1.05 * h.s, h.z], T.town - 6 + k * 0.85 + r() * 0.5, [0.06, 0.32 + r() * 0.12, -0.22 - r() * 0.1], 3.4 + r(), 0.07, 0.42 + r() * 0.2, { drag: 0.2, bright: 0.42, color: [0.62, 0.6, 0.6] }); }); });
      }),

      hud(t, H) {
        H.title(1.2, T.turn - 0.4, 'The wind arrives', 'it crosses the sea and climbs the ridge');
        H.title(T.turn + 0.4, T.line - 0.5, 'It turns the blades', 'each rotor drives a generator in its nacelle');
        H.tag(T.turn + 2.6, T.line - 1.2, F.add(front(hubs[2]), [0, 0, 0.3]), 'Rotor', { dx: -130, dy: -90 }); H.tag(T.turn + 3.4, T.line - 1.2, F.add(hubs[2], [0, 0.2, -0.4]), 'Generator', { dx: 130, dy: -120 });
        H.title(T.line + 0.2, T.town - 0.3, 'Power runs downhill', 'cables carry it from the ridge to the village');
        H.title(T.town + 0.4, T.wide - 0.2, 'The village lights up', 'house after house, as evening falls'); H.tag(T.town + 0.5, T.town + 4.6, END, 'Transformer', { dx: -120, dy: -130 });
        H.title(T.wide + 0.6, T.end + 99, 'From wind to light', 'one continuous shot, drawn live and offline');
      },

      /* also returned for the sound script, which reads the same geometry */
      hubs: hubs.map(front), spin, head, houses, END, TOWN, height, hour,
    };
  },
});
