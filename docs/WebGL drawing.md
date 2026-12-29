---
tags: [garden, engine, render, webgl, performance]
aliases: [WebGL, glInk]
---

# WebGL drawing

File: `src/engine/glInk.ts`. [[Engine core|GardenCore]] uses it whenever the browser has WebGL2. If it does not, Canvas 2D is used, [[Renderer#Stamps|stamps]] included.

## The idea

Canvas 2D rasterises every curve on the CPU: the more curves, the more work, and most fans on screen are tiny. With WebGL, the CPU **only records each curve** (its four control points, the width and the colour) and the GPU walks along it and draws it. Everything goes out in **two calls per layer**: one for the curves and one for the blots and rings.

```mermaid
flowchart LR
  R["GardenRenderer<br/>(the same traversal as always)"] -- "strokeStyle, lineWidth,<br/>bezierCurveTo, stroke…" --> B["InkBatch<br/>imitates a 2D context"]
  B -- "one instance per curve<br/>14 floats" --> C["curves"]
  B -- "ellipses, arcs" --> K["capsules<br/>9 floats"]
  C -- "bufferData" --> G["GLStage<br/>2 drawArraysInstanced per layer"]
  K -- "bufferData" --> G
  B -- "fillText / strokeText" --> T["Text list"]
  T --> O["2D layer on top<br/>(labels + fireflies)"]
```

> [!tip] The renderer did not change
> `InkBatch` answers the same calls as a 2D context (`strokeStyle`, `lineWidth`, `globalAlpha`, `beginPath`, `moveTo`, `bezierCurveTo`, `stroke`, `ellipse`, `arc`, `fill`, `fillText`…). The [[Renderer]] talks to it as to a canvas and does not know whether it is drawing with the GPU or in 2D. The only change is that stamps are switched off (`useSprites = false`), because they are no longer needed.

## Curves on the GPU

Each Bézier curve is an **instance** with 14 numbers: the four control points, the half width, the colour and the number of segments. The vertex shader uses `gl_VertexID` to know where on the curve it is (t) and on which side of the ribbon:

$$B(t) = (1-t)^3P_0 + 3(1-t)^2tP_1 + 3(1-t)t^2P_2 + t^3P_3$$

The normal comes from the derivative $B'(t)$, and the vertex is pushed half a width (plus the antialiasing) to one side or the other. The fragment shader only looks at the distance to the centre of the ribbon.

- **Segments by length**: one every ~5 screen px (shorter on sharper screens), between 2 and 32. It used to be ~14, and the arcs showed corners where they bend near the node; since the vertex count per curve is fixed, more segments cost no extra vertices. The CPU measures the length over the control polygon (three square roots per curve).
- **A single call** for all the curves: they are drawn with 66 vertices (32 segments); on a curve with few segments, the spare vertices all sit at t = 1. They are zero-area triangles that the GPU discards without painting anything. That keeps the **drawing order**: the red path stays above the grey lines.
- Each curve's ends are flat. The segments of a path share point and tangent, so the ribbon continues without a seam.

> [!info] Before and after
> The CPU used to split each curve into segments (up to 40 per curve) and upload 9 floats per segment. Now it uploads 14 per curve. In the same scene, about 4,900 instances became about 1,800–3,000, and the engine's work went from 2.7–3.2 ms to 1.7–2.2 ms per build.

## A capsule per blot

The ink blots on the nodes and the rings of the marked paths are still capsules. Each one is an **instance** with 9 numbers: ends, half width and colour. A 4-vertex rectangle is reused for all of them. The vertex shader orients it and widens it according to the width, and the fragment shader computes each pixel's distance to the segment to soften the edge:

$$\text{coverage} = \operatorname{clamp}\!\left(\frac{\tfrac{w}{2} - d}{\text{softness}} + \tfrac12,\ 0,\ 1\right)$$

- **Flat ends** (positive half width) for the segments of a stroke: neighbours share an exact edge and do not overlap.
- **Round ends** (negative half width) for the ink blots on the nodes.

> [!bug] The "beads" at the joins
> With round ends on every segment, two semi-transparent half circles overlapped at each join. As opacity added up, the ghost's curves looked dotted. With flat ends, the problem disappears.

Other details:
- **Thin lines**: a line thinner than one screen pixel is drawn one pixel wide and more transparent, so it keeps its visual weight without flickering.
- **Premultiplied alpha**: blending `ONE, ONE_MINUS_SRC_ALPHA`.

## Two layers on the same canvas

| Layer | Rebuilt | Drawn with |
|---|---|---|
| `ghost` ([[Ghost garden]]) | every 0.4–0.8 s | transform `(k, tx, ty)` in the shader, 1.8 px soft edge, alpha 0.42 |
| `main` | at most every 3 frames (see below) | transform `(k, tx, ty)`, 1 screen-pixel edge |

The ghost **slides** on the GPU between rebuilds: the shader multiplies its coordinates by `k` and adds `(tx, ty)`. It stays sharp and costs almost nothing.

With WebGL, the ghost's own canvas is no longer used and is hidden. The layers on screen are: backdrop, WebGL canvas and 2D layer (labels and fireflies).

## Reusing geometry between frames

Recording curves is almost all the CPU work left. That is why the main garden is **not rebuilt every frame**: it is rebuilt at most once every `REUSE_FRAMES = 3` frames, and in between the GPU slides and scales the batch it already has, just as with the ghost.

```mermaid
flowchart TD
  T[frame] --> D{forced?<br/>re-anchoring, quality, path}
  D -- yes --> B[rebuild]
  D -- no --> C{did the camera change<br/>or are fans missing?}
  C -- no --> S[touch nothing]
  C -- yes --> M{3 frames passed<br/>or a big jump?}
  M -- yes --> B
  M -- no --> X["slide: k = s/s₀<br/>t = W/2·(1−k) + (cx₀−cx)·s"]
```

- A "big jump" is a zoom of more than 4 % or a shift of more than 3 % of the screen: so an abrupt zoom never looks stretched.
- The labels on the 2D layer are drawn with the same transform, so they follow the branches.
- [[Adaptive quality]] measures only the frames that rebuild: the ones in between are almost free and would skew the average.
- `__garden.debug().buildRatio` says what share of frames rebuilt since the previous query. While drifting it is 0.33.
- It does not apply to Canvas 2D: there it always rebuilds.

## Safe start-up

`webglWorks()` tests the shaders on a **throwaway** canvas. If WebGL were requested from the real canvas and failed, that canvas would no longer accept the 2D fallback.

## Measurement (development machine)

Drifting at "Fast", quality level 3: the engine works 1.4 to 4 ms per frame with 4,000 to 6,500 segments and up to 229 fans. The GPU draws them in one call per layer. See [[Performance]].

## Related
- [[Renderer]]
- [[Design decisions#D-14 WebGL drawing]]
