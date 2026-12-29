---
name: "Figma: The Cooperative Canvas"
description: "A slide deck built as a live design file: square artboards on a dot-grid canvas, named multiplayer cursors, one selection blue."
colors:
  canvas: "oklch(0.19 0.006 260)"
  canvas-dot: "oklch(0.40 0.008 260)"
  artboard: "oklch(0.245 0.008 260)"
  surface-raised: "oklch(0.285 0.009 260)"
  surface-raised-2: "oklch(0.32 0.01 260)"
  surface-sunken: "oklch(0.205 0.007 260)"
  hairline: "oklch(0.36 0.01 260)"
  hairline-strong: "oklch(0.48 0.012 260)"
  ink: "oklch(0.965 0.004 260)"
  ink-secondary: "oklch(0.83 0.01 260)"
  ink-tertiary: "oklch(0.72 0.012 260)"
  selection-blue: "oklch(0.70 0.16 252)"
  selection-ink: "oklch(0.17 0.03 252)"
  person-design: "oklch(0.74 0.15 330)"
  person-agent: "oklch(0.74 0.15 42)"
  person-pm: "oklch(0.74 0.15 100)"
  person-dev: "oklch(0.74 0.15 158)"
  person-ink: "oklch(0.2 0.02 260)"
  status-warn: "oklch(0.80 0.15 70)"
  status-ok: "oklch(0.76 0.15 158)"
  status-bad: "oklch(0.70 0.17 25)"
  light-canvas: "oklch(0.955 0.004 260)"
  light-artboard: "oklch(0.995 0.001 260)"
  light-surface-raised: "oklch(0.968 0.003 260)"
  light-hairline: "oklch(0.86 0.006 260)"
  light-ink: "oklch(0.21 0.012 260)"
  light-ink-secondary: "oklch(0.37 0.012 260)"
  light-ink-tertiary: "oklch(0.47 0.012 260)"
  light-selection-blue: "oklch(0.56 0.19 255)"
  light-selection-text: "oklch(0.48 0.18 255)"
  light-agent-text: "oklch(0.52 0.15 42)"
  light-status-warn: "oklch(0.62 0.15 60)"
  light-status-ok: "oklch(0.64 0.15 158)"
  light-status-bad: "oklch(0.55 0.19 25)"
typography:
  hero:
    fontFamily: "Bricolage Grotesque, Geist, system-ui, sans-serif"
    fontSize: "300px"
    fontWeight: 800
    lineHeight: 0.8
    letterSpacing: "-0.035em"
    fontVariation: "'wdth' 75"
  stat:
    fontFamily: "Bricolage Grotesque, Geist, system-ui, sans-serif"
    fontSize: "112px"
    fontWeight: 780
    lineHeight: 0.95
    letterSpacing: "-0.03em"
    fontVariation: "'wdth' 85"
  headline:
    fontFamily: "Bricolage Grotesque, Geist, system-ui, sans-serif"
    fontSize: "76px"
    fontWeight: 720
    lineHeight: 1.02
    letterSpacing: "-0.028em"
    fontVariation: "'wdth' 92"
  title:
    fontFamily: "Bricolage Grotesque, Geist, system-ui, sans-serif"
    fontSize: "48px"
    fontWeight: 680
    lineHeight: 1.08
    letterSpacing: "-0.02em"
    fontVariation: "'wdth' 95"
  subtitle:
    fontFamily: "Bricolage Grotesque, Geist, system-ui, sans-serif"
    fontSize: "38px"
    fontWeight: 650
    lineHeight: 1.12
    letterSpacing: "-0.015em"
  lead:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "38px"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "31px"
    fontWeight: 400
    lineHeight: 1.4
  small:
    fontFamily: "Geist, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 400
    lineHeight: 1.4
  code:
    fontFamily: "Geist Mono, ui-monospace, Consolas, monospace"
    fontSize: "25px"
    fontWeight: 450
    lineHeight: 1.55
  label:
    fontFamily: "Geist Mono, ui-monospace, Consolas, monospace"
    fontSize: "21px"
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: "0.01em"
  frame-label:
    fontFamily: "Geist Mono, ui-monospace, Consolas, monospace"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1
