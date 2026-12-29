# Deck Kit

A presentation engine with **theme packs**. A deck is two files, `config.js` and `content.js`. A **pack** is the visual world it is shown in: fonts, palette, stage, slide chrome, transitions and how much cursor theatre plays. The same content builds in any pack. Engine, layouts, motion, presenter window, notes, print and phone layout are shared and never edited per deck.

```
deck-kit/
  KIT.md        ← this file: everything needed to write a deck
  build.mjs     ← node deck-kit/build.mjs <deck>  →  <deck>/index.html
  themes/<id>/  ← one folder per pack: theme.json (settings) + theme.css (look)
  src/          ← engine, layouts, shared styles (do not edit per deck)
                  draw.js + styles.draw.css: the DRAW library for animated scenes (section 10)
  assets/fonts/ ← embedded at build time (only the chosen pack's fonts)
  example/      ← a deck using every layout (start by copying it)
  film/         ← 3D film engine, opt-in and only on request: guide in film/FILM.md (section 11)
  tools/        ← check, gallery, contrast, overflow audits (Playwright + Microsoft Edge),
                  terrain.py (elevation figure → recoloured map + hex mosaics)
```

---

## 1. Make a new deck

1. Copy `deck-kit/example/` to a new folder, for example `my-talk/`. Delete `my-talk/index.html`.
2. Edit `my-talk/config.js`: presenter, school, module, year, duration and `PACK` (section 3).
3. Rewrite `my-talk/content.js` (sections 4 to 6).
4. Build: `node deck-kit/build.mjs my-talk` (add `--packs all` to compare packs live with **K**).
5. Check: `node deck-kit/tools/check.mjs my-talk/index.html --shots my-talk/review`
6. Open `my-talk/index.html`. Press **F**, then **→**.

Optional files in `my-talk/assets/`: `logo.svg` (title slide), `qr.png` (questions slide), images referenced by `image`, `cover` or an aside. Missing files show a placeholder with the expected file name.

Optional `my-talk/data.js`: large generated data (for example terrain mosaics from `tools/terrain.py`), inlined before `content.js` so the content can use it.

Optional `my-talk/film.js`: 3D films, only when the user asks for one (section 11).

## 2. Theme packs

| Pack | World | Stage · mode | Transition | Fits |
|---|---|---|---|---|
| `canvas` | Square artboards on a dot-grid canvas; the camera flies between them; named cursors point at what is revealed | canvas · dark | camera flight | software, product, design, team projects, UX |
| `editorial` | A printed magazine: warm paper, light serif headlines, hairline rules, running heads, folios | slides · light | rise | history, law, humanities, policy, case studies, storytelling |
| `swiss` | International Typographic Style: one grotesque, huge tight headlines, numbered grid, one red; red section pages | slides · light | push; wipe between sections | engineering, business, strategy, economics, data, architecture |
| `signal` | Operations console: near-black, monospace headlines, phosphor accent, corner brackets, `~/section` status line, faint grid | slides · dark | fade; wipe between sections | cybersecurity, forensics, networks, systems, DevOps, CTF |
| `lab` | Research seminar: white page, book serif, accent band, author footer, "2. Methods" sections, progressive focus | slides · light | crossfade | research, thesis defence, medicine, science, maths, seminars |
| `poster` | Colour-blocked: every section re-tints the whole slide, condensed display type, giant numerals | slides · dark | push; wipe between sections | pitches, startups, student events, launches, general audiences |
| `tactical` | Night operations map: olive-black, brass accent, hex grid, condensed uppercase headlines, crop marks; radar ping, scan sweep and title uncover on every slide | slides · dark | rise; wipe between sections | wargaming, defence, military planning, simulation, GIS, strategy |
| `medal` | The MEDAL_vs_goldMEDAL PowerPoint look kept as is: white slides, Calibri, small spaced teal kicker (`<div class="mk">`) over a bold navy title, pale teal cards, navy slides with `tone: 'navy'`; theme colours as `--m-tx1 --m-tx2 --m-bg2 --m-accent1…6`. Light only | slides · light | fade | decks rebuilt from that PowerPoint (`medal-vs-goldmedal/`) |
| `uddi` | The 'UDDI and Cloud-Native Service Discovery' PowerPoint look kept as is: paper + navy slides (`tone: 'navy'`), Space Grotesk / Inter / JetBrains Mono, blue and orange icon tiles, white cards, code pills; scenes are HTML in a 1920×1080 foreignObject (helpers at the top of `uddi-service-discovery/content.js`); pack motion `u-wipe u-wipel u-wiped u-out`. Light only | slides · light | fade | decks rebuilt from that PowerPoint (`uddi-service-discovery/`) |

