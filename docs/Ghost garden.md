---
tags: [garden, engine, performance]
---

# Ghost garden

In `GardenCore.ts` (`updateGhost`). It is a second garden, in sepia and blurred, moving behind the main one at half speed. It stands for **other people's lives**, which fork at the same time as ours.

## Motion

- **Parallax**: every frame, the main garden's motion is applied to its camera with exponent 0.5 (`ratio^0.5`, `dx·0.5`, `dy·0.5`).
- **Attraction**: it lets itself be gently pulled towards its nearest fan, so it never ends up staring at the void between two paths.
- It has its own re-anchoring, because it is infinite too.

## A snapshot that slides

> [!tip] Almost free
> It is not drawn every frame. Every 0.4 to 0.8 s (depending on quality) a **snapshot** is taken: a drawing 50 % larger than the screen and at half resolution. In the frames in between, only that image is **stamped**, shifted and scaled by how much the camera has moved since.

If the ghost's camera has scale `s` and centre `c`, and the snapshot was taken with `s'` and `c'` on a canvas of `Ws × Hs` (with margin `m = 0.25`):

$$k = \frac{s}{s'} \qquad t_x = \frac{W}{2} + (c'_x - c_x)\,s - \frac{W_s}{2}\,k$$

and the snapshot is drawn with the transform `scale k, translation (tx, ty)`.

The snapshot is redone early if the zoom changed beyond ×0.75–×1.6 or if the shift eats 80 % of the margin.

```mermaid
flowchart LR
  T[Every frame] --> M[Move the ghost's camera]
  M --> Q{Snapshot expired<br/>or out of margin?}
  Q -- yes --> R[Draw snapshot<br/>1.5× screen, dpr 0.5]
  Q -- no --> E
  R --> E[Stamp the snapshot<br/>with scale k and translation]
```

## With WebGL

The snapshot is not an image but a **batch of curves** on the GPU (the `ghost` layer of [[WebGL drawing]]). Between rebuilds, the shader applies the same transform `(k, tx, ty)`. The result is sharp, with a 1.8 px soft edge and 0.42 opacity, and the ghost's own canvas is no longer used.

## Look (Canvas 2D)

The canvas has half the screen's resolution and CSS stretches it: upscaling softens it for free, with no blur filters, which were expensive. The opacity (0.42) is also set by CSS.

## When it comes forward

Once two marked lives part, at each decision a fan with this garden's ink approaches with the other life, and where they meet its branch joins the end of the one on screen. It is not part of the snapshot: it has its own layer. See [[Journey of a name#The other life beside]].

## Related
- [[Engine core]]
- [[Design decisions#D-11 Ghost garden as a snapshot]]