rounded:
  artboard: "0px"
  control: "10px"
  surface: "14px"
  section: "28px"
  pill: "999px"
spacing:
  g1: "8px"
  g2: "12px"
  g3: "16px"
  g4: "24px"
  g5: "32px"
  g6: "48px"
  g7: "64px"
  g8: "96px"
  frame-x: "112px"
  frame-top: "96px"
  frame-bottom: "80px"
components:
  artboard:
    backgroundColor: "{colors.artboard}"
    rounded: "{rounded.artboard}"
    width: "1920px"
    height: "1080px"
  button:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "8px 20px"
    height: "52px"
  button-hover:
    backgroundColor: "{colors.surface-raised-2}"
  button-primary:
    backgroundColor: "{colors.selection-blue}"
    textColor: "{colors.selection-ink}"
    rounded: "{rounded.control}"
    padding: "8px 20px"
    height: "52px"
  chip:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    padding: "9px 18px"
  person-tag:
    backgroundColor: "{colors.person-design}"
    textColor: "{colors.person-ink}"
    rounded: "{rounded.pill}"
    padding: "5px 12px"
  cursor-tag:
    backgroundColor: "{colors.person-dev}"
    textColor: "{colors.person-ink}"
    rounded: "{rounded.pill}"
    padding: "7px 12px"
  selection-size-badge:
    backgroundColor: "{colors.selection-blue}"
    textColor: "{colors.selection-ink}"
    rounded: "6px"
    padding: "6px 10px"
  panel:
    backgroundColor: "{colors.surface-raised}"
    rounded: "{rounded.surface}"
  code-block:
    backgroundColor: "{colors.surface-sunken}"
    textColor: "{colors.ink-secondary}"
    typography: "{typography.code}"
    rounded: "{rounded.surface}"
    padding: "22px 28px"
  text-input:
    backgroundColor: "{colors.surface-sunken}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "52px"
---

# Design System: Figma: The Cooperative Canvas

## Overview

**Creative North Star: "The Cooperative Canvas"**

The deck is a design file. Every slide is a square-cornered 1920×1080 artboard placed on one infinite, cool near-black canvas with a dot grid, and the presenter moves a camera between them: a straight pan to a neighbour, a zoom-out-then-in flight to a distant frame, and an overview that zooms out to the whole file. Named multiplayer cursors are the cast. They select, comment, drag and race, acting out each cooperation mechanism instead of decorating it.

The interface stays in the background so the content can be read from the back of a lecture hall. Color is rationed: one selection blue for selection, focus and the single primary action, and four person colors at equal lightness that only ever appear as flat name tags. Depth comes from tonal steps between canvas, artboard and surfaces, with exactly two shadows. Type pairs a condensed, characterful Bricolage Grotesque for display with Geist for reading and Geist Mono for code, measurements and names on the canvas.

Motion follows one grammar: UI responses under 300 ms with a strong ease-out, storytelling moves (camera, build-ups, diagram draws) at 380 to 800 ms, transform and opacity only, interruptible, and replaced by short crossfades when the viewer asks for reduced motion.

**Key Characteristics:**
- Artboards on a canvas, never cards on a page: square corners, a mono frame label above the top-left corner.
- One selection blue; four equal-lightness person colors that always carry a name.
- Tonal depth (canvas → sunken → artboard → raised) with two shadows: the artboard lift and the popover.
- Condensed Bricolage display, Geist reading text, Geist Mono for code, measurements and canvas names.
- Projector-first sizes: body 31 px and titles 76 px in frame space, nothing inside a frame below 20 px.
- Dark by default; a light theme that swaps tokens, not layouts.

## Colors

A cool, nearly neutral graphite world (hue 260, chroma under 0.013) with one saturated blue and four flat person colors.

### Primary
- **Selection Blue** (selection-blue): selection boxes and their handles, size badges, keyboard focus rings, the primary demo button, highlighted code lines and the active row of a list. On it, text uses **Selection Ink** (selection-ink). In the light theme it deepens to light-selection-blue, and wherever it is used as text it becomes **Selection Text** (light-selection-text).

