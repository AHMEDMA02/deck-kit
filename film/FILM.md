# 3D films

A film is one slide that plays a short 3D sequence: a single continuous camera shot, real light and shadow, captions, a soundtrack, and a player bar like a video's. It is drawn live by the graphics card (WebGL2), with no library and no network, so it works from a double-clicked `index.html`.

> **Only when asked.** Make a film only when the user asks for one in plain words: "a 3D scene", "a film", "a cinematic sequence", "like the wargame finale". Never add one on your own initiative, and never propose a drawn SVG scene (KIT.md section 10) as a film. A film takes far longer to make than any other slide, it adds a soundtrack file next to the deck, and it needs a decent graphics card in the room. If the request is vague ("make it more visual"), use DRAW.

Nothing here touches other decks. `build.mjs` embeds the engine only when the deck folder contains a **`film.js`**.

```
deck-kit/film/
  FILM.md           ← this file
  film.js           ← the engine (window.FILM): do not edit per deck
  film.css          ← player controls
  layout.js         ← the `film` layout
  frames.mjs        ← renders frames, a contact sheet, the poster, timings
  sound/            ← studio.mjs, dsp.mjs, read.mjs: sound tools, synced to the film
  example/          ← a complete three-slide deck: "From wind to light", 35 s, French and English
```

Open [example/index.html](example/index.html) to see it. The example shows how the engine is used. **Do not reuse its scene**: a film tells the story of its own talk.

## 1. Make one

1. Agree on the story first, in one line per act: what the audience sees, and what it understands at the end. Three to six acts, 5 to 10 s each, 30 to 60 s in total.
2. Write `<deck>/film.js` (section 2) and add the slide to `content.js`:
   ```js
   { layout: 'film', film: 'wind', title: 'From wind to light', notes: '…' }
   ```
   `film` is the name given to `FILM.define`. `title` is used by the overview and the presenter window; it is not drawn on the picture. Do not put a film on the first slide: it gets ready while the slide before it is on screen.
3. Build, then **look at it**:
   ```sh
   node deck-kit/build.mjs my-talk
   node deck-kit/film/frames.mjs my-talk --sheet 12 --out my-talk/review     # contact sheet: story, framing, light
   node deck-kit/film/frames.mjs my-talk --at 8.5,21 --out my-talk/review    # full-size frames: details, label collisions
   node deck-kit/film/frames.mjs my-talk --time                              # ms per frame, act by act: aim under 20
   node deck-kit/film/frames.mjs my-talk --poster                            # still picture for machines without WebGL2
   ```
   Expect several rounds. A frame where nothing is clearly the subject means the camera is wrong, not the model.
4. Add sound if wanted (section 6), then run the usual `tools/check.mjs`.

## 2. `film.js`

```js
FILM.define('demo', {
  title: 'A crate travels',                       // shown if WebGL2 is missing and there is no poster
  label: '3D film. A crate slides …',             // full description, for screen readers
  T: { open: 0, go: 3, stop: 7, end: 10 },        // storyboard in seconds; open and end are required
  acts: [['open', 'The depot'], ['go', 'The trip']], // marks and names on the player bar
  still: 9,                                       // frame used for print, overview, reduced motion (default: end)
  poster: 'assets/film-demo.jpg',                 // optional, written by frames.mjs --poster
  sound: 'assets/film-demo.js',                   // optional, written by the sound script

  make(F) {                                       // runs once; no DOM in here (the sound script runs it too)
    const { T, M, Mesh, c3, mT, smr, seg, mix } = F;
    const x = (t) => mix(-6, 6, smr(seg(t, T.go, T.stop)));        // where the crate is, at any time
    return {
      camera: F.camera([[0, [-6, 1, 0], -30, 14, 16, 34], [5, (t) => [x(t), 1, 0], 10, 10, 9, 34], [12, [6, 1, 0], 35, 12, 12, 34]]),
      light: () => F.daylight(16),
      meshes: {
        floor: () => new Mesh().box(0, -0.5, 0, 60, 1, 60, c3('#8a8f94')),
        crate: () => new Mesh().box(0, 0.5, 0, 1, 1, 1, c3('#b98d55')),
      },
      draw(t, put) { put('floor', undefined, { grain: 0.4 }); put('crate', mT(x(t), 0, 0)); },
      hud(t, H) { H.title(0.8, T.go, 'The depot', 'one crate, ready to leave'); H.tag(T.go, T.stop, [x(t), 1, 0], 'Crate'); },
    };
  },
});
```