`node deck-kit/build.mjs --list` prints them. Each pack sets its own fonts, default light/dark mode, hues, transitions and cursor mode; `config.js` can override any of these.

**Stages.** `canvas` keeps the original flying camera. Every other pack uses the *slides* stage: the slide fills the screen, the camera cuts, the slides themselves move (fade, rise, push, wipe), and the HUD hides after 2 seconds without mouse movement.

**Cursors.** `off` (default in every slides pack): no cursors, no boxes, no comment pins. `point` (default in `canvas`): one named cursor glides to the item just revealed and stops, with no drawn selection box. `full`: the original choreography with drawn selection boxes and idle drift. Set `CURSORS` in config or `?cursors=` in the URL.

**Focus.** On build-up slides the item just revealed is marked by the pack: a red numeral (swiss), an accent bar (signal), the others receding (lab, editorial), an inverted card (poster).

## 3. `config.js`

```js
window.CONFIG = {
  PACK: 'editorial',           // canvas | editorial | swiss | signal | lab | poster | tactical
  LANGUAGE: 'en',              // must match DECK.lang or a content.<lang>.js file; ?lang=fr overrides
  PRESENTER: 'MESSAOUD Fares Yacine',
  SCHOOL: 'École Militaire Polytechnique',
  MODULE: 'Course name',       // empty values are left out of the title slide
  DATE: '2026',
  DURATION_MIN: 30,            // 20 or less skips slides marked optional: true; ?duration=20
  CURSOR_NAMES: ['Khaled · Design', 'Fares · Dev', 'Saadi · PM', 'Claude · Agent'], // only when cursors are on
  // Optional overrides (leave out to use the pack's defaults):
  // DEFAULT_THEME: 'light',   // 'dark' | 'light'; T toggles; ?theme=light
  // CURSORS: 'off',           // 'off' | 'point' | 'full'; ?cursors=
  // THEME: { neutralHue: 70, neutralTint: 1.6, accentHue: 28, peopleHues: [250, 160, 320, 100] },
};
```

### Hues (optional fine-tuning)

Lightness and chroma are fixed by the kit, so **any hue (0–360) keeps WCAG AA** in both modes. Override only the hues that should follow the subject:

| Key | What it colours |
|---|---|
| `neutralHue` | temperature of backgrounds and greys (in `poster`, the starting hue of the section colours) |
| `neutralTint` | 0 pure grey, 1 default, 2 clearly tinted |
| `accentHue` | the one accent: focus, numerals, rules, progress, highlighted code |
| `peopleHues` | the four cursor colours (designer, developer, PM, agent), at least 50° apart |

Accent starting points: blue 252 software · green 145–150 biology, environment · teal 190 health · amber 40–75 history, economy · red 25–28 security, law, alerts · violet 290 AI, research.

## 4. `content.js`

```js
window.DECK = {
  title: 'Talk title',          // browser tab and running head
  lang: 'en',
  sections: ['Opening', 'Context', 'Core idea', 'Limits', 'Conclusion'], // index 0 = opening (no number)
  slides: [ /* one object per slide, in order */ ],
  appendix: [ /* backup slides, reached from the overview or #/A1 */ ],
  ui: { /* optional: override any interface string */ },
};
```

Fields every slide understands:

| Field | Meaning |
|---|---|
| `layout` | one of the layouts below (required) |
| `section` | index in `sections`; set it on the first slide of a section, later slides inherit it |
| `title`, `lead` | slide title (one line, ≤ 7 words) and an optional one-sentence lead. `**bold**` in a title takes the accent (italic in `editorial`) |
| `notes` | speaker notes. `\n\n` new paragraph, `\n` line break |
| `optional: true` | skipped when DURATION_MIN ≤ 20 |
| `reveal: false` | list layouts show everything at once instead of one item per → |
| `takeaway` | one closing sentence at the bottom (its own final step when revealing) |
| `transition` | override the pack's transition into this slide: `fade`, `rise`, `push`, `wipe`, `cut` |
| `chrome: false` | no running head or folio on this slide |
| `comment` | a comment pin (cursors on only): `'text'` or `{ text, who: 'pm', step: 1, on: 'title' \| index }` |
| `focus` | index of the item a cursor points at when the slide does not reveal step by step |
| `cast: false` | no cursors on this slide; `cast: ['dev']` restricts who acts |
| `agent: true` | the AI agent cursor appears (only on slides about AI or agents) |
| `label` | text of the small frame label (canvas and overview) |