### Secondary
- **Designer Orchid** (person-design), **Agent Ember** (person-agent), **PM Citron** (person-pm), **Developer Jade** (person-dev): the four people of the deck at equal lightness (L 0.74, C 0.15). Cursor pointers and name pills, avatar circles, comment-pin avatars, lane tags and log attributions. Text on them is always **Person Ink** (person-ink). The agent color appears only where an AI agent takes part.
- **Status Amber** (status-warn), **Status Jade** (status-ok), **Status Coral** (status-bad): pending badges, converged and approved states, rejected or lost values. Their light-theme counterparts are lighter fills (light-status-ok) or darker ones (light-status-bad, light-status-warn) chosen so dark or white text on them stays above 4.5:1.

### Neutral
- **Graphite Canvas** (canvas): the infinite canvas behind every frame; the title and divider frames are transparent and sit directly on it.
- **Canvas Dot** (canvas-dot): the 24 px dot grid, parallaxed by the camera.
- **Artboard Slate** (artboard): the fill of every slide frame.
- **Raised Slate** (surface-raised) and **Raised Slate 2** (surface-raised-2): panels, chips, buttons, popovers, hover fills.
- **Sunken Slate** (surface-sunken): code blocks, inline code, text fields, mini-canvases inside demos.
- **Hairline** (hairline) and **Strong Hairline** (hairline-strong): 1 px borders, dividers, inactive diagram strokes, slider tracks.
- **Ink** (ink), **Ink Secondary** (ink-secondary), **Ink Tertiary** (ink-tertiary): headings and emphasis; body text; labels, captions and frame names.

### Named Rules
**The One Blue Rule.** Selection Blue is the only interface accent. It marks what is selected, focused or about to happen, and nothing else on the canvas is blue.

**The Name Tag Rule.** A person color never appears without that person's name or initial on it, and is never used as decoration. Meaning is carried by the name, so the deck still reads in grayscale.

**The Text Variant Rule.** An accent used as text on a light surface switches to its text variant (light-selection-text, light-agent-text); fills keep the accent. Every text run clears 4.5:1, large text 3:1, in both themes.

## Typography

**Display Font:** Bricolage Grotesque (with Geist, system-ui)
**Body Font:** Geist (with system-ui, Segoe UI)
**Label/Mono Font:** Geist Mono (with ui-monospace, Consolas)

**Character:** Bricolage brings a condensed, slightly quirky voice with real ink traps that holds up at 300 px; Geist reads cleanly at projector distance; Geist Mono is the canvas's own handwriting for code, measurements, identifiers and frame names. All three are self-hosted and embedded, so the deck renders identically offline.

### Hierarchy
- **Hero** (800, 300 px, line-height 0.8, width axis 75): the title slide's "Figma" only. "Questions?" on the last slide uses the same voice at 230 px.
- **Stat** (780, 112 px, line-height 0.95, width 85): big numerals for figures with their source line beneath.
- **Headline** (720, 76 px, line-height 1.02, width 92): every slide title, balanced, left-aligned at the frame margin.
- **Title** (680, 48 px) and **Subtitle** (650, 38 px): statements and sub-heads inside a slide.
- **Lead** (Geist 400, 38 px, line-height 1.3): the one-sentence framing under a title.
- **Body** (Geist 400, 31 px, line-height 1.4): bullets and explanations; bold runs switch to Ink.
- **Small** (Geist 400, 26 px): captions, chip text, card body.
- **Code** (Geist Mono 450, 25 px, line-height 1.55): code blocks, with an eight-role highlighter (keyword, string, number, function, tag, property, comment, punctuation).
- **Label** (Geist Mono 500, 21 px, +0.01em): axis names, captions, property-panel labels.
- **Frame Label** (Geist Mono 500, 13 px, scaled with the camera): slide names above each artboard; the only type allowed below the floor.

### Named Rules
**The 20 px Floor Rule.** Nothing inside a frame is set below 20 px of frame space, which is 18 px on a 1080p projector at the camera's 0.9 fit. Frame labels and the navigation bar are the only exceptions.

