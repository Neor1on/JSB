---
tags: [garden, interface, react]
aliases: [App]
---

# Interface (`App.tsx`)

`App` holds the interface state and connects everything: the engine (through `EngineHandle`), the [[Dynamic island]], the journey card, the [[Flattened backdrop]] and the [[Soundscape]].

## State

| State | Where it comes from | What for |
|---|---|---|
| `status` | the engine's `status` event | Bottom counter, margin notes ("Decision XLII · Old age", "Folio 7f3a·2c91"), magnification ×10ⁿ, dusk, the [[Logic section]] panel (uses `branches` and `trail`) |
| `running` | `running` event | Pause / Resume button and the island's amber dot |
| `speed` | the visitor; remembered in `localStorage` | Drift speed |
| `lang` | the visitor or the browser; remembered in `localStorage` | Site language. See [[#Languages]] |
| `theme` | the visitor or the system's dark mode; remembered in `localStorage` | Day or night. See [[#Day and night]] |
| `fx` | switching theme | The day / night circle (disc of paper, rim, rays or stars, sparks) |
| `sound` | the visitor | Sound on or off |
| `echo` | crossing every 3 decisions | Short sentence that appears and fades (stored as an index, so it follows the language) |
| `journey` | a search, a crossing or a "what if?" | Journey card (`JourneyCard`): the two lives, the active one, the step and where they part. See [[Journey of a name]] |
| `fading` | going back to the present or searching from very far | Stage fade |

## Flow of an event

```mermaid
sequenceDiagram
  participant M as Engine (Worker)
  participant A as App
  participant S as Soundscape
  participant B as Backdrop
  M-->>A: status {level: 3, magnitude: 5.2, seed}
  A->>S: update(log-zoom) · note(+1)
  A->>A: level a multiple of 3? → echo
  A->>A: setStatus → re-render
  A->>B: update(W, H, dusk step)
  M-->>A: motion {moving: false}
  A->>S: setMoving(false) → pause layer
```

## Commands to the engine

They all go through `engineRef.current` (an `EngineHandle`):
- **Immediate**: `setAuto`, `setSpeed`, `zoomBy`, `panBy`, `randomPath`, `clearTrail`, `clearSecond`, `setOcclusion`, `setLang`, `setTheme`, `sweepTheme`, `reset`.
- **With a reply (promise)**: `searchPath(name)`, `crossWith(name)` and `whatIf(from, step, option)` return the life (or the reason for rejecting it); `trailGo(step, life)` says whether it could travel; `returnToPresent()` says whether it could travel (if not, the interface fades).

## Languages

The site is **bilingual** (Spanish and English). The choice is in the island menu.

```mermaid
flowchart LR
  L["initialLang()<br/>localStorage, else navigator.language"] --> S[lang state]
  S --> CTX["LangContext<br/>(useLang in components)"]
  S --> T["STRINGS[lang]<br/>interface texts"]
  S --> C["SECTIONS[lang], ECHOES[lang]"]
  S --> E["engine.setLang(lang)<br/>drawn sentences and labels"]
  S --> D["document.lang, title, description"]
```

- `src/i18n.ts`: the `Lang` type, detection (`initialLang`) and saving (`saveLang`), and the React context.
- `src/strings.ts`: every interface text in both languages, including functions for sentences with names and numbers. Errors travel from the engine as **codes** (`'digits'`, `'noName'`…) and are translated here.
- `src/content.ts`: the reading sections and echoes, as `Record<Lang, …>`.
- The engine draws text too (sentences on the branches, path labels): `setLang` switches its language without rebuilding anything else.

> [!important] The language never changes a life
> Journey steps are stored as indices (stage, dilemma, option), not text, and the answers are always hashed on the **Spanish** question. Switching language only changes the words. See [[Journey of a name#Two languages]].

## Day and night

Two looks of the same manuscript: aged paper by day and, by night, the page by candlelight (dark chestnut paper, ivory ink, watermark in old gold, brighter fireflies, moonlight instead of dusk).

![Night mode with two crossed lives](images/night.jpg)

- **First visit**: an inline script in `index.html` reads the saved choice or, if there is none, the system's `prefers-color-scheme`, and sets `data-theme` on `<html>` **before the first paint**, so a night visit never flashes light paper. The engine also receives the theme at start-up (`EngineOpts.theme`).
- **Switching** (the sun/moon switch in the island or `N`): the change spreads **from the switch**, as a circle of light (an idea taken from the expanding toggle of Darkmode.js, made with light instead of colour inversion).

```mermaid
sequenceDiagram
  participant U as Visitor
  participant A as App
  participant B as Backdrop
  participant E as Engine
  participant M as Disc of paper
  U->>A: switch / N
  A->>B: prepare(other theme)
  B-->>A: ready (usually composed in advance)
  A->>A: day copy of the journey card, first step painted (2 frames)
  A->>E: sweepTheme (centre, radius, start time)
  A->>M: disc of day paper beneath the live garden
  par the same circle, from the same instant (0.65 s)
    M->>M: paper: the disc scales
  and
    A->>A: card: an arc slides over it; texts and island: one change each
  and
    E->>E: ink and labels: recoloured in the shader
  end
  Note over M: to day: a disc of the new paper grows from the switch<br/>to night: a disc of the old paper shrinks into it
```

  - **To day**: the new, lit garden appears inside a circle that grows from the switch until it covers the screen; a rim of light runs along its edge, as if everything were being lit up.
  - **To night**: the reverse. The old daylight shrinks back into the switch like a lamp going out, with a warm halo around its edge, and leaves the night behind.
  - **Everything changes with the edge**: inside the circle it is always day and outside always night, for the paper, the garden's ink, its labels, the panels and the texts. Nothing switches colour before the edge reaches it.
    - **Garden** (`sweepTheme` in `GardenCore.ts`, `Sweep` in `glInk.ts`): it stays live and nothing is rebuilt. The vertex shader turns each colour into its counterpart in the other palette, and the fragment shader picks one by the distance to the centre. Each label changes when the edge crosses its middle. The palette really changes when the circle ends.
    - **Panels and texts** (`dayUiOf` in `ThemeFx.tsx`): the page itself is the night's while it lasts, and what is inside the circle is marked `data-theme="day"`. So to day the page's own theme changes when the circle ends, and to night when it starts.
      - **Island and loose texts**: small, so each changes once, when the edge crosses its middle.
      - **Journey card** (`cutCard`): a still copy by day lies over it, inside an arc that sweeps it. The arc has the radius the circle has at the middle of the card and only **slides** outwards: a few px off at the corners, under the rim of light.
    - Two dead ends for the card, both measured: an animated `clip-path` on the copies repainted them at every frame (about 25 fps), and scaling them like the paper's disc made the GPU draw the text again at every scale (about 50 fps with stalls).
    - The readouts wait during the change (0.65 s), and the switch in the menu answers at once.
    - The circle starts once its first step is painted (two frames), so a slow machine waits a little instead of skipping the beginning. The page and the engine, on different threads, share the start time.
    - Without WebGL the garden has one ink at a time: it changes halfway through.
  - **The disc** (`ThemeDisc`, `runReveal`): a round box scales up or down while the paper inside it scales the opposite way, so the paper stays still and only the edge moves. Both are `transform` animations: the browser repaints nothing, and the GPU keeps going even if the main thread is busy. The two scales go in 60 geometric steps, close enough to cancel out to within 0.2 %.
  - Earlier attempts that were dropped:
    - **View Transitions**: the old page is a still picture, so while the garden moved the frozen branches jumped where the circle passed (and taking the picture cost a ~100 ms frame).
    - **A colour "mirror"** (`backdrop-filter: invert(1) hue-rotate(180deg)` over the page): it looked right, but re-colouring the whole screen every frame was far too heavy on an integrated GPU.
    - **A clipped layer** (an animated `clip-path` with a rippling, ink-like edge): the browser had to repaint the whole screen on the processor at every frame.
  - The fade under the bottom readouts steps aside during the change (it would switch colour all at once) and comes back in 0.4 s.
  - **Details** (`components/ThemeFx.tsx`, CSS `.theme-fx`), all made only of layers that move or fade (`transform`, `opacity`) and that exist only during the change:
    - **Rim of light** along the edge, in step with the circle. It and the rays are 512 px images stretched by the GPU: at full size they were textures of up to 16 million pixels.
    - **Sun rays** (to day): drawn once on a small canvas; they turn slightly and fade.
    - **Stars** (to night): 12 small lights that come on in the new night, twinkle and go out.
    - **Sparks**: 12 golden motes thrown out with the light (day) or pulled back into the switch (night).
    - **Live switch**: the knob jumps and a ring bursts from it, and the island catches the new light (warm by day, moonlight at night; at night, when the light reaches the switch).
  - The details wait (paused) until the circle starts (`is-run`). See the measurements in [[Performance]] (round 10).
  - With the `N` key the circle starts at the island.
  - The new paper is ready before it starts: the [[Flattened backdrop]] composes the other theme's paper in advance when things are quiet (see [[Flattened backdrop#The other paper, ready in advance]]).
  - With "reduce motion" the switch is instant.
- **Files**: `src/theme.ts` (detection, saving, `applyThemeToDocument`, which also updates `<meta name="theme-color">`), `src/engine/palette.ts` (the engine's inks) and the night variables in `styles.css`.
- **Cost**: none per frame. The garden is redrawn once. The paper that leaves is kept for the next switch, so nothing is composed unless the dusk moved meanwhile, and then 2 s later.

## Writing a name on touch screens

When the main pointer is a finger (`pointer: coarse`), a name is written in a **bar resting on the on-screen keyboard** (`components/NameBar.tsx`), with its button beside it. It serves both the menu's search and *Cross with another name*. With a mouse, the fields stay where they were.

- **Position**: the keyboard does not resize the page, only the part that is seen, so the bar follows the bottom edge of `visualViewport` (its `resize` and `scroll` events).
- **Focus**: it opens with `flushSync` inside the tap, because iOS only brings up the keyboard if the field gets the focus during the gesture. The text is over 16 px so iOS does not zoom in.
- **Errors** appear in the bar, above the field. The ×, Escape or tapping outside closes it, and the menu stays open behind.

## Keyboard shortcuts

| Key | Action |
|---|---|
| Space | Pause / resume |
| `+` / `-` | Zoom in / out (with [[Navigation features#Steered zoom|steered zoom]]) |
| Arrows | Move (with a journey open: previous / next decision) |
| `0` / Home | Back to the present |
| `[` / `]` | Slower / faster |
| `N` | Day / night |
| Esc | Close the journey |

They do not fire during [[Interface#The opening|the opening]], while typing or with the focus inside the island. `[` and `]` also work where the layout needs AltGr to type them (AltGr reports Ctrl + Alt, which are otherwise ignored).

The visitor finds them all in the island's **Keyboard** section (`KeyboardPanel.tsx`; texts in `strings.ts`): keys drawn as caps that light up when pressed, grouped by where they apply. Touch-only devices do not show it, and its icon is not in the compact pill. A new shortcut has to be added there too.

## Texts

`content.ts` holds the sections (The idea, The story, Why a fractal, Theory, Logic, About Borges, Keyboard) and the echoes. Decision sentences are in `lifeTexts.ts` ([[Life text bank]]); the dilemmas of a journey, in `lifeDecisions.ts`.

> [!warning] Copyright
> No text reproduces the story: they are original paraphrases and reflections. Borges' text is still protected and his heirs often enforce it. `Cuento.md`, at the root, is not part of the built site and is listed in `.gitignore`: it must not be pushed to the public repository.

## The opening

The page loads behind an **infinity sign**, drawn by `index.html` itself (inline HTML, CSS and script) so it is there before any other file arrives. It is made of five strands that part in the lobes and meet at the crossing, like the garden's paths, with three lights running along them. The lights are Web Animations of `transform` only, so they keep moving while the main thread is busy. The main strand **fills with ink** as things get ready.

```mermaid
sequenceDiagram
  participant H as index.html
  participant L as loader.ts
  participant B as Backdrop
  participant E as Engine
  H->>H: infinity and lights
  L->>L: fonts
  L->>B: ready() (both papers)
  L->>E: settled() (garden drawn, every fan generated)
  Note over L: each one inks a stretch of the line
  L->>E: openingLine()
  E-->>L: the first path, in screen px
  L->>L: paper appears, the line uncurls onto that path (1.5 s)
  L->>L: the garden grows from its first decision (1.3 s)
  L->>E: begin() (the drift starts)
```

- **Uncurling**: both the infinity and the garden's first path are described by the *direction* of the line at each step. Interpolating directions (not points) makes it open like a thread instead of collapsing on itself. It ends exactly on the path the engine draws, so the change from one to the other is not seen.
- **Growing**: a circle clip on `.layers`, centred on the first decision; the interface comes in at the same time (`.is-arriving`).
- The other theme's paper is composed here too, so even the first day / night switch is immediate.
- It lasts at least 1.7 s before opening. If something never loads, the page opens anyway after 9 s; a resource that fails does not block it.
- With "reduce motion": a still infinity and a short fade. Without JavaScript the loader is hidden.
- Files: `index.html`, `src/loader.ts`, and `settled`, `openingLine` and `begin` in `GardenCore`.

## Related
- [[Dynamic island]]
- [[Worker and protocol]]
