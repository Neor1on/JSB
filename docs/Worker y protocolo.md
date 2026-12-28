---
tags: [jardin, motor, worker]
---

# Worker y protocolo

Archivos: `src/engine/EngineClient.ts`, `src/engine/worker.ts`, `src/engine/protocol.ts`.

## Idea

Los tres lienzos se crean en el DOM y se **transfieren** al Worker con `canvas.transferControlToOffscreen()`. Desde ese momento solo el Worker puede dibujar en ellos. El elemento `<canvas>` sigue en la página, así que recibe el mouse con normalidad. Esos eventos se traducen a coordenadas del lienzo y se envían al Worker.

> [!warning] Un lienzo transferido no se puede volver a transferir
> Por eso `GardenCanvas` crea los lienzos **dentro** del efecto y los borra al desmontar. El modo estricto de React monta dos veces en desarrollo, y con lienzos fijos en el JSX la segunda transferencia fallaría.

## Secuencia de arranque y uso

```mermaid
sequenceDiagram
  participant R as React (GardenCanvas)
  participant C as EngineClient
  participant W as worker.ts
  participant G as GardenCore

  R->>C: createEngine(lienzos, fragmentos, onEvent)
  C->>C: ¿transferControlToOffscreen y OffscreenCanvasRenderingContext2D?
  C->>W: new Worker(worker.ts)
  C->>W: init {OffscreenCanvas ×3, tamaño, dpr, núcleos, hoja de fuentes}
  W->>G: new GardenCore(...)
  W->>W: cargar «EB Garamond» itálica (FontFace)
  W->>G: fontsReady()
  loop cada cuadro (requestAnimationFrame del Worker)
    G->>G: tick: cámara, re-anclaje, dibujo
    G-->>C: evento status / running / motion / layers
  end
  R->>C: rueda, puntero, resize
  C->>W: call {wheel | pointerDown | ... }
  R->>C: searchPath("Borges")
  C->>W: call {searchPath, id: 7}
  W-->>C: reply {id: 7, value: {address, far}}
```

## Mensajes

Definidos en `protocol.ts`:

- **Interfaz → Worker**
  - `init`: los tres `OffscreenCanvas`, los fragmentos de texto y las opciones iniciales.
  - `call`: invoca un método del núcleo de una lista blanca (`CORE_METHODS`). Si lleva `id`, el Worker responde.
- **Worker → Interfaz**
  - `event`: un `CoreEvent` (`status`, `auto`, `running`, `motion`, `interact`, `layers`).
  - `reply`: respuesta a un `call` con `id` (por ejemplo, la dirección de un sendero buscado).
  - `error`: el motor falló; se registra en la consola.

> [!tip] Lista blanca
> El Worker solo ejecuta métodos nombrados en `CORE_METHODS`. Así un mensaje no puede invocar un método interno por error.

## Respaldo local

Si el navegador no tiene `transferControlToOffscreen` u `OffscreenCanvasRenderingContext2D` (por ejemplo, un Safari viejo), `EngineClient` crea el **mismo** `GardenCore` en el hilo principal (`localTransport`). La interfaz no nota la diferencia porque ambos transportes ofrecen `call` y `request`. `__garden.mode` dice cuál se usó: `'worker'` o `'local'`.

## Tipografía dentro del Worker

Las fuentes cargadas por la página **no existen** en el Worker. La página le pasa la dirección del archivo local de «EB Garamond» itálica 400 (`@fontsource/eb-garamond`, el mismo que usa la interfaz) y `worker.ts` lo registra con `FontFace`. Si falla, los rótulos usan Georgia. Cuando termina, llama a `fontsReady()` para redibujar.

## Relacionado
- [[Núcleo del motor]]
- [[Decisiones de diseño#D-09 Dibujar en un hilo aparte]]
