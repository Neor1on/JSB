---
tags: [garden, performance]
---

# Performance

> [!important] Design constraint
> The site must run smoothly on a **laptop without a dedicated GPU**. Every visual effect is suspect until measured.

## Where the time goes

```mermaid
flowchart LR
  F[A frame] --> L[Logic: camera, drift, re-anchoring<br/>cheap]
  F --> T[Canvas 2D strokes<br/>expensive: grows with the fans]
  F --> C[Layer compositing on the GPU<br/>expensive: grows with full-screen layers]
  T --> S[Stamps + simple brush → WebGL]
  C --> A[Flattened backdrop + hidden layers]
  F --> H[Thread shared with the interface]
  H --> W[Worker]
```

1. **Strokes**: each Canvas 2D curve is rasterised with antialiasing. Hundreds of fans of about 30 curves each add up to thousands of strokes per frame.
2. **Compositing**: each full-screen layer (a canvas or a `div` with opacity, blur or blending) is blended every frame. On an integrated GPU this weighs as much as drawing.
3. **Shared thread**: if drawing and the interface share a thread, a slow frame also stalls the menus.

## History

| Round | Symptom | Cause | Fix |
|---|---|---|---|
| 1 | Stutters at the second branch | CSS blurs, `multiply` blending, animated washes | Remove them; LRU cache; traversal with a budget |
| 2 | 0.2 to 1.4 s frames when crossing a decision | Giant ancestor curves | [[Renderer#Clipping giant curves]] |
| 2 | Spikes when a new level appears | O(n³) order of appearance per fan; mass generation | Order precomputed per `n`; cap on new fans per frame |
| 3 | The ghost came back and was heavy | Redrawn too often | Half resolution and its own quota |
| 4 | Still heavy | Thousands of strokes and six composited layers | **Stamps**, **simple brush**, **Worker**, **flattened backdrop**, **ghost as a snapshot** |
| 4 | 0.4 to 1.3 s tasks on the interface thread | The backdrop re-rasterised the labyrinth SVG at every dusk step | Base cached per window size |
| 5 | Periodic flashes | Undecoded backdrop; quality cleared the canvas at the end of the frame and oscillated | Decode first; quality at the start of the frame; hysteresis |
| 5 | Heavy on modest machines | Canvas 2D rasterises every curve on the CPU | **WebGL** (instanced capsules) and 16–24 paths |
| 6 | Request to use "much, much less" | Geometry rebuilt every frame; 460 KB of JavaScript; Google Fonts | **Geometry reused** 2 frames out of 3 ([[WebGL drawing#Reusing geometry between frames]]); island without `motion` (331 KB); local fonts; sound on demand |
| 12 | The day / night change dropped to about 25 fps on an integrated GPU | The day copies of the panels were cut with an animated `clip-path`, repainted every frame; the rays were drawn at every daybreak; labels drawn twice | One copy (the card) under an arc that only slides; texts and island change once each; rays drawn once while loading; labels drawn once; the circle waits for its first step to be painted. **60 fps**, as at rest (Iris Xe, 1522×770 at 1.25×); the first switch still drops a few frames |
| 11 | Panels, texts and ink changed colour before the circle reached them | The theme's variables and the palette switched all at once at the start | Day copies of the panels cut by the circle (replaced in round 12), and the garden recoloured in the shader with no rebuild |
| 10 | Request for a lighter day / night change, for modest PCs | An animated `clip-path` repainted the screen every frame; rim and rays as textures of up to 16 Mpx; two papers encoded per switch; animated shadows | **A disc moved only with `transform`**; 512 px images stretched (0.5 Mpx); the old paper kept as the spare. Main-thread work per switch about 45 % lower (≈ 280 → 160 ms over idle, 1920×1080) and no encoding |
| 9 | The day / night circle stuttered | A full-screen `backdrop-filter` re-coloured every frame | Only the old paper lingers, clipped by the circle; no filters |
| 8 | The night switch took almost 2 s to start | The first PNG encode of the new paper rasterised the watermark (~0.8 s) | The other theme's paper composed in advance at idle; a base per theme; JPEG instead of PNG |
| 7 | Request to stay as efficient as possible | The CPU still split every curve into segments | **Curves evaluated on the GPU** ([[WebGL drawing#Curves on the GPU]]) |

## How to measure

In the browser console:

```js
await __garden.debug()
```

| Field | Meaning |
|---|---|
| `mode` | (in `__garden.mode`) `worker` or `local` |
| `quality` | Current quality level (0–4). See [[Adaptive quality]]. |
| `renderer` | `webgl` or `canvas2d` |
| `segments` | Instances sent to the GPU in the last frame (WebGL only) |
| `frameMs` | Real time between frames (16.7 = 60 fps). Above 24, the machine cannot keep up. |
| `workMs` | Engine work in the frames that rebuild the geometry (CPU). |
| `buildRatio` | Share of frames that rebuilt the geometry since the previous query. While drifting, 0.33. |
| `fans` | Fans drawn in the last frame. |
| `stamped` | Of those, how many were stamps. |
| `sprites` | Stamps in memory (max. 500). |
| `paths` | Visible paths. |
| `skipped` | Fans left out because of the budget. |
| `cachedFans` | Fans in memory (max. 1200). |

> [!tip] To report a problem
> Copy the output of `await __garden.debug()` while it feels heavy. With a high `frameMs` and a low `workMs`, the bottleneck is GPU compositing; with a high `workMs`, it is the drawing.

## Reference measurements (development machine)

The other life beside, WebGL, 1280×720: over the trip and the approach (360 frames), none over 20 ms. `workMs` 3.8 ms.

Round 7, WebGL, drifting at "Medium": 1,800–3,000 instances (formerly about 4,900 segments), `workMs` 1.7–2.2 ms in the frames that rebuild, `buildRatio` 0.33.

Round 6, WebGL, drifting at "Medium": `buildRatio` 0.33 (formerly 1), `workMs` 2.7–3.2 ms in the frames that rebuild, about 4,800 segments. The initial JavaScript went from 460 to 331 KB (154 to 113 KB compressed).

Round 5, WebGL, Worker mode, drifting at "Fast": the engine works 1.4 to 4 ms per frame with 4,000 to 6,500 segments. Quality climbs to level 3 on its own.

Round 4, Worker mode, level 2–3, 20 s of drift at "Fast":
- Worker: `frameMs` ≈ 17.6 (≈ 57 fps, the display's cap), `workMs` 1–6 ms.
- Interface thread: **no long tasks** (after caching the backdrop base).
- Stamps: about 85 % of the fans drawn in a typical frame.

> [!warning] These are not your laptop's figures
> They were measured on the development machine. What counts is `__garden.debug()` on the real machine.

## Related
- [[Design decisions]]
- [[Adaptive quality]]
