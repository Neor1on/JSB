---
tags: [garden, engine]
aliases: [GardenCore]
---

# Engine core (`GardenCore`)

File: `src/engine/GardenCore.ts`. It is the heart of the system and **does not touch the DOM**, so it runs the same in the [[Worker and protocol|Worker]] or on the main thread.

## What it holds

- Two [[Infinite garden and re-anchoring|gardens]]: the **main** one (seed `0x1941`) and the **ghost** (`0x2b0d`).
- Two [[Renderer|renderers]], one per garden, and the fireflies (`Motes`).
- The **camera** (`main.cam`) and its **goal** (`goal`).
- The automatic **drift** (segments `segA → segB`).
- The **trips** (to the present, at random, to a step of a marked life).
- Up to two **marked lives** (red and blue) and the guided tour. See [[Journey of a name]].
- The [[Adaptive quality|quality]] control.
- The **language** of the drawn texts (`setLang`), which only swaps the sentence function and the path labels.
- The **palette** (`setTheme`): day or night inks. See [[#Day and night]].

## The camera

A `Frame` is `{ cx, cy, s }`: the centre, in root-fan coordinates, and the scale in CSS pixels per unit. The camera never jumps: each frame it approaches `goal` with a **pure zoom** (`zoomInterp`).

> [!note] Pure zoom
> Between two framings A and B there is a world point that stays fixed on screen. The scale advances in logarithmic space, so the perceived speed is constant, whether going from 1× to 2× or from 1000× to 2000×.
> $$s(t) = s_A^{1-t}\, s_B^{t} \qquad P = \frac{s_B c_B - s_A c_A}{s_B - s_A} \qquad c(t) = P + (c_A - P)\frac{s_A}{s(t)}$$

## Loop states

```mermaid
stateDiagram-v2
  [*] --> Wait: reset (2.4 s)
  Wait --> Drift: the wait ends
  Drift --> Manual: wheel / drag / pinch
  Manual --> Drift: 3.5 s untouched
  Drift --> Paused: Pause button
  Paused --> Drift: Resume button
  Manual --> Drift: Resume button (at once)
  Drift --> Trip: random / search / back to the present
  Manual --> Trip
  Trip --> Wait: arrival (4.5 s; 2.4 s at the present)
  Trip --> Guided: arrival at a journey step
  Guided --> Trip: next / previous step
  Guided --> Wait: journey closed or drift resumed
  Trip --> Manual: any interaction
```

Each frame (`tick`):

1. Computes `goal` according to the state:
   - **Trip**: pure zoom from A to B with smooth acceleration (`easeInOut`).
   - **Drift**: advances along the current segment; when done, picks the next child (`pickChild`, favouring the central paths so it does not escape through the edges).
   - **Manual**: input moves `goal`; the camera follows it quickly.
2. Brings the camera closer to `goal`.
3. Computes how much the camera moved (`ratio`, `dx`, `dy`) for the parallax of the ghost and the fireflies.
4. **Re-anchors** if needed (see [[Infinite garden and re-anchoring]]) and transforms every stored framing into the new coordinate system.
5. Emits events: `status` (level, magnification and folio), `running` and `motion`.
6. Updates the [[Ghost garden]] and draws the main one **only if the camera changed** (and, with WebGL, rebuilds its geometry only every few frames: see [[WebGL drawing#Reusing geometry between frames]]).
7. Measures the time and adjusts the [[Adaptive quality|quality]].

## Events it emits

| Event | When | What the interface uses it for |
|---|---|---|
| `status` | The level, the magnification (in 0.1 steps of log10) or the decision changes | Counter, margin notes, dusk, echoes, sound |
| `running` | The drift starts or stops moving (even when the mouse holds it) | Pause / Resume label and amber dot |
| `motion` | The camera starts or stops moving | Pause layer of the music |
| `interact` | Any manual interaction | Hide the hint |
| `layers` | Quality switches the ghost or the fireflies on or off | Hide empty canvases |

## Day and night

Every colour the engine paints comes from `src/engine/palette.ts`: a `Palette` per theme with the main and ghost inks (`InkStyle`: far and near colours, width, label halo), the ghost's opacity on the GPU, the two lives' inks (`rubric`, `ironGall`) and the fireflies' brightness (`glow`).

`setTheme(theme)`:
1. gives each [[Renderer]] its new `InkStyle` (`setStyle` recomputes the 32 tones and drops the Canvas 2D stamps, which carry the old ink);
2. sets the fireflies' `glow`;
3. drops the [[Ghost garden]] snapshot so it is redrawn in the new ink;
4. recomputes the marked lives with the new colours (`refreshTrails`) and marks the frame dirty.

It costs one rebuild; nothing changes per frame. The theme also arrives at start-up (`opts.theme`), so the first frame is already drawn in the right ink.

## Drift speed

`LOG_SPEED = 0.3` log-zoom units per second, multiplied by the chosen speed (1.5 / 1.75 / 2.0 / 3.5 for Very slow / Slow / Medium / Fast). One decision is about 3.7 units (the zoom factor between a fan and its child is around 40). At "Medium" that gives about 6 seconds per decision.

## Related
- [[Navigation features]]
- [[Adaptive quality]]

With the day / night circle the page calls `sweepTheme` instead: the GPU recolours each side of the edge while the circle runs, and the palette changes as above when it ends (see [[Interface#Day and night]]). `setTheme` alone is for reduced motion.

`setTheme` returns a promise that resolves once a frame in the new ink is on the canvas: it registers a waiter in `frameWaiters`, counted down at the start of each frame (a frame that starts means the previous one has been committed).

## The page's opening

The engine starts on `hold`: it draws the present but does not drift. `settled()` resolves once every fan on screen is generated and drawn; `openingLine()` returns the path that leads to the present, sampled in screen px from the parent fan's curve; `begin()` lets the drift start. See [[Interface#The opening]].
