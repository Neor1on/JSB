---
tags: [garden, engine, worker]
---

# Worker and protocol

Files: `src/engine/EngineClient.ts`, `src/engine/worker.ts`, `src/engine/protocol.ts`.

## Idea

The three canvases are created in the DOM and **transferred** to the Worker with `canvas.transferControlToOffscreen()`. From then on only the Worker can draw on them. The `<canvas>` element stays on the page, so it receives the mouse normally. Those events are translated into canvas coordinates and sent to the Worker.

> [!warning] A transferred canvas cannot be transferred again
> That is why `GardenCanvas` creates the canvases **inside** the effect and removes them on unmount. React's strict mode mounts twice in development, and with canvases fixed in the JSX the second transfer would fail.

## Start-up and use

```mermaid
sequenceDiagram
  participant R as React (GardenCanvas)
  participant C as EngineClient
  participant W as worker.ts
  participant G as GardenCore

  R->>C: createEngine(canvases, lang, onEvent)
  C->>C: transferControlToOffscreen and OffscreenCanvasRenderingContext2D?
  C->>W: new Worker(worker.ts)
  C->>W: init {OffscreenCanvas ×3, lang, size, dpr, cores, font URL}
  W->>G: new GardenCore(...)
  W->>W: load "EB Garamond" italic (FontFace)
  W->>G: fontsReady()
  loop every frame (the Worker's requestAnimationFrame)
    G->>G: tick: camera, re-anchoring, drawing
    G-->>C: status / running / motion / layers event
  end
  R->>C: wheel, pointer, resize
  C->>W: call {wheel | pointerDown | ... }
  R->>C: searchPath("Ana María")
  C->>W: call {searchPath, id: 7}
  W-->>C: reply {id: 7, value: {ok, life, split, far, goTo}}
  R->>C: setLang("en")
  C->>W: call {setLang}
```

## Messages

Defined in `protocol.ts`:

- **Interface → Worker**
  - `init`: the three `OffscreenCanvas`, the initial language and the initial options (`EngineOpts`, including the theme).
  - `call`: invokes a core method from an allow-list (`CORE_METHODS`). If it carries an `id`, the Worker replies.
- **Worker → Interface**
  - `event`: a `CoreEvent` (`status`, `auto`, `running`, `motion`, `interact`, `layers`).
  - `reply`: the answer to a `call` with an `id` (for example, the life of a name searched for).
  - `error`: the engine failed; it is logged to the console.

> [!tip] Allow-list
> The Worker only runs methods named in `CORE_METHODS`. So a message cannot call an internal method by mistake.

## Local fallback

If the browser lacks `transferControlToOffscreen` or `OffscreenCanvasRenderingContext2D` (an old Safari, for example), `EngineClient` creates the **same** `GardenCore` on the main thread (`localTransport`). The interface does not notice, because both transports offer `call` and `request`. `__garden.mode` says which one was used: `'worker'` or `'local'`.

## The font inside the Worker

Fonts loaded by the page **do not exist** in the Worker. The page passes it the URL of the local "EB Garamond" italic 400 file (`@fontsource/eb-garamond`, the same one the interface uses) and `worker.ts` registers it with `FontFace`. If that fails, labels use Georgia. When it finishes, it calls `fontsReady()` to redraw.

## Related
- [[Engine core]]
- [[Design decisions#D-09 Draw on a separate thread]]

### Replies that come later

A core method may return a `Promise`: the worker then sends its `reply` when it resolves. `setTheme` uses this to answer once a frame in the new ink has been drawn. The day / night circle does not wait for it: `sweepTheme` carries a start time in ms since the epoch, which both threads share (see [[Interface#Day and night]]). The handle's `setTheme` is therefore a `request`, not a fire-and-forget `call`.
