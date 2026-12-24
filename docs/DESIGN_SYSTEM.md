# Design system — "Air temple, in ink"

**Idea:** a scroll painted with a Chinese brush (*sumi-e*). Misty daylight over karst peaks, a temple on a crest, an ink sun; the page is parchment, the headings are brushwork, and the one element everything turns around is **air**: the triple-spiral emblem at the heart of the work, a smoke vortex, and mist that drifts past the peaks. **The interface itself is painted** — buttons are brush swashes, links and active states are brush strokes, arrows are drawn — so nothing looks like a template pill. It must feel calm and predictable, and read as finished with every animation off.

## Colour

| Token | Value | Use |
|---|---|---|
| `--paper` / `--paper-2` / `--paper-3` | `#f5efe1` / `#ede5d2` / `#e2d8c1` | page ground, parchment panels, mats (always with `--paper-grain`, a baked 220 px tile — never an SVG noise filter at runtime: its shader froze a first visit for a quarter of a second) |
| `--ink` / `--ink-2` | `#1f1d1a` / `#45413a` | headings, body copy |
| `--muted` | `#66615a` | labels and meta (≥ 4.5 : 1 on paper) |
| `--mist` · `--ash` · `--wash` · `--wash-deep` | `#ebe6da` · `#b8b3a7` · `#6e6a62` · `#3a3732` | the ink-wash greys of the painting; decorative only |
| `--seal` | `#b33c1a` | vermilion: the brush dash that leads each tag, numerals — the only saturated red (the seal *logo* was removed) |
| `--saffron` / `--amber` / `--rust` | `#e0741f` / `#efab3c` / `#8e3a12` | Air-Nomad robes: the silk ribbon on scroll panels, kickers (`--rust` for text), active states |
| `--storm` / `--storm-2` / `--cloud` | `#121413` / `#1d2628` / `#eef0ec` | the dark "storm" chapter where the work orbits; `--cloud` is text on it |

Rule of thumb: ink on paper everywhere, vermilion and saffron only in thin brush marks. Project screenshots bring their own colour — the frame around them stays quiet.

## Typography

| Role | Face | Notes |
|---|---|---|
| Display (Latin) | **Cormorant Garamond** 500/600 + italic | name, headings, numerals; calligraphic contrast that sits well next to brushwork |
| Text / UI | **Figtree** (variable) | body, navigation, buttons; kickers uppercase with 0.16em tracking |
| Arabic display | **Noto Naskh Arabic** (after Cormorant in the stack) | headings and the name — Naskh is the natural calligraphic counterpart; Latin names on Arabic pages (projects, tools) stay in Cormorant |
| Arabic text | **IBM Plex Sans Arabic** | body and UI; no letter-spacing, no uppercase, no italics |

All fonts are self-hosted via `@fontsource`; Arabic faces are `unicode-range` scoped. Fluid scale `--step--1 … --step-6` with `clamp()`.

## The painted world (`scripts/art/landscape.mjs`)

A seeded, procedural ink-wash landscape rendered SVG → WebP with sharp (`npm run art`): sky with a vermilion sun, far range, karst spires with mist bands, a temple seated on the central crest, foreground ridges with pines. Brush texture comes from `feTurbulence` + displacement (*cun* strokes, dry-brush edges). Outputs `public/art/{sky,peaks,near}.webp` (2000 w + 1000 w) as transparent parallax layers, plus `gate.webp` (the moon-gate view). Deterministic: same seed, same painting.

## Gold under the ink (`scripts/art/gilt.mjs`, `src/scripts/gilt.ts`)

The black silk the home page opens on hides a landscape in gold on black lacquer: the same country as the painted world, put together from its own layers (`build-*`), with stars and constellations, geese, banks of mist, the road with its riders, the pavilion and the pagoda. `gilt.mjs` paints it as one grey picture that says how much gold lies where (`public/art/gilt.webp`); the gold itself (powder, flakes, the light where the hand is) is made in the shader.