Inline formatting in any string: `**bold**`, `*italic*`, `` `code` ``. Straight apostrophes become curly, French spacing is automatic. Do not type quotation marks around `quote` text: packs draw them.

## 5. Layout catalogue

Steps: each → reveals the next item. Limits are what fits at 1080p with text ≥ 18 px.

| Layout | Fields | Steps | Limits |
|---|---|---|---|
| `title` | `title`, `title2`, `subtitle`, `comment`, `logo` (path or `false`) | none | title ≤ 14 chars for full size; title2 ≤ 30 |
| `agenda` | `title`, `hint`, `focus` (section number to highlight), `focusTag` | none; rows from `sections`, clicking jumps | ≤ 9 sections |
| `section` | `title`, `line`, `concepts: [{title, text}]`, `model`, `art` | none; the section number and up to 3–4 concepts show | title ≤ 16 chars |
| `statement` | `text`, `by` | none | one sentence, ≤ 20 words; `**bold**` part takes the accent |
| `cover` | `src`, `placeholder`, `title`, `lead`, `credit` | none | a full-bleed photo; title ≤ 6 words |
| `bullets` | `points: [string]`, `aside`, `takeaway` | one per point | ≤ 5 points, ≤ 12 words each |
| `cards` | `cards: [{icon, title, text, tag, who}]`, `takeaway` | one per card | 2–6 cards, text ≤ 15 words |
| `split` | `left`/`right`: `{title, icon, tone: 'ok'\|'bad', text, points[], who}`, `vs` | left, then right | ≤ 4 points per side |
| `stats` | `stats: [{value, prefix, suffix, decimals, label, source}]`, `takeaway` | none; numbers count up | 2–4; `value` number counts up, string stays |
| `timeline` | `events: [{when, title, text}]` | one per event | 3–12 events |
| `compare` | `head: [..]`, `rows: [[..]]`, `highlight` (column index), `takeaway` | one per row | 2–4 columns, ≤ 7 rows |
| `process` | `nodes: [{icon, title, text, who}]`, `note`, `noteIcon` | one per node | 3–6 nodes |
| `matrix` | `axes: {cols: [a, b], rows: [a, b], rowNotes: [a, b]}`, `cells: [TL, TR, BL, BR]` | one per cell | ≤ 5 chips per cell |
| `code` | `code`, `lang`, `file`, `highlights: [[lines]...]`, `points: [..]` | one per highlight | ≤ 15 lines, ≤ 60 chars per line |
| `quote` | `quote`, `by`, `role` | none | ≤ 25 words, no quotation marks |
| `image` | `src`, `placeholder`, `points: [..]`, `caption` | none | ≤ 4 points |
| `takeaways` | `items: [{title, text}]` | one per item | 3–4 items |
| `questions` | `title`, `sources: [..]`, `sourcesTitle`, `qr` | none | ≤ 12 short sources |
| `qa` | `q`, `a`, `points` | none (use in `appendix`) | answer ≤ 60 words |
| `film` | `film` (name given to `FILM.define`), `title` | none; plays like a video | **only on request**, needs `film.js` (section 11) |
| `custom` | `title`, `html`, `steps` | `steps: N` makes it a build-up: in `html`, `data-step="k"` shows from step k, `data-step-out="k"` hides from step k (nest them for an item that enters and leaves) | raw HTML; for drawn, animated scenes use DRAW (section 10) |

`aside` (bullets only), placed to the right: `{type: 'code', file, lang, code}`, `{type: 'image', src, placeholder}`, `{type: 'quote', text, by}`, `{type: 'stat', value, label, source}`, `{type: 'list', title, icon, items: [..]}`, `{type: 'html', html}`.

Code languages: `ts`, `tsx`, `js`, `json`, `bash`, `html`, `css`.

