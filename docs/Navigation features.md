---
tags: [garden, features]
---

# Navigation features

They all live in [[Engine core|GardenCore]], except the fades and the labels, which belong to the [[Interface]].

## Drift

The camera descends on its own through decisions chosen at random, favouring the central paths. It has four speeds and resumes 3.5 s after the last interaction. See [[Engine core#Loop states]].

## Steered zoom

When **zooming in** (wheel, pinch or `+`), the point being magnified moves slightly from the cursor towards the nearest node where the fractal continues (`continuationNear`).

$$z = m + (t - m) \cdot 0.32 \cdot e^{-(d / 0.55\,\min(W,H))^2}$$

where *m* is the cursor, *t* the node and *d* the distance between them. The farther the node, the weaker the pull, so there is never an abrupt jump. Zooming out is not steered.

## Random path

From the fan being looked at, it picks between 4 and 7 children at random and travels to the last one with a continuous zoom. On arrival it waits 4.5 s before resuming the drift.

## Find your path

It only accepts **names**. The camera goes to that person's **first** decision and a card guides through the next ones, one per life stage. The details are in [[Journey of a name]].

- `searchPath(name)` validates, builds the six decisions, marks the path in red and travels to the first one.
- `crossWith(name)` and `whatIf(from, step, option)` mark a second life in blue.
- `trailGo(step, life)` travels to the requested decision and leaves it still: while the tour lasts, the drift waits (`guided`). Resuming the drift or closing the card releases it.
- The route **always starts from the present** (`presentRef`, re-expressed on every re-anchoring). If the present is more than 14 decisions away, the interface fades, goes back to the present and travels to the step.

## Back to the present

If the present is 14 decisions away or less, they are retraced with a continuous zoom of up to 4.2 s. If it is farther, a fade is used. On arrival, if rounding left the root on another fan, the exact present is set with `reset()`.

## Related
- [[Renderer#Marked paths]]
- [[Infinite garden and re-anchoring]]