- **It opens by itself once**, the first time the moon gate is on the screen (at once on a wide screen; on a phone when the visitor has come down to it): the ink draws back outward from the gate, shows the whole country for about four seconds and closes again.
- **The pointer parts the ink**; the edge of an opening is a thin seam of gold, as on a mended bowl. Pressing and holding on the silk opens all of it; so does the button in its corner, with a key or a click too (for a few seconds).
- **Words come first**: the gold is never brighter than old bronze behind anything written on the silk (4.9 : 1 at the least while the picture is open).
- It is the fluid of the living ink with a second look (`ink-core.ts`, `LOOKS`), in a worker of its own, on a canvas inside the silk. The canvas is hidden as soon as the ink lies still, so it costs nothing at rest. On a slow graphics card it goes down once to 60 % of its size; it is not started at all with little memory, few cores or "save data".
- **Without it** (reduced motion, the motion switch, no WebGL in a worker) the silk keeps a faint trace of the same picture along its foot (`.trace` in `global.css`, also on the case pages' heads). The trace is one mask read by its light: Safari shows nothing when such a mask is crossed with another, so its fading is in the gold.

## Brushwork (`src/lib/brush.ts`, `Brush.astro`)

Strokes are bundles of bristles (not one path): each bristle wobbles, thins and dries out along the stroke, so edges break up like a real brush. `kind="circle"` paints the **ensō** (moon gate, portrait), `kind="line"` paints underlines and dividers. Paths use `pathLength="1"`, so a stroke *paints itself* when it enters the view (`data-reveal-brush`). Relative path commands keep the HTML small.

## Ink marks (`scripts/art/ink-marks.mjs` → `public/ink/`)

Six brush marks drawn with the same bristle engine, given a directional "fibre" displacement so their edges break up like a dry brush, then **baked to small PNG alpha masks** (1–18 KB; an SVG with `feTurbulence` used as a mask is re-rasterised at every size and cost ~0.7 s of main thread on a busy page). CSS paints any colour through them with `mask`:

| Mark | Used for |
|---|---|
| `swash` | primary button (`.btn`): the label sits on a loaded brush swash with a solid core (AA contrast); hover re-inks it in rust. `.btn--cloud` is the same stroke in cloud-white on the storm |
| `under` | brush underline: secondary button (`.btn--ghost`), text links (`.link-u`), active filter / film language / orbit station |
| `ring` | a small ensō around the active language, the film play/pause toggle, the case-study note |
| `arrow`, `cross` | `.ibtn` prev / next / close (mirrored in CSS for "previous" and RTL) |
| `dash` | leads every kicker and every tag (`.pill` is now small caps + a vermilion dash — no chips) |
| `rod`, `roller` | the chapter scroll (`Nav`): the long dry stroke of its ink line (baked upright) and the rollers it hangs from |

## The air emblem (`src/lib/emblem.ts`, `EmblemSymbol.astro`, `Emblem.astro`)

Three tapered Archimedean spiral ribbons with 120° symmetry — the Air Nomad insignia, **re-drawn from geometry in code** (the supplied reference image is not shipped). It now appears only where it means something: the spinning core of the work orbit. The red seal (square chop + emblem) was removed everywhere as a logo; favicons are a brushed ensō (`scripts/art/favicon.mjs`). Parameters (`turns`, `flare`, `width`, `distance`) live in `defaultEmblem`.
*IP note:* the insignia belongs to the *Avatar: The Last Airbender* franchise. It is used here as a personal, non-commercial homage; if the portfolio is ever used commercially, or to be safe, swap it for an original mark by changing `emblemPath()` — every usage updates.

## Components

| Component | What it is |
|---|---|
| `Backdrop` | fixed painted world: sky · peaks · breeze · mist A · near · mist B, mist veil — each layer in a depth wrapper |
| `Nav` | a **hanging scroll**, no bar. Wide screens (≥ 1100 × 620): a slim paper scroll with ink rollers hangs down the page edge (right; left in Arabic) with the five chapters written across it, one under another (level, so nobody has to tilt their head); an ink line runs down the rod and reaches each chapter's name exactly as that chapter begins (each stretch is a scroll-driven animation whose range is its chapter's scroll distance, measured on load/resize); the chapter you are in sits on an ink swash that paints itself along the stroke (right to left in Arabic); languages at the foot. A case study is read inside *Work*: the line runs on from Work as you read it. Narrower screens: the scroll rolls up to its **title slip** in the corner (the current chapter; it opens the full-screen index `<dialog>`) and the ink line runs down the screen edge. The name, top-left, is home and turns light over the storm (`data-tone`). A jump to a chapter lands with it 20 % down the screen (`scroll-margin`), and a chapter counts as current from 30 % down. Changing language keeps your place: the same scene, the same distance through it |
| `IntroFilm` | the **moon gate** — now a button: the air emblem turns in ink over the faded temple, a hover stirs it; clicking opens the intro film in a **gust** (`scripts/gust.ts`): the emblem spins up, a smoke storm tears out of the gate with a ragged spiralling edge until it fills the screen, and the film's 16:9 screen is blown in (out of a blur, turning); Escape / close / a click on the storm blows the screen away and the storm draws back into the gate. The "in production" line leads the caption in Arabic and on phones (the vertical label beside the gate was removed) |
| `Work` (storm chapter) | six projects **orbiting the air emblem** over a WebGL smoke vortex; the front card plays its film. Below: a chapter plate (outlined italic numeral behind the title, italic tagline, cloud-white swash), brush arrows around an `01 / 06` counter, and the six projects as a station index |
| `Path` | a road: one pale-gold stroke of a loaded brush winding down a night-dark hanging scroll (`lib/road.ts`) — a hair in the far distance at the top, where the way leads next, and broad at the foot, where it began and the brush ran dry. The road makes a bend for every step, and the step is written in the hollow of its bend; outside the bend stands a landmark on its own rise of ground — a pavilion, karst rocks, a pine, gold cut with ink lines (`scripts/art/road-marks.mjs`) — and a walker and two riders are on the road. Work, competitions and studies keep their groups, newest first. On wide screens the scroll **unrolls as you read**: its lower roller keeps its place near the foot of the screen and the silk comes out from under it (tied to scroll position; only `transform` moves — a window slides down while the silk slides up inside it — so the compositor runs it). On narrow screens the road keeps to the margin and each bend is painted as it arrives. In Arabic the road is mirrored with the page |
| `Capabilities` | four hanging scrolls on a wall, each on its cord at its own height and a hair off true (they swing a little under the pointer). A scroll unrolls when it arrives (the same window-and-counter-slide as the Path scroll: `transform` only), then its tools are stamped on one by one — carved name seals in vermilion (`public/ink/seal.png`), each pressed at its own angle. Under them the languages, as seals cut in outline |
| `Credentials` | the real certificates mounted on a **handscroll**: a long sheet of paper with bands of figured silk along its edges, read sideways between two rollers of dark wood with ivory ends — the roller the paper winds onto grows thicker as you go, the other thins. It arrives rolled up and is drawn open (a window slides out over the paper while the paper slides back inside it: `transform` only). Word filters with an italic count; drag, scroll or arrows; opens in `Lightbox` |
| `MoreWork` | a **six-leaf folding screen** of gold leaf standing in a zigzag, an old pine painted across all six (`scripts/art/screen.mjs`), and on every leaf a cloud of brighter gold, soft at the edges, with the writing on it in ink (not paper pasted over the gold: Ahmed found the white broke it): the title on the first, one repository on each of the others; pictures of the work sit in the screen's own lacquer frame. It arrives folded and opens out. A leaf is sheared about the hinge it shares with its neighbour and its writing is sheared back, so it stays level. By container width: six in a row, or a pair of three-leaf screens (the second with the picture reversed), or a column of leaves on a phone |
| `Contact` | where the road was going: night, a full moon with bands of cloud across it rising behind a pavilion, the road coming up to its steps with the riders and the walker of the Path chapter on it (the same pieces, `public/art/road-*.png`). The words stand beside the picture; buttons are strokes of gold lettered in ink. The moon climbs a little as the chapter comes up the screen (scroll position, `transform`). **The finale: sky lanterns** (`scripts/lanterns.ts`, drawn in a worker on a canvas over the picture and under the words) — one after another is lit at the pavilion and climbs past the moon; once the night fills the screen a whole flight goes up from all along its foot; the pointer is a breath of wind among them and a click or tap lets a few more go from that spot. Dimmed where they pass behind the words; off with reduced motion or the motion switch |
| `Portrait` | the photo inside the moon gate itself: a round window framed by the painted ensō, the ink landscape behind the shoulders; opens like an iris; colour warms in on hover |
| `.scroll` panels | parchment with a saffron silk ribbon; they *unroll* (clip-path) as they arrive |
| `Lightbox` | native `<dialog>`: focus containment, Escape, RTL-aware arrows, focus return |