**The one rule: everything is a function of `t`.** Never accumulate (`x += speed`), never call `Math.random()` or read a clock. Use `F.rng(seed)` for chance and `F.tempo` for anything that speeds up. That is what makes pausing, scrubbing, the presenter window and the sound work.

What `make(F)` returns:

| Field | Role |
|---|---|
| `camera(t)` | from `F.camera(keys)` (required) |
| `light(t)` | sun, sky, fog, grading (required) |
| `meshes` | `{ name: () => mesh }`, built one at a time before the film starts (required) |
| `draw(t, put)` | what is on screen: `put(name, matrix, options)` (required) |
| `lamps(t)` | `[[position, power, colour], …]`; the 4 strongest light the scene |
| `glows(t, glow)` | soft halos: `glow(position, size, power, colour)` |
| `particles` | from `F.particles(…)` |
| `hud(t, H)` | captions and labels |
| `far`, `shadow` | view distance (600) and radius covered by shadows (60), in world units |
| anything else | positions and speeds the sound script will want |

Units are yours; y is up. Keep the main subject between 1 and 100 units wide.

## 3. Toolkit (`F`)

- **Timing**: `seg(t, a, b)` 0→1 between two times · `sm` `smr` ease in and out · `eo` ease out · `win(t, a, b)` in, then out · `mix` `lerp3` `cl` · `tempo([[t, speed], …])` → `S(t)`: slow motion, freezes, rotors that spin up.
- **Meshes** `new Mesh()`: `box(x, y, z, w, h, d, colour, material)` · `cyl(p0, p1, r0, r1, sides, …)` (cones too) · `ball(p, r, …)` · `lathe([[radius, y], …], sides, …)` · `prism([[x, y], …], z0, z1, …)` · `hull(bottom, top, …)` · `tube(path, radius, { mat })` · `push(matrix…)` / `pop()` · `add(mesh, matrix)` bakes copies into one mesh. Shapes are convex; build the rest from several.
- **Ground**: `F.ground({ size, n, height: (x, z) => y, color: (x, z, y, normal) => rgb })`. Keep one `height` function and use it to stand objects on the ground too. `makeNoise(seed)` gives `noise` and `fbm`.
- **Paths**: `F.path([[x, y, z], …])` → `L`, `at(s)`, `dir(s)`; pass `false` for straight segments.
- **Matrices**: `mT` move · `mX mY mZ` rotate · `mS` scale · `mB(forward, up, position)` · `chain(a, b, c)` applies c first · `xf(matrix, point)`.
- **Colour**: `c3('#rrggbb')`. `F.pal.accent` is the pack's accent: use it for the one thing the film is about, so the film belongs to its deck.
- **Materials** `F.M`: `matte` · `gloss` (metal, paint, glass) · `soft` (leaves, cloth) · `water` (reflects the sky and the lamps) · `glow` (lit by itself) · `flow` (cables and routes, on `tube`).

`put` options: `tint` · `glow` (strength of `glow` and `flow`) · `fade` 0→1 dissolve · `reveal` (shown only below this height: things rise out of the ground; `edge: rgb` lights the rim) · `grain` surface texture · `sway` (material `soft`, for meshes standing at their own origin) · `shadow: false` · `flow: { to, head, width, power }` (drawn up to `to`, a pulse of light at `head`, in units along the path).

**Camera keys**: `[t, target, azimuth°, elevation°, distance, fov°, shiftX, shiftY]`. `target` is a point, or a function of `t` to follow something. Azimuth 0 looks from +z. `shiftX: 0.1` moves the subject right, to leave room for a label. Options: `sway` (0.001–0.002, hand-held), `shake(t)`, `floor(x, z)` (stay above the ground).

