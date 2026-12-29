---
name: deck-studio
description: Build a complete presentation (offline HTML deck with presenter window, notes, print to PDF and phone layout) from a brief, notes, a PDF or a topic, in one of seven designed theme packs chosen to fit the content (canvas, editorial, swiss, signal, lab, poster, tactical), with drawn, animated SVG scenes in place of text wherever a picture explains better. The slide count, layouts, colours, images, drawings and motion are derived from the content. Use when the user asks for a presentation, slides, a deck, a talk, a soutenance or exposé, or wants to turn a document into slides, restyle a deck, make slides less text-heavy (replace text with figures, drawings, animations), or make a new theme pack. Not for .pptx files (use pptx) unless the user explicitly wants PowerPoint.
---

# Deck Studio

You write **content**; the kit renders it. A deck is a folder with `config.js` and `content.js`. The kit lives next to this file in `kit/` (engine, 20 layouts, 7 theme packs, the DRAW library for animated scenes, fonts, audits, and an opt-in 3D film engine). Never edit `kit/src/` or `kit/themes/` for a single talk.

`KIT` below means the absolute path of the `kit/` folder beside this SKILL.md. Read `KIT/KIT.md` once before writing: it holds the field reference for every layout and, in section 10, the DRAW API and motion classes for drawn scenes. Do not read `KIT/src/` (except `src/draw.js` if you need a pictogram's exact signature).

The design rules of Impeccable, design-taste and Emil Kowalski's motion work are already built into the packs (type scale, contrast at any hue, ease-out curves, transform/opacity only, no loops, reduced motion). A content-only deck does not need those skills again. The same rules are built into the drawn-scene motion classes (`styles.draw.css`), so drawn scenes do not need them either. Use them only when creating a new pack, layout or pictogram family, or when the user asks for them.

## Workflow

Work without asking questions unless the source is missing entirely. List your decisions at the end.

### 1. Read the source and pin the frame
- Read everything given (brief, notes, PDF, outline). For a PDF, extract its text, and its figures when they would serve as slide images (save them under `<deck>/assets/`).
- Pin down: topic, audience (jury, class, executives, general public), language (fr/en; add `content.<lang>.js` if both are wanted), duration (default 20 min if unstated), presenter names, school, date.

### 2. Plan the slides from the content (the count is an outcome, not a target)
1. **Inventory** the source: list every distinct idea worth a slide: a claim, a concept, a mechanism, a comparison, a set of numbers, a timeline, a demo, a case. Merge duplicates. Drop what the audience does not need.
2. **Group** the ideas into 3–6 parts. These become `sections`.
3. **Match each idea to the layout its shape calls for**: steps → `process`; A vs B → `split` or `compare`; dates → `timeline`; 2–4 numbers → `stats`; parallel items → `cards`; 2 axes → `matrix`; code → `code`; a figure or screenshot → `image`; one strong sentence → `statement` or `quote`; a photo that sets a scene → `cover`; leftovers → `bullets` (last resort).
4. **Check the time budget.** Speaking time per slide: ~60–90 s for dense technical slides, ~40–60 s for pitches and general audiences, plus ~15 s per build-up step. `budget = duration × 60 / average seconds`.
   - Fewer ideas than budget: keep the smaller count and write richer notes. Never pad with filler slides.
   - More ideas than budget: merge neighbours, move detail to notes, mark the least essential `optional: true` (dropped by `?duration=20`), push backup material to `appendix` as `qa` slides.
5. **Frame**: `title` first; `agenda` when there are 3+ parts; a `section` slide per part that has 3+ slides; `takeaways` then `questions` last.
6. **Rhythm**: never more than two slides of the same layout in a row; after 5–7 dense slides insert a `statement`, `quote` or `cover`; put the strongest image or number early.
7. **Draw instead of write.** For every slide, ask whether a picture would explain it better than words. Draw it as a `custom` slide with DRAW (KIT.md section 10) when the idea is:
   - a **mechanism or flow** (data in → transformation → result): pictograms joined by self-drawing arrows, packets moving along them;
   - **spatial** (a map, a grid, terrain, coverage, a route): a hex or square grid, a mosaic of a real raster (`tools/terrain.py`), a unit following a path;
   - a **comparison of behaviours** (who is faster, what costs more): a race, bars that grow, gauges, before/after;
   - a **resource or state change** (consumed, hidden, destroyed, locked): items that dim (`a-spend`), conceal (`a-hide`), lock, burst;
   - a **structure** (layers, static vs dynamic, architecture): isometric slabs (`DRAW.iso`), stacked layers;
   - a **choice** (dilemma, decision): a branching tree with ✓ / ✗ outcomes.
   Keep stock layouts for lists of opinions, quotes, agendas, sections, code and anything the source states only as text. Aim for roughly a third to a half of content slides drawn in a technical talk; never draw a figure the source already provides (use `image` with the extracted figure instead).

Typical results: 10 min → 8–14 slides, 20 min → 14–24, 30 min → 22–34, but follow the content.

### 3. Choose the pack from the content

| If the talk is mainly about… | Pack | Why |
|---|---|---|
| software, product, UX, design tools, team or student projects, collaboration | `canvas` | design-file metaphor, flying camera, cursors that point |
| security, forensics, networks, systems, cloud, DevOps, CTF, incident analysis | `signal` | console, monospace, status line, phosphor accent |
| research results, thesis or PFE defence, medicine, biology, physics, maths, literature review | `lab` | book serif, figures and captions, author footer, progressive focus |
| history, law, politics, ethics, humanities, journalism, a case study told as a story | `editorial` | magazine page, serif headlines, rules, folios |
| engineering, business, strategy, management, economics, data, architecture | `swiss` | strict grid, numbered points, red section pages |
| pitch, startup, launch, event, sport, culture, motivation, mixed or general audience | `poster` | colour-blocked sections, condensed display type |
| wargaming, defence, military planning, simulation, GIS, terrain analysis | `tactical` | night ops map, hex grid, brass accent, scan and ping motion |

Tie-breakers: the audience beats the topic (a security talk for a general audience → `poster`; a business topic in a research seminar → `lab`). Formal jury or academic defence → `lab`, `swiss` or `editorial`. Live demo of an app → `canvas`. The user naming a pack always wins.

Then tune only what the subject asks for in `config.js`:
- `THEME.accentHue` to match the subject (blue 252 software, green 145 biology or environment, teal 190 health, amber 40–75 history or economy, red 25 security or law, violet 290 AI). Any hue stays AA.
- `DEFAULT_THEME` only when the room calls for it (bright room or projector → `light`).
- `CURSORS: 'point'` only in `canvas`, and only when cursors add meaning (collaboration, design tools, agents). Default elsewhere is `off`.

### 4. Write the deck
- Create `<deck>/` next to the source (short kebab-case name). Copy `KIT/example/config.js` and `KIT/example/content.js` as starting points; rewrite both. Set `PACK` in config.
- Follow the writing rules in KIT.md section 6: ≤ 40 words on screen, ≤ 7-word titles, ≤ 5 bullets of ≤ 12 words, numbers with source and date, no emoji, no eyebrows, no quotation marks inside `quote`.
- Facts come only from the source. Anything you add gets `TODO-VERIFY` in that slide's notes. Never invent statistics, dates, quotes, photo credits or images.
- Images: use the user's files or figures extracted from their documents. If a slide needs a picture you do not have, keep the layout with its `placeholder` text naming the file to add (for example `Photo: assets/lab-bench.jpg`) and say so in your report.
- Notes: write what the speaker says, 40–120 words per slide, in the deck language.
- Drawn scenes (KIT.md section 10):
  - One `svg(h, …)` per slide, 1680 wide, `h` ≤ 660 (≤ 560 when the slide has a `lead`). Text renders at ≥ 18 px in every pack (`tk` labels are 20 px in scene units because narrower packs scale the scene down): `tk` labels, `th` short headings, `ts` one-line captions, `tn` one big number, `tc` code. Same word budget as other slides: labels and captions, not paragraphs.
  - Draw every element in its **final** state and give it a motion class and a delay (`d(ms)`). Choreograph like a sentence: setting first (≈ 0–600 ms), then the actors (600–2500 ms), then the result or number (2500–4500 ms). Stagger siblings 40–160 ms. A scene should be complete within ~5 s (races and journeys up to ~9 s). Nothing loops.
  - Values shown in a drawing obey the facts rule: numbers, costs and proportions come from the source; illustrative examples are labelled as such on screen ("exemple", "illustratif") and in the notes.
  - Colours only through classes (pack tokens). Ally/foe, check/cross, accent: `ally`, `foe`, `sel`. Terrain colours come from `DRAW.ramp` or a terrain mosaic.
  - Large generated data (terrain mosaics) goes in `<deck>/data.js`, not in content.js.

### 5. Build, check, look, fix
```bash
node "KIT/build.mjs" <deck>                          # chosen pack only
node "KIT/build.mjs" <deck> --packs all              # also lets the user press K to compare packs
node "KIT/tools/check.mjs" <deck>/index.html --shots <deck>/review
node "KIT/tools/gallery.mjs" <deck>/index.html <deck>/review --packs <pack>
node "KIT/tools/widest.mjs" <deck>/index.html <pack>
```
Look at every review screenshot. Fix crowding, overflow, orphaned single words, empty-looking slides and repeated layouts by editing **content** (shorter text, another layout, split or merge slides), then rebuild.

For drawn scenes, the gallery shows the final state (reduced motion). Also check the motion: capture a few mid-animation frames with `node "KIT/tools/shot.mjs" <deck>/index.html <dir> spec.json`, where each entry opens the previous slide and presses → (`{"name":"s09","hash":"#/8","keys":["ArrowRight"],"keyDelay":0,"wait":1800}`). Look for labels colliding with drawings, items drawn outside their box, paths crossing what they should avoid, numbers that do not match the bars, and anything invisible in the light theme (`--theme light`). Final build: `--packs all` unless the user asked for a single pack (the deck opens in the chosen pack either way).

Tools need Node 18+ and Microsoft Edge (Playwright `channel: 'msedge'`). `KIT/tools/node_modules` is included.

### 6. Report
Give the path to `<deck>/index.html` and a short list: pack and why, hue changes, slide count and how it follows the content and duration, sections, which slides are drawn scenes and what each shows, images used or still missing, illustrative values in drawings, `TODO-VERIFY` items, and keys to remember (F fullscreen, S notes, P presenter window, K compare packs).

## Terrain and figures for drawings
For a map, DEM or raster figure, `python "KIT/tools/terrain.py" <figure> <deck>/assets …` decodes it (grayscale, or a coloured figure through its colour bar), recolours it with a pack-friendly ramp, and writes a hillshaded image, a pixelated "raw" raster and hex mosaics for `DRAW.mosaic`. Copy the generated `terrain.js` to `<deck>/data.js`. Needs Python 3 with numpy and Pillow; run `--help` for options.

## 3D films: only when the user asks
The kit can play a 3D film on a slide (WebGL2, offline, with sound). Make one **only** when the user asks for it in their own words: a 3D scene, a film, a cinematic sequence. Do not add one, offer one or pick it in step 2 ("Draw instead of write" means DRAW). When asked:
1. Read `KIT/film/FILM.md` in full, then `KIT/film/example/film.js` for how it is written. Invent a scene for this talk; never reuse the example's island, turbines or village.
2. State the acts in one line each before building, then write `<deck>/film.js` and the `film` slide.
3. Look at the result with `node "KIT/film/frames.mjs" <deck> --sheet 12 --out <deck>/review` and fix it until each act has one clear subject; check `--time`, write the `--poster`.
4. Sound only if wanted. You cannot hear it: check levels, and ask the user to listen.
In the report, say that the film needs a computer with a working graphics card, and give its keys: Space, Shift + ← / →, M.

## New pack or layout
Follow KIT.md section 9. Load `impeccable` and `emil-design-eng` for the design pass, build the example with `--packs all`, then run `gallery`, `contrast2` in both modes, `widest` and `check` before calling it done.