**The Condensed Voice Rule.** Bricolage is set condensed (width 75 to 95) and tight (−0.015em to −0.04em), never tighter than −0.04em. Reading text is always Geist; mono is for code, measurement, identifiers and names on the canvas, never for running prose.

## Layout

The layout model is a canvas, not a page. Artboards are 1920×1080 with inner margins of 112 px left and right, 96 px top and 80 px bottom; slide titles sit at the top-left margin and every slide has one focal element. Frames are arranged in rows by section; each section sits in a faint rounded region (28 px radius, 2.5 % tint, hairline edge) with its name in mono, like a section on a design canvas. The camera fits one artboard into the viewport after reserving 5 % of the height for the top and bottom bars, which gives a 0.9 scale at 1920×1080. All sizes are authored in frame space and scale with the camera.

Spacing follows an 8-based scale (8, 12, 16, 24, 32, 48, 64, 96 px). Groups are tight, separations generous, and diagrams are first-class content that often take half the artboard. Layouts are asymmetric: text column left, live diagram or demo right.

Below 768 px wide, or in portrait up to 1100 px, the deck becomes a vertical scroll-snap column: every build step shows at once, type tokens are redefined with clamp(), narrow diagrams zoom to fit the column and wide ones (over 900 px) scroll sideways at 60 % inside their own strip, so the page itself never scrolls horizontally.

## Elevation & Depth

Depth is tonal first. From back to front: Graphite Canvas, Sunken Slate, Artboard Slate, Raised Slate, Raised Slate 2. Only two kinds of object cast a shadow: artboards, which lift off the canvas, and floating things (comment threads, popovers, the help card, cursor name pills and travelling packets).

### Shadow Vocabulary
- **Artboard lift** (`box-shadow: 0 0 0 1px oklch(0.96 0.004 260 / 0.07), 0 30px 80px -30px oklch(0 0 0 / 0.65)`; light theme `0 0 0 1px oklch(0.3 0.01 260 / 0.09), 0 24px 60px -28px oklch(0.35 0.03 260 / 0.35)`): every slide frame; a hairline edge plus a long, soft drop.
- **Popover** (`box-shadow: 0 1px 0 oklch(1 0 0 / 0.05) inset, 0 18px 40px -16px oklch(0 0 0 / 0.6)`; light theme `0 18px 40px -18px oklch(0.35 0.03 260 / 0.35)`): comment threads, tool popovers, the keyboard-help card.
- **Name pill** (`box-shadow: 0 4px 12px -4px oklch(0 0 0 / 0.4)`): cursor name tags, so they read above the content they cross. Travelling packets use a slightly deeper version (`0 6px 16px -6px oklch(0 0 0 / 0.5)`).

### Named Rules
**The Two Shadows Rule.** Artboards lift and floating things float; everything else is flat and separated by tone and 1 px hairlines. No glows, no colored halos, no glass.

## Shapes

Artboards are perfectly square-cornered, like frames on a design canvas. Inside them, surfaces (panels, code blocks, cards, mini-canvases) use a 14 px radius, controls (buttons, text fields) 10 px, and anything that is a label (tags, chips, cursor pills, packets, the progress of a branch) is a full pill. Section regions on the canvas use 28 px. Selection boxes are 2 px blue edges with four 14 px square handles (2 px radius) and a 6 px-radius size badge centred under the bottom edge. A comment pin's avatar is a teardrop: three round corners and one 6 px corner pointing at what it comments on.

## Components

### Buttons
Quiet, tactile controls for the live demos.
- **Shape:** gently rounded (10 px), at least 52 px tall, 8 px × 20 px padding, Geist 550 at 22 px with an optional leading icon in Ink Tertiary.
- **Default:** Raised Slate fill, Ink text, 1 px Hairline border.
- **Primary:** Selection Blue fill with Selection Ink text, no border; one per demo at most.
- **Hover / Focus / Press:** hover lifts to Raised Slate 2 with a Strong Hairline border (primary brightens 6 %), on pointer devices only; focus is a 3 px Selection Blue ring at 3 px offset; press scales to 0.97 in 140 ms.