**Light**: `F.daylight(hour)` returns `sun sunC zenith horizon ambUp ambDown night fog`. Spread it and override: `{ ...F.daylight(18), fog: 0.006, exposure: 1.2, cloud: 0.5, focus: 0.8, flash: 0 }`. `focus` blurs what is nearer or farther than the target.

**Particles**: `F.particles((group, r) => group(t0, t1, (emit) => { for (…) emit(kind, where, when, velocity, life, size0, size1, { drag, gravity, bright, color }); }))`. Kinds: `smoke dust fire spark mote glow streak`. Use `r()` for chance.

**Text** `H`: `H.title(t0, t1, headline, line)` caption of an act, bottom left · `H.tag(t0, t1, point, label, { dx, dy, value })` label tied to the scene · `H.text(…)` and `H.x` (canvas context, 1920 × 1080) for the rest. Same word budget as any slide, at least 32 px. A figure on screen follows the facts rule: from the source, or marked as illustrative.

## 4. What makes it good

- **One shot, few keys.** The camera always moves, slowly, and arrives before the action starts. Two keys per act are enough. No cuts, no orbiting for its own sake.
- **One subject per act**, near the centre, brighter or sharper than the rest. If two things happen at once, separate them in time.
- **Leave time to read**: a caption stays at least 3 s; an event needs about 1 s of calm before it.
- **Let the light tell the time**: hour, fog and lamps change the mood for free.
- **Scale cues**: a door, a tree, a person. Without them everything looks like a toy.
- **Dense, then quiet**: bake many copies (`add`) for richness, then end on a wide, still view that holds. The last frame stays on screen while the speaker talks.

## 5. Second language

Film text goes through the deck's language file. In `content.fr.js`, next to `slides`:

```js
film: { 'The depot': 'Le dépôt', 'one crate, ready to leave': 'une caisse, prête à partir' },
```

The key is the exact text in `film.js`, including act names and `label`. A missing key stays in the first language: check with `frames.mjs --lang fr`.

## 6. Sound (optional)

Copy `example/sound.mjs` to `<deck>/sound.mjs`. It reads `film.js` outside the browser, so each sound comes from the picture: where the thing is, how fast it moves, how far the camera stands.

```js
const film = readFilm(HERE, 'demo'), { T, camera } = film;
const st = createStudio({ open: T.open, end: T.end, camera });
st.part('impact', () => { const q = st.place([6, 0, 0], T.stop); st.put(T.stop, st.thud(80, 0.2, 0.5), { g: 0.5 * q.g, pan: q.pan, rm: 0.3 }); });
st.master({ out: path.join(HERE, 'assets', 'film-demo.js'), key: T });
```

- `put(t, buffer, { g, pan, lp, rm, fd })` places a short sound; `run(t0, t1, control, generator)` makes a continuous one. `rm` sends to a room reverb, `fd` to open air.
- Ready-made: `tick glass beep ping thud clack clunk air` (short), `swoosh grains servo diesel rumble` (placed directly). Recordings: `createStudio({ samples: folder })`, then `take('name')`. Use only recordings whose licence allows it and list their origin.
- Music: `master({ music: file, levels: [[t, dB], …] })`; it ducks behind loud effects by itself.
- `node my-talk/sound.mjs --wav mix.wav` also writes the mix; `--solo wind,blades` keeps some parts only. Aim for about −16 to −20 LUFS overall (`ffmpeg -i mix.wav -af ebur128 -f null -`). Claude cannot hear: say so, and let the user judge.
- **Run the script again after changing `T`, the camera or a trajectory.** The player warns in the console when `T` has changed; it cannot detect the rest.

Needs `ffmpeg` with libopus when making the sound, never when presenting. Ship `assets/` with `index.html`.

## 7. Presenting

| Key | Action |
|---|---|
| Space | pause or play; once the film is over, next slide |
| Shift + ← / → | 5 s back or forward |
| M | mute or unmute |
| → | next slide, at any time |

Moving the mouse shows the bar; drag it like a video. The presenter window (**P**) follows and can pause or mute the room; it stays silent itself.

The film gets ready in the background during the previous slide and lowers its resolution by itself on a slow machine. Print, overview and reduced motion show the `still` frame. Phones play it without sound or controls. Without WebGL2 the slide shows the poster, or the title on a dark ground.
