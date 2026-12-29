---
tags: [garden, engine, render, performance]
aliases: [GardenRenderer, Render]
---

# Renderer (`GardenRenderer`)

File: `src/engine/renderer.ts`. It traverses the garden and draws it onto a "context". That can be a real 2D canvas (fallback) or an `InkBatch` that imitates one and records everything for the GPU. See [[WebGL drawing]].

## Breadth-first traversal with a budget

Each frame starts at the base fan (two ancestors above the root) and proceeds **from largest to smallest** with a queue:

```mermaid
flowchart TD
  A[Queue the base fan] --> B{Budget left<br/>and fans in the queue?}
  B -- no --> Z[Labels and done]
  B -- yes --> C[Take the next one]
  C --> D{Too small or<br/>off screen?}
  D -- yes --> B
  D -- no --> E{Already generated or<br/>room to generate it?}
  E -- no --> P[Mark pending<br/>and redraw next frame] --> B
  E -- yes --> F{h < 64 px and<br/>no special marks}
  F -- yes --> S[Stamp]
  F -- no --> T[Stroke paths<br/>with simple or full brush]
  S --> H[Queue visible children]
  T --> H
  H --> B
```

If the machine cannot keep up, what is lost is the microscopic background detail and never the main structure. The budget (`paths`) and the minimum size (`minFan`) are set by the [[Adaptive quality]].

## Stamps

> [!note] Canvas 2D only
> With WebGL, stamps are switched off (`useSprites = false`): the GPU draws all the curves at once and stamping images adds nothing.

> [!tip] The biggest gain in Canvas 2D
> Most fans on screen are tiny. Each used to be stroked curve by curve **every frame**. Now a fan under 64 px is drawn **once** as an image (its "stamp") and then stamped with `drawImage`.

- **Key**: `seed × 128 + step`. Steps advance every 16 % of size; within a step the stamp is stretched up to ±8 %, imperceptible at that size.
- **Real geometry**: each stamp is the true fan, not a template. So the children, which are queued with the real geometry, fit perfectly and there are no jumps when switching from stamp to stroke.
- **Memory**: up to 500 stamps (LRU). The canvases of discarded stamps are recycled.
- **Quota**: up to 36 new stamps per frame; the rest are stroked normally and stamped in the following frames.
- **Resolution**: if the `dpr` changes (because of quality), all stamps are discarded.
- Fans of a **marked path** or of a **decision already crossed** are never stamped, because they carry special ink.

## Brush

Each path has 4 segments (see [[Fan geometry#One path, four segments]]):

| Fan size | Brush | Strokes per fan |
|---|---|---|
| < 64 px | stamp (simple brush, already drawn) | 0 (one `drawImage`) |
| 64–180 px | **simple**: one stroke of width 1.18 | 1 |
| ≥ 180 px | **full**: 4 widths (1.75 → 1.35 → 1.0 → 0.68) | 4 |

All the paths of the same width are grouped into **a single** `stroke()`.

## Clipping giant curves

A curve of an ancestor can measure millions of pixels. The browser subdivides it by its total length even if only a piece is visible, and that froze the frame (up to 1.4 s). `traceCubic` splits curves longer than 2400 px with de Casteljau and strokes only the pieces whose hull touches the screen.

## Ink

- **By distance**: a precomputed palette of 32 tones, from the `far` colour to the `near` one of the current `InkStyle` (by day, light sepia to almost black; by night, dim brown to ivory), and the width grows with size. `setStyle` swaps it (see [[Engine core#Day and night]]).
- **Enlarged tiny fans**: below 48 px they are drawn somewhat larger (up to ×1.85) so they read as brushstrokes; the enlargement fades out continuously.
- **Blots on the nodes**: each node over 22 px carries an irregular ellipse of ink.

### Fading paths
At decisions already crossed (the `chain` from `drawBase`), the path taken keeps its ink and the others drop to 42 % (those of the last decision fade gradually). All the descendants inherit that opacity.

### Marked paths
Up to two paths: the first in rubrication red and the second in iron-gall blue (`rubric` and `ironGall` of the palette: `rgb(168, 58, 34)` and `rgb(46, 74, 112)` by day, lifted to `rgb(228, 112, 84)` and `rgb(132, 170, 218)` by night). They are thicker and visible even when the fan is tiny. Each node carries a ring per path and a label (`“Ana María” · 3/6`, with the quotation marks of the current language; `· end` on the destination). Each option of the decision sits on its branch: those taken in their path's ink, the rest in ordinary ink. If both paths take the same branch, the blue goes underneath and wider. See [[Journey of a name]].

## Labels

- **Fragments**: sentences from the [[Life text bank]], according to the stage of the fan's level (each child inherits its parent's level + 1), in the current language. They appear only within a band of scale (460–4400 px); at most 3 are shown.
- With WebGL, texts are not drawn on the GPU: they are recorded and drawn on the 2D layer on top.
- **Path labels**: they go apart, are always shown (up to 12) and have a paper-coloured halo (`InkStyle.halo`, dark at night) so they read over the lines.

## Related
- [[Adaptive quality]]
- [[Performance]]
