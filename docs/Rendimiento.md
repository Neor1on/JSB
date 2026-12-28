---
tags: [jardin, rendimiento]
---

# Rendimiento

> [!important] Restricción de diseño
> La web tiene que andar fluida en una **notebook sin GPU dedicada**. Cada efecto visual es sospechoso hasta medirlo.

## Dónde se va el tiempo

```mermaid
flowchart LR
  F[Un cuadro] --> L[Lógica: cámara, deriva, re-anclaje<br/>barata]
  F --> T[Trazos de Canvas 2D<br/>cara: crece con los abanicos]
  F --> C[Composición de capas en la GPU<br/>cara: crece con las capas a pantalla completa]
  T --> S[Sellos + pincel simple]
  C --> A[Fondo aplanado + capas ocultas]
  F --> H[Hilo compartido con la interfaz]
  H --> W[Worker]
```

1. **Trazos**: cada curva de Canvas 2D se rasteriza con antialias. Cientos de abanicos de unas 30 curvas cada uno suman miles de trazos por cuadro.
2. **Composición**: cada capa a pantalla completa (lienzo o `div` con opacidad, desenfoque o fusión) se mezcla en cada cuadro. En una GPU integrada esto pesa tanto como dibujar.
3. **Hilo compartido**: si el dibujo y la interfaz comparten hilo, un cuadro lento traba también los menús.

## Historia

| Ronda | Síntoma | Causa | Solución |
|---|---|---|---|
| 1 | Se traba en la segunda rama | Desenfoques CSS, fusiones `multiply`, aguadas animadas | Quitarlos; caché LRU; recorrido con presupuesto |
| 2 | Cuadros de 0,2 a 1,4 s al cruzar una decisión | Curvas gigantes de los ancestros | [[Render#Recorte de curvas gigantes]] |
| 2 | Picos al aparecer un nivel nuevo | Orden de aparición O(n³) por abanico; generación en masa | Orden precalculado por `n`; tope de abanicos nuevos por cuadro |
| 3 | El fantasma volvió y pesaba | Se redibujaba seguido | Media resolución y cupo propio |
| 4 | Sigue pesado | Miles de trazos y seis capas compuestas | **Sellos**, **pincel simple**, **Worker**, **fondo aplanado**, **fantasma como instantánea** |
| 4 | Tareas de 0,4 a 1,3 s en el hilo de la interfaz | El fondo re-rasterizaba el SVG del laberinto en cada escalón del atardecer | Base cacheada por tamaño de ventana |
| 5 | Destellos periódicos | Fondo sin decodificar; calidad que borraba el lienzo al final del cuadro y oscilaba | Decodificar antes; calidad al inicio del cuadro; histéresis |
| 5 | Pesado en equipos modestos | Canvas 2D rasteriza cada curva en la CPU | **WebGL** (cápsulas instanciadas) y 16–24 senderos |
| 7 | Pedido de seguir siendo lo más eficiente posible | La CPU todavía partía cada curva en segmentos | **Curvas evaluadas en la GPU** ([[Dibujo con WebGL#Las curvas, en la GPU]]) |
| 6 | Pedido de consumir «muchísimo menos» | La geometría se rearmaba en cada cuadro; 460 KB de JavaScript; fuentes de Google | **Geometría reutilizada** 2 de cada 3 cuadros ([[Dibujo con WebGL#Reutilizar la geometría entre cuadros]]); isla sin `motion` (331 KB); fuentes locales; sonido a demanda |

## Cómo medir

En la consola del navegador:

```js
await __garden.debug()
```

| Campo | Significado |
|---|---|
| `mode` | (en `__garden.mode`) `worker` o `local` |
| `quality` | Nivel de calidad actual (0–4). Ver [[Calidad adaptativa]]. |
| `renderer` | `webgl` o `canvas2d` |
| `segments` | Segmentos enviados a la GPU en el último cuadro (solo WebGL) |
| `frameMs` | Tiempo real entre cuadros (16,7 = 60 fps). Si pasa de 24, el equipo no da abasto. |
| `workMs` | Trabajo del motor en los cuadros que rearman la geometría (CPU). |
| `buildRatio` | Fracción de cuadros que rearmaron la geometría desde la consulta anterior. En deriva, 0,33. |
| `fans` | Abanicos dibujados en el último cuadro. |
| `stamped` | De esos, cuántos fueron sellos. |
| `sprites` | Sellos en memoria (máx. 500). |
| `paths` | Senderos visibles. |
| `skipped` | Abanicos que quedaron fuera por presupuesto. |
| `cachedFans` | Abanicos en memoria (máx. 1200). |

> [!tip] Para reportar un problema
> Copiá la salida de `await __garden.debug()` mientras se siente pesado. Con `frameMs` alto y `workMs` bajo, el cuello de botella es la composición en la GPU; con `workMs` alto, es el dibujo.

## Mediciones de referencia (entorno de desarrollo)

Ronda 7, WebGL, deriva en «Media»: 1 800–3 000 instancias (antes unos 4 900 segmentos), `workMs` 1,7–2,2 ms en los cuadros que rearman, `buildRatio` 0,33.

Ronda 6, WebGL, deriva en «Media»: `buildRatio` 0,33 (antes 1), `workMs` 2,7–3,2 ms en los cuadros que rearman, unos 4800 segmentos. El JavaScript inicial bajó de 460 a 331 KB (de 154 a 113 KB comprimido).

Ronda 5, WebGL, modo Worker, deriva en «Rápida»: el motor trabaja de 1,4 a 4 ms por cuadro con 4000 a 6500 segmentos. La calidad sube sola al nivel 3.

Ronda 4, modo Worker, nivel 2–3, 20 s de deriva en «Rápida»:
- Worker: `frameMs` ≈ 17,6 (≈ 57 fps, el tope de la pantalla), `workMs` 1–6 ms.
- Hilo de la interfaz: **sin tareas largas** (después de cachear la base del fondo).
- Sellos: unos 85 % de los abanicos dibujados en un cuadro típico.

> [!warning] Estas cifras no son las de tu notebook
> Se midieron en el equipo de desarrollo. Lo que vale es `__garden.debug()` en el equipo real.

## Relacionado
- [[Decisiones de diseño]]
- [[Calidad adaptativa]]