Icons (Phosphor, by name): arrow-right arrow-left arrows-left-right arrows-clockwise arrows-merge check check-circle x warning warning-circle lock-simple lock-simple-open eye pencil-simple note-pencil robot sparkle magic-wand git-branch git-merge git-commit git-pull-request git-diff wifi-high wifi-slash hard-drives database cloud cloud-check cloud-slash browser browsers app-window desktop laptop code brackets-curly terminal-window file file-code plug plugs-connected play pause clock timer users user users-three share-network link-simple package bell magnifying-glass ruler diamond diamonds-four rows columns sliders-horizontal palette flow-arrow shield-check cube cpu graphics-card sun moon note chat-circle chat-teardrop chat-circle-dots chat-centered-text question presentation chalkboard-simple megaphone film-strip puzzle-piece upload-simple tag seal-check keyboard graduation-cap list-checks list lightning hash stack frame-corners selection cursor-click hand-pointing broadcast swap path vector-two polygon triangle queue text-t square circle crosshair target globe-simple at book-open layout chart-line-up folder-simple qr-code image rocket clipboard-text flag paper-plane-tilt copy gear-six storefront map-trifold car translate pencil-ruler. (`editorial` and `swiss` hide card icons by design.)

## 6. Writing rules

- About 40 words on screen per slide outside tables and code; detail goes in `notes`.
- Bullets: ≤ 5 per slide, ≤ 12 words each, no full stops. Titles: ≤ 7 words.
- One idea per step. Prefer `cards`, `process`, `compare`, `matrix` or `timeline` over long bullet lists.
- Show, do not tell: when an idea is a mechanism, a place, a comparison of behaviours, a change of state or a structure, draw it as an animated scene (section 10) instead of describing it. Labels and captions in a drawing follow the same word budget.
- Numbers always with their date or source (`source` on stats).
- Facts only from the brief. A fact you add gets `TODO-VERIFY` in that slide's notes. Never invent statistics, dates, prices or photo credits.
- No eyebrow labels above titles, no emoji, no em-dash decoration.
- `title` first, one `agenda`, one `section` per major part, `takeaways` then `questions` last.

## 7. Second language (optional)

Add `my-talk/content.fr.js` (any two-letter code). It overrides the main content slide by slide, field by field; anything missing falls back:

```js
window.DECK_I18N = window.DECK_I18N || {};
window.DECK_I18N.fr = {
  sections: ['Ouverture', 'Contexte', …],
  slides: [ { subtitle: '…' }, {}, { title: '…', points: ['…', '…'] } ],   // same order as DECK.slides
};
```

**L** switches language and `?lang=fr` opens it directly.

## 8. Presenting (same in every pack)

→ ↓ Space PgDn, wheel down or swipe left: next step. ← ↑ PgUp, wheel up or swipe right: previous. Home/End. **O** overview, **S** notes, **P** presenter window (synced, timer, next slide), **F** fullscreen, **T** light/dark, **G** dot grid (canvas), **L** language, **K** next pack (when built with `--packs all`), **1–9** sections, **?** help. `#/12/2` opens slide 12 at step 2, `#/A1` the first backup slide. Ctrl+P prints one slide per page; `?handout` adds the notes. Phones get a vertical layout with every step shown. Reduced motion turns every transition into a short crossfade.

## 9. Checking and extending

| Command | What it checks |
|---|---|
| `node deck-kit/tools/check.mjs <deck>/index.html --shots <dir>` | keys, wheel, swipe, presenter sync, short variant, language, print page count, phone layout, no errors, offline; saves every slide |
| `node deck-kit/tools/gallery.mjs <deck>/index.html <dir> [--packs a,b]` | one screenshot per slide per pack (build with `--packs all` first) |
| `node deck-kit/tools/contrast2.mjs <deck>/index.html dark\|light [pack]` | text under WCAG AA on rendered pixels (the giant `poster` section numerals are decorative and expected) |
| `node deck-kit/tools/widest.mjs <deck>/index.html [packs]` | anything wider than a 390 px phone |
| `node deck-kit/tools/fontaudit.mjs <deck>/index.html 1920 1080 17.95` | text smaller than 18 px at 1080p |
| `node deck-kit/tools/clipaudit.mjs <deck>/index.html` | text cut off or spilling out of its box |

Fix problems in the content (shorter text, fewer items, another layout), not in the kit.

**Custom slides.** `layout: 'custom'` with `html` (for drawings and animation, use DRAW: section 10). Use the kit's classes so every pack restyles it: `ft`, `lead`, `body`, `small`, `label`, `panel`, `chip`, `tag`, `code`, `ph`, `L-mini`, and `data-enter` / `data-step="k"`. Colours only as `var(--ink)`, `var(--ink-2)`, `var(--sel)` and so on.

