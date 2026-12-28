---
tags: [jardin, indice]
aliases: [Índice, MOC]
---

# El jardín de senderos que se bifurcan — Índice

Una web que dibuja, como un fractal infinito, la idea del cuento de Borges: cada decisión se abre en muchos senderos y cada sendero vuelve a abrirse, hacia adelante y hacia atrás, sin principio ni final.

> [!info] Cómo usar este vault
> Abrí la carpeta `docs/` como vault en Obsidian. Las notas se enlazan entre sí con `[[...]]`; la vista de grafo muestra cómo se relacionan los módulos. Los diagramas están en Mermaid, que Obsidian dibuja solo.

## Mapa

```mermaid
flowchart LR
  I[Índice] --> A[Arquitectura]
  A --> W[Worker y protocolo]
  A --> C[Núcleo del motor]
  C --> J[Jardín infinito y re-anclaje]
  C --> R[Render]
  C --> Q[Calidad adaptativa]
  C --> F[Jardín fantasma]
  R --> GL[Dibujo con WebGL]
  U --> LO[Sección Lógica]
  R --> TX[Base de textos de la vida]
  FN --> RN[Recorrido de un nombre]
  J --> G[Geometría de un abanico]
  R --> G
  A --> U[Interfaz]
  U --> IS[Isla dinámica]
  U --> FO[Fondo aplanado]
  U --> S[Paisaje sonoro]
  C --> FN[Funciones de navegación]
  I --> D[Decisiones de diseño]
  I --> P[Rendimiento]
```

## Notas

**Visión general**
- [[Arquitectura]]: qué hace cada parte y cómo se conectan
- [[Decisiones de diseño]]: registro de cada decisión, con las alternativas y por qué se eligió
- [[Rendimiento]]: historia de los problemas de rendimiento, cómo se resolvieron y cómo medir
- [[Glosario]]

**Motor** (`src/engine/`)
- [[Worker y protocolo]]: el motor corre en un hilo aparte
- [[Núcleo del motor]]: `GardenCore`, el bucle y la deriva
- [[Jardín infinito y re-anclaje]]: `Garden`, cómo se logra un zoom sin fin en ambas direcciones
- [[Geometría de un abanico]]: `fan`, la forma de cada decisión
- [[Render]]: cómo se dibuja cada cuadro, con sellos y pincel
- [[Dibujo con WebGL]]: la GPU dibuja los senderos; respaldo en Canvas 2D
- [[Calidad adaptativa]]
- [[Jardín fantasma]]

**Interfaz** (`src/`, `src/components/`)
- [[Interfaz]]: `App`, estado y comunicación con el motor
- [[Isla dinámica]]
- [[Fondo aplanado]]
- [[Paisaje sonoro]]
- [[Recorrido de un nombre]]: buscar por nombre, la ficha guiada y la base de decisiones
- [[Sección Lógica]]: el jardín en cálculo de predicados, con evaluación en vivo

**Contenido**
- [[Base de textos de la vida]]: las frases de las decisiones, por etapas de la vida

**Funciones**
- [[Funciones de navegación]]: deriva, zoom orientado, sendero al azar, buscar tu sendero, volver al presente

## Cómo correr el proyecto

```bash
npm install
npm run dev
```

Con `?timer` en la URL (solo en desarrollo), el motor usa un temporizador en vez de `requestAnimationFrame`: sirve para probar con la pestaña oculta.

En la consola del navegador, `await __garden.debug()` muestra el nivel de calidad, los milisegundos por cuadro y cuántos abanicos y sellos se dibujaron. Ver [[Rendimiento#Cómo medir]].
