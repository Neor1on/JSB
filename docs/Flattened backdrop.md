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

## Day and night papers

`PAPERS` holds what changes between the two themes: the paper colour and its two washes, the watermark's ink and opacity, how much rust shows, the vignette, the crop marks and the cyclic light.

| | Day | Night |
|---|---|---|
| Paper | `#f2ece0`, warm washes | `#15120e`, a pool of candle light and a dark corner |
| Watermark | sepia `#5a4127`, 9 % | old gold `#c9a46a`, 6.5 % |
| Rust | full | 45 % |
| Vignette | toasted edges | deep shadow |
| Cyclic light | warm **dusk** | cold **moonlight** |

Both watermark images are prepared at start-up, and each theme keeps **its own base** (per window size), so switching back and forth never rebuilds one.

### The other paper, ready in advance

The first composition of a paper is slow (the browser rasterises the huge watermark when the image is encoded: about 0.8 s on the development machine). So it must not happen when the visitor presses the switch:

- After each backdrop is shown, and after 1.2 s of quiet (`requestIdleCallback` when available), the **other theme's** backdrop is composed and kept (`spare`).
- `prepare(theme)` returns the image and a function that puts it on screen. If the spare is ready for this size, it is used at once. It may be some dusk steps behind; that is corrected 2 s later, once the change is over (`AFTER_SWITCH_MS`).
- The paper that is replaced **becomes the spare**: switching back and forth composes and encodes nothing.
- So the interface can change the paper, the inks and the CSS **in the same instant** (see [[Interface#Day and night]]).
- Images are encoded as **JPEG** (quality 0.92) instead of PNG: the backdrop is soft and opaque, and JPEG encodes several times faster.

## Dusk

It is cyclic: the paper warms up and cools down again every ~14 orders of magnitude of zoom, because the journey never ends. In `App.tsx`:

$$\text{step} = \operatorname{round}\left(\frac{1 - \cos(2\pi \cdot m / 14)}{2} \cdot 8\right)$$

where *m* is the log10 of the magnification relative to the present. By night, the same steps drive a moonlight glow (a cold blue-grey) instead of the warm tint.

## Related
- [[Interface]]
- [[Performance]]

### Ready for the opening

`ready()` resolves when the finished paper (with its watermark) is on screen and the other theme's is composed. The loading screen waits for it (see [[Interface#The opening]]).
