---
tags: [jardin, arquitectura]
---

# Arquitectura

El proyecto es una app de **React + TypeScript** (con Vite) que dibuja el fractal con **WebGL2** (y, si no está disponible, con Canvas 2D). Tiene dos mitades bien separadas:

1. **La interfaz** (hilo principal): React, la [[Isla dinámica]], los textos, el [[Fondo aplanado]] y el [[Paisaje sonoro]].
2. **El motor** (un [[Worker y protocolo|Web Worker]]): la cámara, la deriva, los jardines y todo el dibujo.

> [!important] Por qué dos hilos
> El dibujo es la parte pesada. Si comparte hilo con la interfaz, un cuadro lento traba también los menús y el texto. En el Worker, aunque un cuadro tarde, la isla sigue respondiendo. Ver [[Decisiones de diseño#D-09 Dibujar en un hilo aparte]].

## Diagrama general

```mermaid
flowchart TB
  subgraph Principal["Hilo principal (interfaz)"]
    App["App.tsx<br/>estado y atajos"]
    Island["Island.tsx<br/>menú tipo isla dinámica"]
    GC["GardenCanvas.tsx<br/>crea los 3 lienzos"]
    EC["EngineClient.ts<br/>traduce eventos del DOM"]
    BD["backdrop.ts<br/>fondo aplanado"]
    SS["soundscape.ts<br/>sonido"]
    App --> Island
    App --> GC --> EC
    App --> BD
    App --> SS
  end

  subgraph Worker["Web Worker (motor)"]
    WK["worker.ts"]
    Core["GardenCore.ts<br/>cámara · deriva · calidad"]
    Main["Garden (principal)"]
    Ghost["Garden (fantasma)"]
    R1["GardenRenderer"]
    R2["GardenRenderer (fantasma)"]
    Motes["Motes (luciérnagas)"]
    Fan["fan.ts<br/>geometría + memoria"]
    WK --> Core
    Core --> Main & Ghost
    Core --> R1 & R2 & Motes
    Main --> Fan
    R1 --> Fan
  end

  EC -- "comandos y entrada<br/>(postMessage)" --> WK
  WK -- "eventos: estado, pausa,<br/>movimiento, capas" --> EC
  EC -. "OffscreenCanvas<br/>(transferidos una vez)" .-> WK
```

## Archivos

| Archivo | Hilo | Rol |
|---|---|---|
| `src/App.tsx` | principal | Estado de la interfaz, atajos de teclado, ecos, ficha del recorrido de un nombre. Ver [[Interfaz]]. |
| `src/components/Island.tsx` | principal | Menú tipo isla dinámica. Ver [[Isla dinámica]]. |
| `src/components/GardenCanvas.tsx` | principal | Crea los tres lienzos y el motor. |
| `src/engine/EngineClient.ts` | principal | Elige Worker o respaldo local; traduce mouse y rueda a comandos. Ver [[Worker y protocolo]]. |
| `src/engine/protocol.ts` | ambos | Tipos de los mensajes. |
| `src/engine/worker.ts` | worker | Recibe los lienzos y crea el núcleo; carga la tipografía. |
| `src/engine/GardenCore.ts` | worker | Bucle, cámara, deriva, viajes, calidad, fantasma. Ver [[Núcleo del motor]]. |
| `src/engine/Garden.ts` | worker | Jardín infinito y re-anclaje. Ver [[Jardín infinito y re-anclaje]]. |
| `src/engine/fan.ts` | worker | Geometría de cada abanico y su memoria. Ver [[Geometría de un abanico]]. |
| `src/engine/renderer.ts` | worker | Recorrido y dibujo por cuadro. Ver [[Render]]. |
| `src/engine/glInk.ts` | worker | Lotes de cápsulas y dibujo con WebGL2. Ver [[Dibujo con WebGL]]. |
| `src/lifeTexts.ts` | worker | Frases de las decisiones por etapa de la vida. Ver [[Base de textos de la vida]]. |
| `src/components/LogicPanel.tsx` | principal | Evaluación en vivo de fórmulas. Ver [[Sección Lógica]]. |
| `src/engine/motes.ts` | worker | Luciérnagas. |
| `src/engine/random.ts` | ambos | Azar determinista (`hash32`, `rng`, `smoothstep`). |
| `src/engine/soundscape.ts` | principal | Sonido. Ver [[Paisaje sonoro]]. |
| `src/backdrop.ts`, `src/paper.ts` | principal | Fondo aplanado y óxido. Ver [[Fondo aplanado]]. |
| `src/content.ts` | ambos | Textos de las secciones, fragmentos, ecos y plantillas de búsqueda. |

## Capas en pantalla

De abajo hacia arriba, **con WebGL**:

1. **Fondo**: una sola imagen estática como `background-image` del escenario.
2. **Lienzo WebGL**: el jardín fantasma (difuso, al 42 %) y el principal, en el mismo lienzo. Además recibe el mouse.
3. **Capa 2D**: rótulos y luciérnagas.
4. **Interfaz**: notas al margen, ecos, ficha del recorrido, isla y lecturas inferiores.

**Con Canvas 2D** (respaldo) hay un lienzo más: el del fantasma, a media resolución. Los lienzos sin contenido se ocultan con `display: none` (evento `layers`), para que la GPU no los componga.