## Motion

| Pattern | Where | Spec |
|---|---|---|
| Rise out of mist | headings (`data-lines`) | each rendered line rises from a mask while un-blurring, 1.1 s `--ease-out`, 90 ms stagger (Arabic fades as one block — no line splitting) |
| Paint-on | `Brush` strokes | dash offset 1 → 0 per bristle, staggered by bristle |
| Unroll | `.scroll[data-unroll]` | `clip-path` opens top → bottom as the panel enters |
| The painting builds | backdrop | the landscape is painted as you read: the top shows sky, distant ranges and back spires; scrolling raises the main peaks out of the mist (12–150vh), sets the temple on its crest (135–200vh), closes the framing peaks in (180–290vh), lifts the near ridges (260–400vh) and grows the pines (360–480vh); scrolling back takes it apart. Layers from `landscape.mjs` (`build-*.webp`), composited = the full painting; later stages load after the page |
| The ink line | chapter scroll | the line on the scroll inks itself as you read, stretch by stretch, tied to scroll position; the current chapter's swash paints along the stroke (0.9 s) when you reach it. The earlier round-arch and round-window reveals were removed (they read as stock CSS wipes) |
| Wind | open sky | ambient and time-based: three soft mist wisps cross the sky at a constant pace (95–150 s), mist banks breathe sideways — the same whether or not you scroll |
| Orbit | projects | a rhythm, not a drift: one project rests in front for 6.5 s, then the ring glides (1.5 s, ease-in-out) to the next — the card in front, its film and the caption always agree. Drag settles on the nearest project in one motion; arrows / stations / keys glide there; the automatic turn waits while the pointer rests on the ring or focus is inside, and on pause. The ring and the smoke vortex both centre exactly on the emblem; the front of the ring falls a little lower, so the card in front sits just under the emblem and the whole emblem shows; on wide screens the ring is sized to stay clear of the chapter scroll (the certificate rail likewise stops short of it and fades out); the vortex turns at one constant pace (30 fps) and ignores the pointer |
| The gust | moon gate → intro film | WebGL smoke vortex with an alpha edge torn by fbm noise into spiral streaks and bright wind lines at its front; its reach eases from the gate's rim to past the screen corners (1.35 s), then it settles to the storm's calm 30 fps behind the screen; reversed on close (0.8 s). Reduced motion / motion off / no WebGL: the stage fades in on ink |
| Living ink | every page, mouse or pen | the pointer is the brush: a GPU fluid simulation (stable fluids, half-float textures, in a worker: `ink-core.ts`, `ink.worker.ts`, `ink.ts`) lays ink where it passes; the current the movement stirs carries it, curls it and it soaks away in about four seconds. A slow hand is wet and wide, a fast one dry and thin; a press lets a drop fall; ink gathers into a darker line at the edge of a wash. Drawn on a canvas multiplied onto the page (above the content, under the navigation), which is hidden whenever the paper is clean. It belongs to the paper — it scrolls with the page. Lettering sheds it too: when a page opens, its title turns to ink where it stands and lifts off in wisps (the words are redrawn on a picture the size of the canvas and laid into the fluid), with a little more off the stroke beneath; every chapter heading does the same a moment after it arrives. Not on touch screens, with reduced motion or with the motion switch off |
| Page change | cross-document | one stroke of a loaded brush sweeps across the screen (right to left in Arabic); the pages swap while the body of the stroke covers the view, and the title rises as the ink leaves it. View Transitions, `transform` and `opacity` only, so the compositor runs it while the new page is still starting up (`public/ink/sweep.png`); films, the smoke shader and the later stages of the painting wait until it has passed (`scripts/settled.ts`). Internal links are fetched on hover, so the stroke starts at once |