**A new pack.** Copy `themes/swiss/` to `themes/<id>/`, edit `theme.json` (`stage`, `mode`, `cursors`, `folio` (`"plain"` shows `7 / 16` instead of `07 / 16`), `transition` as a string or `{slide, section}`, `timing`, `hues`, `retint`, `fonts` from `assets/fonts/`) and scope every rule in `theme.css` under `[data-pack="<id>"]`. Hooks: `.chrome` spans (`ch-deck`, `ch-sec` with `ch-sec-n` / `ch-sec-name` / `ch-slug`, `ch-who`, `ch-n` / `ch-total`), `.frame[data-layout=…]`, `.frame[data-sec]` and `--sec`, `.has-focus` / `.is-focus`, `.L-sec-num`, `.L-sec-concepts`. Then run `gallery`, `contrast2` (both modes), `widest` and `check`.

**A new layout** goes in `src/layouts.js` with `defLayout(name, { render, steps, targets, items })` and base styles in `src/styles.layouts.css`; check it in every pack with `gallery`.

Motion budget for anything new: UI responses ≤ 300 ms with `var(--ease-out)`; slide transitions and build-ups 260–720 ms; transform, opacity and clip-path only; never `scale(0)`; no animation on keyboard-triggered chrome; nothing loops.

## 10. Drawn scenes and animation (DRAW)

Text that describes a mechanism, a place, a comparison or a change of state is usually clearer as a picture that builds itself in front of the room. `src/draw.js` exposes `window.DRAW` to `content.js` (it loads first); `src/styles.draw.css` styles and animates what it draws in every pack. A drawn slide is a `custom` slide whose `html` is one SVG:

```js
{
  layout: 'custom',
  title: 'From raw data to cells',
  html: (() => {
    const { svg, T, d, mosaic, P } = window.DRAW;
    return svg(600, `
      ${T(0, 30, 'tk s', 'Raw', 100)}
      ${mosaic(TERRAIN.sq, 0, 50, 540, 540, 22, { sweep: [600, 1400] })}
      ${P.arrow(580, 300, 700, 300, 1800)}
      <g class="a-pop" ${d(2100)}>${P.unit(800, 300, 60, 'inf', 'ally')}</g>
      ${T(760, 420, 'tn', '1 620', 2400)}`);
  })(),
  notes: '…',
}
```

The example deck has one (slide 19, "Draw the idea, do not write it").

### The motion contract
- **Final state by default.** Draw every element where it ends. Print, the overview, phones, `?handout` and reduced motion show this picture.
- **The slide replays it.** On arrival (`.is-current`) each element with a motion class plays once, after its delay. Before that (`.is-incoming`), entering elements are hidden. Leaving and coming back replays the scene.
- **One class, one delay.** `class="a-up"` and `style="--d:900ms"` (or `${d(900)}`). Optional `--t` sets the duration.

| Class | Motion | Typical use |
|---|---|---|
| `a-up` `a-left` `a-right` | rise / slide in with fade (ease-out, 560–620 ms) | text, groups, cards |
| `a-fade` | fade in | backgrounds, overlays, mosaic hexes |
| `a-pop` | grows from 0.4 with a slight overshoot | markers, icons, units, nodes |
| `a-draw` | stroke draws itself (add `pathLength="100"`) | arrows, routes, outlines, leader lines |
| `a-grow` / `a-growx` | scales up from the bottom / the left | bars, gauges |
| `a-flash` | flashes, rests at `--o` (default 0.16) | a search wave; an explosion with `--o:0` |
| `a-spend` / `a-hide` | full → 0.2 / → 0.35 | consumed resources / concealed unit |
| `a-w` | full → `--w` | weights, coverage, partial membership |
| `a-drain` | bar 1 → 0.28 | time or fuel running out |
| `a-spin` | rotates to `--r` around its `transform-origin` | clock hand |
| `a-needle` | swings high, then settles | a gauge reading |
| `a-scan` | line sweeps across `--x` | reveal of a map (added by `mosaic` with `sweep`) |
| `DRAW.run(pts, times)` | moves through points (linear) | a unit on a route, a packet on a link, a race |

Timing: setting 0–600 ms, actors 600–2500 ms, result 2500–4500 ms; stagger siblings 40–160 ms; finish within ~5 s (journeys and races up to ~9 s). Only transform, opacity and stroke offsets animate; never `scale(0)`; nothing loops.

### API (`window.DRAW`)

