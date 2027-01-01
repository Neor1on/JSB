---
tags: [garden, architecture]
---

# Architecture

The project is a **React + TypeScript** app (built with Vite) that draws the fractal with **WebGL2** (or, if it is not available, with Canvas 2D). It has two clearly separated halves:

1. **The interface** (main thread): React, the [[Dynamic island]], the texts, the [[Flattened backdrop]] and the [[Soundscape]].
2. **The engine** (a [[Worker and protocol|Web Worker]]): the camera, the drift, the gardens and all the drawing.

> [!important] Why two threads
> Drawing is the heavy part. If it shares a thread with the interface, a slow frame also stalls the menus and the text. In the Worker, even if a frame is late, the island keeps responding. See [[Design decisions#D-09 Draw on a separate thread]].

## Overview diagram

```mermaid
flowchart TB
  subgraph Main["Main thread (interface)"]
    App["App.tsx<br/>state, language and shortcuts"]
    Island["Island.tsx<br/>dynamic-island menu"]
    Card["JourneyCard.tsx<br/>a name's journey"]
    GC["GardenCanvas.tsx<br/>creates the 3 canvases"]
    EC["EngineClient.ts<br/>translates DOM events"]
    BD["backdrop.ts<br/>flattened backdrop"]
    SS["soundscape.ts<br/>sound (loaded on demand)"]
    App --> Island
    App --> Card
    App --> GC --> EC
    App --> BD
    App --> SS
  end

  subgraph Worker["Web Worker (engine)"]
    WK["worker.ts"]
    Core["GardenCore.ts<br/>camera · drift · quality · lives"]
    MainG["Garden (main)"]
    Ghost["Garden (ghost)"]
    R1["GardenRenderer"]
    R2["GardenRenderer (ghost)"]
    Motes["Motes (fireflies)"]
    Fan["fan.ts<br/>geometry + memory"]
    WK --> Core
    Core --> MainG & Ghost
    Core --> R1 & R2 & Motes
    MainG --> Fan
    R1 --> Fan
  end

  EC -- "commands and input<br/>(postMessage)" --> WK
  WK -- "events: status, pause,<br/>motion, layers" --> EC
  EC -. "OffscreenCanvas<br/>(transferred once)" .-> WK
```

## Files

| File | Thread | Role |
|---|---|---|
| `src/App.tsx` | main | Interface state, language, keyboard shortcuts, echoes, the journey state. See [[Interface]]. |
| `src/components/Island.tsx` | main | Dynamic-island menu. See [[Dynamic island]]. |
| `src/components/JourneyCard.tsx` | main | The card of a name's journey. See [[Journey of a name]]. |
| `src/components/LifeBraid.tsx` | main | The plan of two lives on the card. See [[Journey of a name#The braid]]. |
| `src/components/GardenCanvas.tsx` | main | Creates the three canvases and the engine. |
| `src/engine/EngineClient.ts` | main | Picks Worker or local fallback; translates mouse and wheel into commands. See [[Worker and protocol]]. |
| `src/engine/protocol.ts` | both | Message types. |
| `src/engine/worker.ts` | worker | Receives the canvases and creates the core; loads the font. |
| `src/engine/GardenCore.ts` | worker | Loop, camera, drift, trips, quality, ghost, marked lives. See [[Engine core]]. |
| `src/engine/Garden.ts` | worker | Infinite garden and re-anchoring. See [[Infinite garden and re-anchoring]]. |
| `src/engine/fan.ts` | worker | Geometry of each fan and its memory. See [[Fan geometry]]. |
| `src/engine/renderer.ts` | worker | Per-frame traversal and drawing. See [[Renderer]]. |
| `src/engine/glInk.ts` | worker | Batches of curves and capsules, drawn with WebGL2. See [[WebGL drawing]]. |
| `src/lifeTexts.ts` | worker | Sentences of the decisions by life stage (es / en). See [[Life text bank]]. |
| `src/lifeDecisions.ts` | both | Dilemmas of a name's journey, the common garden, name validation. See [[Journey of a name]]. |
| `src/components/LogicPanel.tsx` | main | Live evaluation of formulas. See [[Logic section]]. |
| `src/places.ts` | both | The place each choice leads to. See [[Journey of a name#Where two lives meet again]]. |
| `src/engine/meeting.ts` | worker | The other life beside each decision, and where they meet. See [[Journey of a name#The other life beside]]. |
| `src/engine/motes.ts` | worker | Fireflies. |
| `src/engine/random.ts` | both | Deterministic randomness (`hash32`, `rng`, `smoothstep`). |
| `src/engine/soundscape.ts` | main | Sound. See [[Soundscape]]. |
| `src/backdrop.ts`, `src/paper.ts` | main | Flattened backdrop and rust. See [[Flattened backdrop]]. |
| `src/i18n.ts` | main | Site language: detection, saving, React context. See [[Interface#Languages]]. |
| `src/components/KeyboardPanel.tsx` | main | The Keyboard section: every shortcut, with keys that light up when pressed |
| `src/components/NameBar.tsx` | main | The field for a name on touch screens, resting on the keyboard. See [[Interface#Writing a name on touch screens]]. |
| `src/components/ThemeFx.tsx` | main | The day / night change: the disc of paper, rim, rays or stars, sparks |
| `src/loader.ts` | main | The opening: waits for every resource and uncurls the infinity into the garden's first path |
| `src/theme.ts` | main | Day or night: detection, saving, applying to the page. See [[Interface#Day and night]]. |
| `src/engine/palette.ts` | both | The engine's inks for each theme. See [[Engine core#Day and night]]. |
| `src/strings.ts` | main | Interface texts in Spanish and English. |
| `src/content.ts` | main | Reading sections and echoes, in both languages. |

## Publishing

The site lives at https://neor1on.github.io/JSB/. `.github/workflows/pages.yml` builds and publishes it on every push to `main`; it can also be started by hand from the repository's *Actions* tab.

```mermaid
flowchart LR
  P[push to main] --> B["npm ci<br/>npm run build"]
  B --> D[dist/]
  D --> G[GitHub Pages]
```

- **Only `dist/` is published**: neither the notes nor the source code are part of the site.
- **Relative addresses**: Pages serves the site inside `/JSB/`, not at the root of the domain, so `vite.config.ts` sets `base: './'`. See [[Design decisions#D-25 Published on GitHub Pages]].
- **One setting on GitHub**: *Settings → Pages → Source* must be *GitHub Actions*.

## Layers on screen

From bottom to top, **with WebGL**:

1. **Backdrop**: a single static image as the stage's `background-image`.
2. **WebGL canvas**: the ghost garden (blurred, at 42 %) and the main one, on the same canvas. It also receives the mouse.
3. **2D layer**: labels and fireflies.
4. **Interface**: margin notes, echoes, journey card, island and bottom readouts.

**With Canvas 2D** (fallback) there is one more canvas: the ghost's, at half resolution. Canvases with no content are hidden with `display: none` (the `layers` event), so the GPU does not composite them.