### Chips
- **Style:** pill, Raised Slate fill, 1 px Hairline, Geist 500 at 26 px, 9 px × 18 px padding. They label features on the time/space matrix and options on the Code Layers slide.
- **State:** focusable chips show a one-line tooltip that scales in from the chip.

### Tags
- **Person tag:** pill in a person color with Person Ink text, Geist 600 at 20 px, 5 px × 12 px padding. Variants: selection (Selection Blue / Selection Ink), status (amber, jade), ghost (transparent with a Strong Hairline ring).

### Cards / Containers
- **Corner Style:** 14 px.
- **Background:** Raised Slate on the artboard; Sunken Slate for code and embedded mini-canvases.
- **Shadow Strategy:** none inside an artboard (see Elevation & Depth).
- **Border:** 1 px Hairline.
- **Internal Padding:** 22 px × 28 px for code; 18 to 32 px for panels.

### Inputs / Fields
- **Text field:** 52 px tall, 10 px radius, Sunken Slate fill, Strong Hairline border, Geist 450 at 22 px; focus is the 3 px Selection Blue ring at 1 px offset.
- **Range slider:** 6 px Hairline track, 26 px Ink thumb with a 4 px Raised Slate ring; the thumb grows to 1.1 while dragged.
- **Switch:** 52 × 30 px pill track that turns Status Amber when on (used for "Go offline"); the knob travels 22 px in 220 ms.

### Navigation
The navigation bar sits outside the artboard: Geist Mono at 12 to 15 px in Ink Tertiary, with the section and slide name on the left and overview, notes, help, previous, counter and next on the right as 32 px ghost icon buttons. A 3 px Selection Blue progress line runs along the bottom edge. Keyboard actions never animate their chrome: the notes drawer, help card and progress line change instantly. On phones the bar stays pinned to the bottom of the screen above the scroll column.

### Multiplayer Cursor
The deck's signature. A 34 px pointer in the person's color with a white keyline, and a pill name tag offset 20 px right and 26 px down (Geist 600 at 20 px, Person Ink). Cursors glide in 320 to 900 ms, scaled by distance, on the move curve (cubic-bezier(0.45, 0, 0.2, 1)), press with a 0.9 dip in 200 ms, drift subtly and stop after about 4 seconds so they never compete with the speaker. Chat bubbles share the tag's color and a speech-bubble corner (4 px on the pointer side).

### Selection Box
2 px edges that draw in from one corner, four square handles and a measured size badge (Geist Mono 600 at 20 px, tabular numerals) that settles beneath. Edges and handles take the person's color when a specific person is selecting.

### Comment Pin
A 48 px teardrop avatar in the commenter's color with a 3 px ring cut from the surface behind it, next to a Raised Slate thread card (14 px radius, popover shadow, max 520 px): name in Ink Tertiary at 20 px, message in Ink at 25 px.

### Code Block
Sunken Slate, 14 px radius, Geist Mono 25 px at 1.55 line height, never wrapping, at most about 15 lines. Highlighted lines get a Selection Blue wash with a 3 px left inset bar. Markup snippets use a tag/attribute/string highlighter so prose inside them stays plain.

### Placeholder Frame
For presenter-supplied images: a 2 px dashed Strong Hairline frame with a 14 px radius, a 44 px image icon and the expected file name in Geist Mono. When the image file exists it replaces the placeholder with `object-fit: contain`.

## Drawn Scenes

Custom slides can be drawn with `src/draw.js` and animated by `src/styles.draw.css` (KIT.md section 10). They follow the same system as the layouts: colours only from the pack tokens (accent `--sel`, surfaces `--raised`/`--sunken`, lines `--line`/`--line-strong`, ally/foe with neutral fallbacks), the pack's display, text and mono fonts, text no smaller than 18 px at 1080p.

