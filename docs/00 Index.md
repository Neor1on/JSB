---
tags: [garden, index]
aliases: [Index, MOC]
---

# The Garden of Forking Paths — Index

A website that draws, as an infinite fractal, the idea of Borges' story: each decision opens into many paths and each path opens again, forwards and backwards, with no beginning and no end.

> [!info] How to use this vault
> Open the `docs/` folder as a vault in Obsidian. Notes link to each other with `[[...]]`; the graph view shows how the modules relate. Diagrams are in Mermaid, which Obsidian renders on its own. Screenshots live in `docs/images/`.

## Map

```mermaid
flowchart LR
  I[Index] --> A[Architecture]
  A --> W[Worker and protocol]
  A --> C[Engine core]
  C --> J[Infinite garden and re-anchoring]
  C --> R[Renderer]
  C --> Q[Adaptive quality]
  C --> F[Ghost garden]
  R --> GL[WebGL drawing]
  U --> LO[Logic section]
  R --> TX[Life text bank]
  FN --> RN[Journey of a name]
  J --> G[Fan geometry]
  R --> G
  A --> U[Interface]
  U --> IS[Dynamic island]
  U --> FO[Flattened backdrop]
  U --> S[Soundscape]
  C --> FN[Navigation features]
  I --> D[Design decisions]
  I --> P[Performance]
```

## Notes

**Overview**
- [[Architecture]]: what each part does and how they connect
- [[Design decisions]]: a log of every decision, with the alternatives and why one was chosen
- [[Performance]]: the history of performance problems, how they were solved and how to measure
- [[Glossary]]

**Engine** (`src/engine/`)
- [[Worker and protocol]]: the engine runs on its own thread
- [[Engine core]]: `GardenCore`, the loop and the drift
- [[Infinite garden and re-anchoring]]: `Garden`, how an endless zoom in both directions works
- [[Fan geometry]]: `fan`, the shape of each decision
- [[Renderer]]: how each frame is drawn, with stamps and brush
- [[WebGL drawing]]: the GPU draws the paths; Canvas 2D fallback
- [[Adaptive quality]]
- [[Ghost garden]]

**Interface** (`src/`, `src/components/`)
- [[Interface]]: `App`, state, languages, day and night, and communication with the engine
- [[Dynamic island]]
- [[Flattened backdrop]]
- [[Soundscape]]
- [[Journey of a name]]: search by name, the guided card, crossing two names and "what if?"
- [[Logic section]]: the garden in predicate calculus, with live evaluation

**Content**
- [[Life text bank]]: the sentences of the decisions, by life stage, in Spanish and English

**Features**
- [[Navigation features]]: drift, steered zoom, random path, find your path, back to the present

## Running the project

```bash
npm install
npm run dev
```

The published site is at https://neor1on.github.io/JSB/. See [[Architecture#Publishing]].

With `?timer` in the URL (development only), the engine uses a timer instead of `requestAnimationFrame`: useful for testing with the tab hidden.

In the browser console, `await __garden.debug()` shows the quality level, the milliseconds per frame and how many fans and stamps were drawn. See [[Performance#How to measure]].
