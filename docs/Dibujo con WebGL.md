---
tags: [jardin, motor, render, webgl, rendimiento]
aliases: [WebGL, glInk]
---

# Dibujo con WebGL

Archivo: `src/engine/glInk.ts`. Lo usa [[Núcleo del motor|GardenCore]] siempre que el navegador tiene WebGL2. Si no lo tiene, se usa Canvas 2D, con [[Render#Sellos|sellos]] incluidos.

## La idea

Canvas 2D rasteriza cada curva en la CPU: cuantas más curvas, más trabajo, y la mayoría de los abanicos en pantalla son diminutos. Con WebGL, la CPU **solo anota cada curva** (sus cuatro puntos de control, el grosor y el color) y la GPU la recorre y la dibuja. Todo sale en **dos llamadas por capa**: una para las curvas y otra para las manchas y los anillos.

```mermaid
flowchart LR
  R["GardenRenderer<br/>(el mismo recorrido de siempre)"] -- "strokeStyle, lineWidth,<br/>bezierCurveTo, stroke…" --> B["InkBatch<br/>imita un contexto 2D"]
  B -- "una instancia por curva<br/>14 floats" --> C["curvas"]
  B -- "elipses, arcos" --> K["cápsulas<br/>9 floats"]
  C -- "bufferData" --> G["GLStage<br/>2 drawArraysInstanced por capa"]
  K -- "bufferData" --> G
  B -- "fillText / strokeText" --> T["Lista de textos"]
  T --> O["Capa 2D de arriba<br/>(rótulos + luciérnagas)"]
```

> [!tip] El render no cambió
> `InkBatch` responde a las mismas llamadas que un contexto 2D (`strokeStyle`, `lineWidth`, `globalAlpha`, `beginPath`, `moveTo`, `bezierCurveTo`, `stroke`, `ellipse`, `arc`, `fill`, `fillText`…). El [[Render]] le habla igual que a un lienzo y no sabe si dibuja con la GPU o en 2D. Lo único que cambia es que los sellos se desactivan (`useSprites = false`), porque ya no hacen falta.

## Las curvas, en la GPU

Cada curva de Bézier es una **instancia** con 14 números: los cuatro puntos de control, el medio grosor, el color y la cantidad de tramos. El vertex shader usa `gl_VertexID` para saber en qué punto de la curva está (t) y de qué lado de la cinta:

$$B(t) = (1-t)^3P_0 + 3(1-t)^2tP_1 + 3(1-t)t^2P_2 + t^3P_3$$

La normal sale de la derivada $B'(t)$, y el vértice se corre medio grosor (más el suavizado) hacia un lado o el otro. El fragment shader solo mira la distancia al centro de la cinta.

- **Tramos según el largo**: uno cada ~14 px de pantalla, entre 2 y 32. La CPU mide el largo sobre el polígono de control (tres raíces cuadradas por curva).
- **Una sola llamada** para todas las curvas: se dibujan con 66 vértices (32 tramos); en una curva de pocos tramos, los vértices que sobran quedan todos en t = 1. Son triángulos sin área que la GPU descarta sin pintar nada. Así se respeta el **orden de dibujo**: el sendero rojo queda encima de las líneas grises.
- Los extremos de cada curva son rectos. Los tramos de un sendero comparten punto y tangente, así que la cinta sigue sin costura.

> [!info] Antes y después
> Antes, la CPU partía cada curva en segmentos (hasta 40 por curva) y subía 9 floats por segmento. Ahora sube 14 por curva. En la misma escena, unas 4 900 instancias pasaron a unas 1 800–3 000, y el trabajo del motor bajó de 2,7–3,2 ms a 1,7–2,2 ms por armado.

## Una cápsula por mancha

Las manchas de tinta de los nodos y los anillos de los senderos marcados siguen como cápsulas. Cada una es una **instancia** con 9 números: extremos, medio grosor y color. Un rectángulo de 4 vértices se reutiliza para todas. El vertex shader lo orienta y lo ensancha según el grosor, y el fragment shader calcula la distancia de cada píxel al segmento para suavizar el borde:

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
| `main` | como mucho cada 3 cuadros (ver abajo) | transformación `(k, tx, ty)`, borde de 1 px de pantalla |

El fantasma se **desliza** en la GPU entre reconstrucciones: el shader multiplica sus coordenadas por `k` y les suma `(tx, ty)`. Queda nítido y casi no cuesta.

Con WebGL, el lienzo propio del fantasma ya no se usa y se oculta. Las capas en pantalla quedan así: fondo, lienzo WebGL y capa 2D (rótulos y luciérnagas).

## Reutilizar la geometría entre cuadros

Convertir curvas en segmentos es casi todo el trabajo de CPU que queda. Por eso el jardín principal **no se rearma en cada cuadro**: se rearma como mucho una vez cada `REUSE_FRAMES = 3` cuadros, y en los intermedios la GPU desliza y escala el lote que ya tiene, igual que con el fantasma.

```mermaid
flowchart TD
  T[cuadro] --> D{¿forzado?<br/>re-anclaje, calidad, sendero}
  D -- sí --> B[rearmar]
  D -- no --> C{¿la cámara cambió<br/>o faltan abanicos?}
  C -- no --> S[no tocar nada]
  C -- sí --> M{¿pasaron 3 cuadros<br/>o el salto es grande?}
  M -- sí --> B
  M -- no --> X["deslizar: k = s/s₀<br/>t = W/2·(1−k) + (cx₀−cx)·s"]
```

- «Salto grande» es un zoom de más del 4 % o un corrimiento de más del 3 % de la pantalla: así un zoom brusco nunca se ve estirado.
- Los rótulos de la capa 2D se dibujan con la misma transformación, para que acompañen a las ramas.
- La [[Calidad adaptativa]] mide solo los cuadros que rearman: los intermedios son casi gratis y engañarían al promedio.
- `__garden.debug().buildRatio` dice qué fracción de cuadros rearmó desde la consulta anterior. En deriva da 0,33.
- En Canvas 2D no se aplica: ahí se rearma siempre.

## Arranque seguro

`webglWorks()` prueba los shaders en un lienzo **descartable**. Si se le pidiera WebGL al lienzo real y fallara, ese lienzo ya no admitiría el respaldo en 2D.

## Medición (entorno de desarrollo)

Deriva en «Rápida», nivel de calidad 3: el motor trabaja de 1,4 a 4 ms por cuadro con 4000 a 6500 segmentos y hasta 229 abanicos. La GPU los dibuja en una llamada por capa. Ver [[Rendimiento]].

## Relacionado
- [[Render]]
- [[Decisiones de diseño#D-14 Dibujo con WebGL]]