### Motion Rules
- **The final state is the drawing.** Motion only replays it on arrival; print, overview, phones and reduced motion show the finished picture.
- **Entrances ease out** (`--ease-out`), movement on screen eases in and out, journeys along a path are linear so speed reads as cost.
- **Transform, opacity and stroke offsets only**; never `scale(0)` (pops start at 0.4); nothing loops.
- **Choreography reads like a sentence**: setting, then actors, then the result or number; siblings staggered 40–160 ms; complete within about 5 s (races and journeys up to 9 s).

## 3D Films

A slide can hold a short film drawn by the engine in `film/` (guide: `film/FILM.md`). It is opt-in and made only on request. It is also the one place where the deck leaves its flat world: depth, light, bloom and continuous motion are allowed inside the film's frame, and nowhere else.

### Picture
- **Full-bleed, no chrome.** The film fills the artboard edge to edge on a near-black ground. Running heads, folio and pack decoration are hidden, as on a cover.
- **The pack's accent has one job**: it marks what the film is about (a pulse, a route, a target) and colours the player bar and figures. Everything else keeps natural colours. An accent too dark to read on a dark ground is lightened automatically to 4.5:1.
- **Light carries the mood.** The hour, fog and at most four lamps replace gradients and decoration. Halos belong to things that really emit light.

### Camera and time
- **One continuous shot.** No cuts. The camera moves slowly, eases between keys, and settles before something happens.
- **One subject per act**: three to six acts of 5 to 10 s, 30 to 60 s in total, ending on a calm, wide view that holds.
- **The storytelling exception.** The limits on duration in the motion rules above do not apply inside a film; "nothing loops" still does once it ends, apart from ambient life such as wind or water.

### Text
- **Caption**: display font, weight 750, 92 px, with one line at 38 px under it, bottom left at the 112 px margin, over a dark veil that rises from the bottom edge. On screen for at least 3 s.
- **Scene label**: 32 px, tied to its point by a 2 px line and a 12 px accent dot; a figure sits under it at 44 px in the accent. Labels never cross each other or cover the subject.
- Always light ink on a dark veil, in the light theme too.

### Player
- **Controls sit at the top**, because captions sit at the bottom: replay, pause, sound, −5 s, act-by-act bar, +5 s, time. 54 px buttons with the control radius, 1 px light border, mono labels.
- **They come with the mouse and leave with it** after 2.2 s, stay while paused, dragged or focused, and never appear on phones or in print.
- **Focus** is a 3 px ring in the accent.

### Without motion
Print, the overview and reduced motion show one chosen frame, the presenter's preview its poster. Without WebGL2 the slide shows the poster, or the title on the dark ground. The slide must still make sense that way.

### Sound
Sounds come from what is seen: their side, level and timing follow the scene. Silence is part of the mix. One key (**M**) turns everything off, and the presenter window never makes a sound.

## Do's and Don'ts

### Do:
- **Do** place every slide on a square-cornered 1920×1080 artboard with its mono frame label above the top-left corner.
- **Do** keep text inside a frame at 20 px or more, body at 31 px and slide titles at 76 px (frame space).
- **Do** reserve Selection Blue for selection, focus and the single primary action of a demo.
- **Do** give every use of a person color its name or initial, and keep each person on one color across the whole deck.
- **Do** separate surfaces by tone and 1 px hairlines; use the artboard lift only on frames and the popover shadow only on floating things.
- **Do** animate transform and opacity only (plus color and blur fades): UI responses at 140 to 220 ms with cubic-bezier(0.23, 1, 0.32, 1), storytelling moves at 380 to 800 ms, and crossfades under reduced motion.
- **Do** switch accents to their text variants when they color text on the light theme.

### Don't:
- **Don't** round the artboards or set Bricolage tighter than −0.04em.
- **Don't** add gradients, glass, glows or colored halos; the canvas is flat and the depth is tonal. Only the picture inside a 3D film is exempt.
- **Don't** add a 3D film unless it was asked for.
- **Don't** use a person color as decoration, or without a name on it.
- **Don't** put a label or eyebrow above a slide title inside the frame; the frame label outside the artboard is the only one.
- **Don't** set running prose in Geist Mono.
- **Don't** animate keyboard-triggered chrome (notes, help, progress), and never scale anything in from zero.