| Function | Returns |
|---|---|
| `svg(h, body, cls?)` | the scene: `<div class="wz"><svg viewBox="0 0 1680 h">`. Keep `h` ≤ 660 (≤ 560 with a `lead`) |
| `T(x, y, cls, text, ms?, anim?)` | `<text>`; classes `tk` label · `th` heading · `ts` caption · `tn` big number · `tc` code, plus `s` (accent), `mid` / `end` (anchor). `anim` defaults to `a-up`; `false` for none |
| `d(ms, extra?)` | `style="--d:…ms;extra"` |
| `hexPts(cx, cy, s)` | flat-top hexagon points |
| `cen(c, r, s)` / `lattice(W, H, s, fn)` | hex centre / every hex covering a box, `fn(x, y, k, c, r)` |
| `hexLine([c, r], [c, r])` | cells on a straight hex line |
| `iso(x, y, k?)` | `matrix(…)` for an isometric slab: `<g transform="${iso(690, 330)}">` |
| `mosaic(colors, x, y, W, H, s, opt)` | hexes filling a box. `colors`: a terrain string or `(k, x, y) => css`. `opt.sweep: [delay, dur]`, `opt.under` (markup under the hexes), `opt.gap`, `opt.each` |
| `run(pts, times)` | class that moves an element through `pts` (offsets) at `times` (ms); use with `${d(delay, '--t:' + total + 'ms')}`; rests on the last point |
| `ramp`, `rampAt(t)` | the terrain ramp (low → high) |
| `addCSS(text)` | adds scene-specific CSS once |

Pictograms `P.*`: `unit(x, y, w, kind, side)` with kind `inf arm art aa log wheel track` and side `ally` (rectangle) or `foe` (diamond) · `check` `cross` `dash` (✓ ✗ –) · `arrow(x1, y1, x2, y2, ms)` (draws itself, any angle) · `tree` `house` `eye` `lock` `bolt` `truck` `crate` `clock(x, y, s, ms)` `missile` `flag` `person` `doc` `gear` `db`.

Shape classes (all from pack tokens): `box` `rule` `track` `fill sel|foe` `chip` `chip on` `hx-cell` `hx-cell on` `hx-me` `hx-out` `plan` (accent route) `lead` (leader line) `pt ally|foe|sel` `txl` (text-line placeholder); land cover variables `--lc-grass --lc-forest --lc-built --lc-water --lc-road`. Ally and foe use the pack's `--ally` / `--foe` when it defines them (tactical) and neutral defaults elsewhere.

### Terrain from a figure
```bash
python tools/terrain.py figure.png my-talk/assets --mode legend --legend 1060:1075:72:831:7376:3856 \
  --crop 60:0:910:850 --mosaic sq=540,540,22 --mosaic wide=640,427,30
cp my-talk/assets/terrain.js my-talk/data.js
```
A grayscale DEM needs no `--legend`. Outputs: `terrain.jpg` (hillshaded, recoloured), `terrain-px.png` (pixelated, for a "raw raster" look with `style="image-rendering:pixelated"`) and `terrain.js` (`window.TERRAIN`, one colour per hex in `lattice` order). Draw a mosaic with exactly the `W, H, s` it was computed for (scale its group if needed). Needs Python 3, numpy and Pillow.

### Checking a drawn slide
`gallery.mjs` shows the final state; `shot.mjs` with `{"hash":"#/<n-1>","keys":["ArrowRight"],"keyDelay":0,"wait":1800}` captures it mid-animation. Check both themes; fix collisions, items outside their boxes and values that disagree with the source.

## 11. 3D films (opt-in, only on request)

A `film` slide plays a short 3D sequence drawn live with WebGL2: one continuous camera shot, real light and shadow, captions, a synced soundtrack and a video-style player bar, offline like everything else.

**Use it only when the user asks for a 3D scene, a film or a cinematic sequence.** Do not add or suggest one otherwise: an animated drawing (section 10) explains most ideas better, in a fraction of the time. When it is asked for, read [film/FILM.md](film/FILM.md) first; it is the full guide. In short:

1. Put a `film.js` in the deck folder with `FILM.define('name', { T, acts, make })`, and a slide `{ layout: 'film', film: 'name', title: '…' }` in `content.js` (never the first slide).
2. Write every position as a function of the film time `t`; nothing accumulates, nothing is random without a seed.
3. Build, then look at frames: `node deck-kit/film/frames.mjs my-talk --sheet 12 --out my-talk/review`, `--time` for speed, `--poster` for the still picture.
4. Optional sound: copy `film/example/sound.mjs`, which reads the film's own geometry and camera.

The engine is embedded only in decks that have a `film.js`. `film/example/` is a complete small deck to learn from, not a scene to reuse.