**Scrolling is the browser's own** (no smooth-scroll library, no inertia). Nothing responds to scroll *speed*; everything that follows the scroll is a function of scroll *position*, run by the compositor, so the same place on the page always looks the same.

**Reduced motion** (OS setting) **or the motion switch** (footer and index, persisted): everything is shown immediately, no parallax/wind/drift/auto-rotation, the vortex renders a single still frame, films don't autoplay.

**Performance rules:** no per-frame scroll JavaScript (scroll-driven CSS; timelines kept out of the `animation` shorthand so minifiers can't fold them into a form browsers reject); the orbit skips style writes while paused; the vortex runs in a worker on a canvas handed over to it (`vortex.worker.ts`; creating a WebGL context held the page's thread for 40–170 ms), compiles its shader asynchronously (`KHR_parallel_shader_compile`), renders at ~0.5× resolution, and only runs while visible; ink marks are baked PNG masks; the painting ships 1000 w/2000 w variants; above-the-fold content never waits for JavaScript.

## Media treatment

- **Films** (`Film.astro`): muted, looping, `playsinline`, `preload="none"`, posters fetched lazily; play/pause (inside a small brushed ensō) always available; paused off-screen. **H.264 MP4 only** (`scripts/media/encode-films.mjs`): the VP9 WebMs made from screen captures failed to decode in Chrome after the first frame, and a failure at that point never falls back to MP4. Screens up to 760 px wide are offered `<key>-phone.mp4` (the whole film at 960 px, about 40 % of the bytes) through `<source media>`. Produced films carry their own credit line (e.g. "Film made for the client").
- **Stills** (`Shot.astro`): responsive WebP with intrinsic sizes → no layout shift. Shown in paper **mats**; mobile captures in a thin **phone** frame.
- **Certificates:** the real documents (rendered from Ahmed's PDFs or captured from the issuer's page), trimmed, never retouched except to blur the photo on the Cambridge statement.

