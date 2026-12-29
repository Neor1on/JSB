---
tags: [garden, interface, performance]
aliases: [Backdrop]
---

# Flattened backdrop

Files: `src/backdrop.ts`, `src/paper.ts`.

## Idea

Everything decorative and static in the background is composed into **a single image**, used as the stage's `background-image`:

- the paper and its two warm washes;
- the dusk tint;
- the watermark (the 1709 labyrinth, huge, rotated −4° and at 9 %);
- the rust spots at the edges and the cup ring;
- the vignette;
- the crop marks in the corners.

> [!important] Why
> There used to be six full-screen layers (the watermark also rotated). The integrated GPU had to blend them all every frame, even though they did not change. Now there is one layer. See [[Design decisions#D-10 Flatten the backdrop]].

## Two levels

```mermaid
flowchart LR
  subgraph Once per window size
    P[Paper + washes] --> Base
    WM[SVG watermark] --> Base
    OX[Rust] --> Base
    V[Vignette + marks] --> Base
  end
  Base --> C[Copy base]
  D[Dusk tint<br/>step 0…8] --> C
  C --> PNG[toBlob → URL] --> CSS[background-image]
```

- The **base** is composed only when the window size changes. Rasterising the huge labyrinth SVG is the expensive part: the first version did it on every step and caused tasks of up to 1.3 s on the interface thread.
- Each **dusk step** (there are 8) only copies the base and adds two gradients.
- The resolution cap is 1.5×: the backdrop is soft and needs no more.

## Dusk

It is cyclic: the paper warms up and cools down again every ~14 orders of magnitude of zoom, because the journey never ends. In `App.tsx`:

$$\text{step} = \operatorname{round}\left(\frac{1 - \cos(2\pi \cdot m / 14)}{2} \cdot 8\right)$$

where *m* is the log10 of the magnification relative to the present.

## Related
- [[Interface]]
- [[Performance]]
