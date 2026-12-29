---
tags: [garden, engine, performance]
---

# Adaptive quality

In `GardenCore.ts` (`QUALITY`, `adaptQuality`, `setQuality`).

On every frame the engine measures two things, with an exponential moving average:

- **frameMs**: the real time between frames. It reflects everything, GPU compositing included.
- **workMs**: how long the `tick` itself takes (engine CPU). With [[WebGL drawing#Reusing geometry between frames|geometry reuse]], only frames that rebuild are measured.

## Levels

| Level | max dpr | Paths per frame | Min. fan | New fans | Fireflies | Ghost |
|---|---|---|---|---|---|---|
| 0 | 0.75 | 500 | 5 px | 24 | 0 | off |
| 1 | 1 | 900 | 4 px | 30 | 16 | every 0.8 s |
| 2 | 1.25 | 1500 | 3 px | 36 | 28 | every 0.6 s |
| 3 | 1.5 | 2200 | 2.5 px | 40 | 40 | every 0.5 s |
| 4 | 2 | 3000 | 2 px | 40 | 48 | every 0.4 s |

It starts at level **0** if the machine has 4 cores or fewer, and at **1** if it has more. It climbs only when there is room to spare.

## Phones and tablets

Their screens have 2 or 3 device pixels per CSS px, so the table's dpr values, meant for laptops, were stretched up to three times and the arcs looked blurry. With a finger as the main pointer (`(pointer: coarse)`) and WebGL, the resolution comes from `HANDHELD_DPR` instead; everything else in each level stays the same.

| Level | 0 | 1 | 2 – 4 |
|---|---|---|---|
| max dpr | 2 | 2.5 | 3 |

- It never exceeds the screen's own dpr, nor 3.2 million pixels (`HANDHELD_MAX_PIXELS`), which keeps large tablets in check.
- The floor is 2 even at level 0: a phone in battery-saver mode runs at 30 fps, which the rules below read as slow, and it would otherwise stay blurry for good.
- Curves get more segments on sharper screens (`stepsFor` in `glInk.ts`), so their corners stay invisible. See [[WebGL drawing]].

## Rules

```mermaid
stateDiagram-v2
  [*] --> Measure
  Measure --> Slow: frameMs > 24 ms or workMs > 14 ms
  Measure --> Comfortable: frameMs < 18.5 ms and workMs < 5 ms
  Slow --> Drop: sustained 0.8 s
  Comfortable --> Climb: sustained 12 s and no drops in the last 45 s
  Drop --> Wait: level − 1
  Climb --> Wait: level + 1
  Wait --> Measure: 2.5 s
```

- Dropping is fast (0.8 s) and climbing is slow (12 s, and never within 45 s of a drop): staying slightly below is preferred to oscillating.
- Each level change resizes the canvases (`applySizes`) and adjusts the number of fireflies and the ghost's frequency.
- Quality is decided **at the start** of the frame: if the change clears the canvases, they are redrawn in that same frame.
- If the tab is in the background (more than 250 ms between frames), nothing is measured.

> [!bug] The flicker
> Quality used to be decided at the end of the frame. When the size changed, the canvas was cleared and that frame came out empty. Since the level also oscillated (dropping and climbing back after 6 s), the flash repeated every so often. Fixed by deciding at the start and by the hysteresis.

> [!note] Switched-off layers
> At level 0 the ghost and the fireflies are switched off, and the interface hides them with `display: none` (the `layers` event). So, besides not drawing them, the GPU does not have to composite them.

## Related
- [[Performance]]
- [[Renderer]]