## Accessibility

One `h1` per page, landmarks, skip link, visible `:focus-visible`; logical CSS properties throughout (RTL is layout, not alignment); keyboard paths for the orbit (focus = bring to front, arrows rotate, mirrored in RTL), the certificate rail and lightbox; line-split headings keep an `aria-label` and hide the fragments; decorative art is `aria-hidden`; text contrast ≥ AA on paper and on the storm.

## Light on gold leaf, lanterns round the moon

- **The gold leaf** of the album and the folding screen (`Gleam.astro`, `gleam.ts`): a light passes over it once as it arrives, then hangs still while the page is read past it; a pointer carries it along. Every square of leaf takes it at its own moment, and a screen's leaves by turns. With motion off or reduced the gold is as it is painted. It is drawn on one small canvas per leaf: the same light made with CSS masks over the whole painting dropped 41 % of the frames in that chapter.
- **The ending** (`lanterns.worker.ts`): once the moon is on the screen, 40 lanterns (22 on a phone) go up to it and circle it in a slow leaning ring, before it and behind; of those let go by a click some join.

## Gold in the storm, gold on the road

- **The storm** (`vortex-core.ts`): when the ring is reached, gold is drawn into the smoke from its edge to the eye (4 s) and stays, as threads and dust; each time the ring turns a wave of light runs out through it, with lightning. The pace of the storm itself never changes. Phones have the storm too; a graphics card that cannot keep up gets a smaller picture, once.
- **The road** (`Path.astro`, `GoldDefs.astro`): powder and flakes (`gold-ground.mjs`) with loose dust along its edges, through a country in gold (`night.mjs`) kept low behind the writing. A lantern at every step is lit when the visitor comes to it and stays lit. With motion off or reduced they all burn from the start.

## On paper

Printed, or saved as a PDF, the page is complete: before printing, `motion.ts` marks every part as seen (`.on-paper`), nothing moves, the projects stand in rows and the certificates' scroll lies open. The chapter scroll, the ink and the painted country stay on the screen. Without JavaScript the projects stand in the same rows.

## Breakpoints

Fluid first; structural switches at **1100 × 620 px** (chapter scroll ↔ title slip; the page keeps room beside the scroll: `--far` in `global.css`, the one place where that width is worked out), **960 px** (hero → single column), **900 px** (case-study columns), **800 px** (lightbox stacks), **700 px** (orbit tightens: smaller cards, rounder ellipse).

## One world (2026-10-11)

Ahmed: "I want every section compatible with the other". Every chapter is now a mounted thing in one palette — warm black silk (`#121110`), pale gold (`#f0d7a1`), gold leaf, paper, ink, vermilion — on the pale painted wall:

| Chapter | Mounted as |
|---|---|
| Hero | a night hanging scroll between two rollers: the name in pale and gold, the film gate a pale moon in its ink ring, buttons strokes of gold, the far country in gold along the foot (`Hero.astro` overrides the palette tokens for everything on it; `data-tone="dark"`) |
| Work | the storm kept (the smoke vortex — "that tornado" — he likes), on the same warm black with gold accents; films framed in black lacquer and a line of brocade |
| About | an album lying open: a gold-leaf leaf with the screen's pine and the portrait in its moon window, a paper leaf with the words, three slips along the foot, languages as seals cut in outline; opens from the spine |
| Path · Credentials · Capabilities · More · Contact | night scroll with the road · handscroll · hanging scrolls with seals · gold folding screen · night with moon and lanterns |
