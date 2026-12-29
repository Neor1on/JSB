---
tags: [garden, engine, mathematics]
aliases: [Garden, re-anchoring]
---

# Infinite garden and re-anchoring (`Garden`)

File: `src/engine/Garden.ts`.

## The problem

An infinite zoom does not fit in floating-point numbers: after a few decisions the scale would be 10³⁰ and all precision would be lost.

## The solution: always near the origin

The camera lives **in the coordinate system of a nearby fan**, the *root*. When the camera enters a child, that child becomes the root and everything is re-expressed in its coordinates. When it zooms out, the root climbs to its parent. The numbers always stay in a comfortable range.

```mermaid
sequenceDiagram
  participant Cam as Camera
  participant G as Garden
  Note over G: root = R, camera in R's coords
  Cam->>G: zoom towards child C (relative scale cs ≈ 1/40)
  G->>G: centre inside C's box and s·cs ≥ 0.4·s0?
  G->>G: push(R to ancestors) · root = C · level+1
  G->>Cam: cam' = ((cx − x1)/cs, (cy − y1)/cs, s·cs)
  Note over G: goal, segments, trips, present… are transformed too
  Cam->>G: zoom out (s < 0.16·s0) or sideways exit
  G->>G: pop(ancestor) · root = parent · level−1
  G->>Cam: cam' = (x1 + cx·cs, y1 + cy·cs, s/cs)
```

### Conditions

- **Descend** into child *i* if the visual centre falls in its box (`x ∈ [x1 − 0.1·cs, x1 + 1.5·cs]` and `|y − y1| ≤ spacing/2`) and the child already fills at least 40 % of the framing.
- **Ascend** if the root fills less than 16 % of the framing, **or** if the centre left the root's box by a side (`outsideRoot`).

> [!bug] The sideways exit
> The level used to climb only when zooming out. If the camera left by a side (a drag or a trip's trajectory), it stayed anchored to a fan that no longer contained the view: the counter was wrong and the screen could end up empty. `outsideRoot` uses the same box as the descent, with a 0.03 margin, so climbing and descending never alternate endlessly.

## An invented past

There is no limit backwards either. When an ancestor that does not exist is needed, `ensureAncestors` **invents** it:

1. The parent's seed comes from the child's: `parent = hash32(child, 0x51a7)`.
2. The index of the path leading to the child is deterministic too.
3. `setChildOverride(parent, index, child)` records that this path of the parent flows into the fan that already existed, without changing its shape.

The same present always has the same past. Stored ancestors are capped at 200; the oldest are forgotten (`clearChildOverride`) and rebuilt if revisited.

## What is drawn

`drawBase()` starts **two ancestors above** the root. So the neighbouring paths stay visible even when the camera is deep inside. It also returns the `chain`: at each decision already crossed, which path was taken and how much ink the others keep (`PAST_INK = 0.42`). That is how [[Renderer#Fading paths|the paths not taken fade]].

## Other functions

- `framing(ref)`: the ideal framing of a fan (fills the screen, centred at x = 0.58).
- `focusFan()`: the fan being looked at (to resume the drift).
- `continuationNear(x, y)`: the nearest node where the fractal continues (for the [[Navigation features#Steered zoom|steered zoom]]).
- `applyScreenMotion(ratio, dx, dy)`: applies a screen motion to another camera (used by the [[Ghost garden]]).

## Related
- [[Fan geometry]]
- [[Engine core]]
