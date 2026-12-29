---
tags: [garden, engine, geometry]
aliases: [fan]
---

# Fan geometry (`fan.ts`)

File: `src/engine/fan.ts`. A **fan** is the unit of the fractal: the instant of a decision.

## Local coordinates

- The entry node is at `(0, 0)` and the total height is 1 (`y ∈ [−0.5, 0.5]`).
- It has between **16 and 24 paths** (formerly 22 to 36; see [[Design decisions#D-15 Fewer paths per fan]]), separated by `spacing = 1/(n − 1)`.
- Each path ends at `(x1, y1)` (with `x1 ≈ 1 ± 0.1`), where a child of scale `childScale ≈ 0.64–0.70 · spacing` is born. So the children fit between their neighbours.

```mermaid
flowchart LR
  N(("node (0,0)")) -- "S-curve" --> XS["(xs, y)"]
  XS -- "wave<br/>(2 halves)" --> X1["(x1, y1)"]
  X1 --> H(("child fan<br/>scale childScale"))
```

## One path, four segments

1. **S-curve** from the node: it leaves level and arrives level at its height `y` at `xs`. Controls at `(xs/2, 0)` and `(xs/2, y)`.
2. **Wave** up to `(x1, y1)`, with a horizontal tangent at both ends.

Each curve is split in half with **de Casteljau** (`split`), giving 4 segments. They are precomputed in `p.seg` (24 numbers) and used for the tapering brush: each segment with a different width. See [[Renderer#Brush]].

## Order of appearance

When zooming in, paths appear gradually. `rank` sets the order: first the central one, then always the one farthest from those already chosen (farthest-point sampling). Since that order depends only on `n`, it is computed **once per `n`** (`rankOrder`), not per fan.

Each path's visibility depends on the on-screen size `h`: `rankAlpha(rank, h) = smoothstep(2.1·k, 3.8·k, h)` with `k = rank + 1`.

## Seeds and determinism

Everything comes from a 32-bit seed and the `mulberry32` generator (`random.ts`):

- `n`, the heights, the waves and the children's scales.
- Each child's seed: `childSeedOf(parent, i) = hash32(parent, i + 1)`, except for invented pasts (see [[Infinite garden and re-anchoring#An invented past]]).

Returning to a place already visited rebuilds **exactly** the same thing.

## Memory

> [!info] Only what is seen exists
> `getFan` keeps fans in a `Map` that preserves the order of use. Beyond 1200, the 300 oldest are forgotten. `tryGetFan` also limits how many **new** fans are generated per frame (set by quality: 24 to 40). Those that do not fit are generated in the next frame, so half a level is never created at once.

## Related
- [[Renderer]]
- [[Infinite garden and re-anchoring]]
