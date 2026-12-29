---
tags: [garden, interface]
---

# Dynamic island

File: `src/components/Island.tsx`. It imitates **how** Apple's dynamic island works: a pill that transforms.

## States

```mermaid
stateDiagram-v2
  [*] --> Pill
  Pill --> Menu: mouse over / tap
  Menu --> Pill: mouse out (260 ms) / Esc / click outside
  Menu --> Reader: pick a section
  Reader --> Menu: back arrow
  Reader --> Pill: close / Esc / click outside
  Menu --> Pill: random / search / back to the present
```

- **Pill**: the logo (the 1709 labyrinth), the section icons and the amber dot that pulses while the drift moves. On narrow phones (under 460 px), only the logo and the dot.
- **Menu**: sections, "Random path", the name search, speed, **language** (Español / English) and controls (pause, sound, back to the present).
- **Reader**: the chosen section, with its own scrolling.

> [!note] It does not close while typing
> If the focus is in the search box, moving the mouse away does not close the island.

> [!note] The search only accepts names
> If what was typed is not a valid name, the reason appears below ("A name has no numbers.") and nothing is searched. See [[Journey of a name]].

## Animation

CSS only, no animation library (it used to use `motion`, about 130 KB of JavaScript).

```mermaid
sequenceDiagram
  participant U as User
  participant I as Island
  participant P as Visible pane
  U->>I: opens the menu
  I->>P: mounts the new pane (pane-in fade)
  I->>P: ResizeObserver measures its size
  P-->>I: width and height
  I->>I: sets width/height → CSS transition
```

- The island takes the **measured size** of the pane it shows and transitions to it with `cubic-bezier(0.32, 1.22, 0.42, 1)`: it overshoots slightly and comes back, like a spring.
- The pane stays **centred** while the island grows around it, as in the dynamic island.
- The new pane enters with a slight blur and scale (`@keyframes pane-in`). Leaving is not animated.
- The first measurement is not animated (the `is-animated` class comes only afterwards).
- With "reduce motion" there are no transitions.

## Logo

`LabyrinthLogo.tsx` inlines `assets/labyrinth.svg`: the path edges of the engraving *Dessein d'un Labirinte avec des cabinets et Fontaines* (Dezallier d'Argenville, 1709), vectorised with OpenCV. It is drawn with `currentColor` and a non-scaling stroke.

## Related
- [[Interface]]
- [[Navigation features]]
