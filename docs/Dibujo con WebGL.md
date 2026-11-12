---
tags: [jardin, motor, render, webgl, rendimiento]
aliases: [WebGL, glInk]
---

# Dibujo con WebGL

Archivo: `src/engine/glInk.ts`. Lo usa [[Núcleo del motor|GardenCore]] siempre que el navegador tiene WebGL2. Si no lo tiene, se usa Canvas 2D, con [[Render#Sellos|sellos]] incluidos.

## La idea

Canvas 2D rasteriza cada curva en la CPU: cuantas más curvas, más trabajo, y la mayoría de los abanicos en pantalla son diminutos. Con WebGL, la CPU solo **convierte cada curva en segmentos rectos** y la GPU dibuja todos los segmentos en **una sola llamada**.

```mermaid
flowchart LR
  R["GardenRenderer<br/>(el mismo recorrido de siempre)"] -- "strokeStyle, lineWidth,<br/>bezierCurveTo, stroke…" --> B["InkBatch<br/>imita un contexto 2D"]
  B -- "curva → segmentos<br/>(1 cada ~14 px)" --> D["Float32Array<br/>x0 y0 x1 y1 grosor r g b a"]
  D -- "bufferData" --> G["GLStage<br/>1 drawArraysInstanced por capa"]
  B -- "fillText / strokeText" --> T["Lista de textos"]
  T --> O["Capa 2D de arriba<br/>(rótulos + luciérnagas)"]
```

> [!tip] El render no cambió
> `InkBatch` responde a las mismas llamadas que un contexto 2D (`strokeStyle`, `lineWidth`, `globalAlpha`, `beginPath`, `moveTo`, `bezierCurveTo`, `stroke`, `ellipse`, `arc`, `fill`, `fillText`…). El [[Render]] le habla igual que a un lienzo y no sabe si dibuja con la GPU o en 2D. Lo único que cambia es que los sellos se desactivan (`useSprites = false`), porque ya no hacen falta.

## Una cápsula por segmento

Cada segmento es una **instancia** con 9 números: extremos, medio grosor y color. Un rectángulo de 4 vértices se reutiliza para todas. El vertex shader lo orienta y lo ensancha según el grosor, y el fragment shader calcula la distancia de cada píxel al segmento para suavizar el borde:

$$\text{cobertura} = \operatorname{clamp}\!\left(\frac{\tfrac{w}{2} - d}{\text{suavizado}} + \tfrac12,\ 0,\ 1\right)$$

- **Extremos rectos** (medio grosor positivo) para los segmentos de un trazo: los vecinos comparten borde exacto y no se superponen.
- **Extremos redondos** (medio grosor negativo) para las manchas de tinta de los nodos.

> [!bug] Las «cuentas» en las uniones
> Con extremos redondos en todos los segmentos, en cada unión se superponían dos semicírculos semitransparentes. Al sumar opacidad, las curvas del fantasma se veían punteadas. Con extremos rectos, el problema desaparece.

Otros detalles:
- **Líneas finas**: una línea más fina que un píxel de pantalla se dibuja de un píxel y más transparente, así conserva su peso visual sin parpadear.
- **Alfa premultiplicado**: mezcla `ONE, ONE_MINUS_SRC_ALPHA`.

## Dos capas en el mismo lienzo

| Capa | Se reconstruye | Se dibuja con |
|---|---|---|
| `ghost` ([[Jardín fantasma]]) | cada 0,4–0,8 s | transformación `(k, tx, ty)` en el shader, borde difuso de 1,8 px, alfa 0,42 |
| `main` | cuando la cámara cambia | identidad, borde de 1 px de pantalla |

El fantasma se **desliza** en la GPU entre reconstrucciones: el shader multiplica sus coordenadas por `k` y les suma `(tx, ty)`. Queda nítido y casi no cuesta.

Con WebGL, el lienzo propio del fantasma ya no se usa y se oculta. Las capas en pantalla quedan así: fondo, lienzo WebGL y capa 2D (rótulos y luciérnagas).

## Arranque seguro

`webglWorks()` prueba los shaders en un lienzo **descartable**. Si se le pidiera WebGL al lienzo real y fallara, ese lienzo ya no admitiría el respaldo en 2D.

## Medición (entorno de desarrollo)

Deriva en «Rápida», nivel de calidad 3: el motor trabaja de 1,4 a 4 ms por cuadro con 4000 a 6500 segmentos y hasta 229 abanicos. La GPU los dibuja en una llamada por capa. Ver [[Rendimiento]].

## Relacionado
- [[Render]]
- [[Decisiones de diseño#D-14 Dibujo con WebGL]]
