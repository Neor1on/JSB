---
tags: [jardin, motor, render, rendimiento]
aliases: [GardenRenderer]
---

# Render (`GardenRenderer`)

Archivo: `src/engine/renderer.ts`. Recorre el jardín y lo dibuja sobre un «contexto». Puede ser un lienzo 2D real (respaldo) o un `InkBatch` que imita uno y convierte todo en segmentos para la GPU. Ver [[Dibujo con WebGL]].

## Recorrido en anchura con presupuesto

Cada cuadro empieza en el abanico base (dos ancestros arriba de la raíz) y avanza **de lo más grande a lo más chico** con una cola:

```mermaid
flowchart TD
  A[Encolar abanico base] --> B{¿Queda presupuesto<br/>y abanicos en la cola?}
  B -- no --> Z[Rótulos y fin]
  B -- sí --> C[Sacar el siguiente]
  C --> D{¿Muy chico o<br/>fuera de pantalla?}
  D -- sí --> B
  D -- no --> E{¿Ya generado o hay<br/>cupo para generarlo?}
  E -- no --> P[Marcar pendiente<br/>y redibujar el próximo cuadro] --> B
  E -- sí --> F{h < 64 px y<br/>sin marcas especiales}
  F -- sí --> S[Estampar sello]
  F -- no --> T[Trazar senderos<br/>con pincel simple o completo]
  S --> H[Encolar hijos visibles]
  T --> H
  H --> B
```

Si el equipo no da abasto, se pierde el detalle microscópico del fondo y nunca la estructura principal. El presupuesto (`paths`) y el tamaño mínimo (`minFan`) los fija la [[Calidad adaptativa]].

## Sellos

> [!note] Solo en Canvas 2D
> Con WebGL los sellos se desactivan (`useSprites = false`): la GPU dibuja todos los segmentos de una vez y estampar imágenes no aporta.

> [!tip] La mayor ganancia en Canvas 2D
> La mayoría de los abanicos en pantalla son diminutos. Antes cada uno se trazaba curva por curva en **cada cuadro**. Ahora un abanico de menos de 64 px se dibuja **una vez** como imagen (su «sello») y después se estampa con `drawImage`.

- **Clave**: `semilla × 128 + escalón`. Los escalones avanzan cada 16 % de tamaño; dentro de un escalón el sello se estira hasta ±8 %, imperceptible a ese tamaño.
- **Geometría real**: cada sello es el abanico verdadero, no una plantilla. Por eso los hijos, que se encolan con la geometría real, calzan perfecto y no hay saltos al pasar de sello a trazo.
- **Memoria**: hasta 500 sellos (LRU). Los lienzos de los sellos descartados se reciclan.
- **Cupo**: hasta 36 sellos nuevos por cuadro; los demás se trazan normal y se sellan en los cuadros siguientes.
- **Resolución**: si cambia el `dpr` (por la calidad), se descartan todos los sellos.
- Los abanicos del **sendero buscado** o de una **decisión ya cruzada** nunca se sellan, porque llevan tinta especial.

## Pincel

Cada sendero tiene 4 tramos (ver [[Geometría de un abanico#Un sendero, cuatro tramos]]):

| Tamaño del abanico | Pincel | Trazos por abanico |
|---|---|---|
| < 64 px | sello (pincel simple, ya dibujado) | 0 (un `drawImage`) |
| 64–180 px | **simple**: un trazo de grosor 1,18 | 1 |
| ≥ 180 px | **completo**: 4 grosores (1,75 → 1,35 → 1,0 → 0,68) | 4 |

Todos los senderos del mismo grosor se agrupan en **un solo** `stroke()`.

## Recorte de curvas gigantes

Una curva de un ancestro puede medir millones de píxeles. El navegador la subdivide según su largo total aunque solo se vea un pedazo, y eso congelaba el cuadro (hasta 1,4 s). `traceCubic` parte con de Casteljau las curvas de más de 2400 px y traza solo los trozos cuya envolvente toca la pantalla.

## Tinta

- **Por distancia**: hay una paleta precalculada de 32 tonos, del sepia claro (lejos) al casi negro (cerca), y el grosor crece con el tamaño.
- **Abanicos diminutos ampliados**: por debajo de 48 px se dibujan algo más grandes (hasta ×1,85) para que se lean como pinceles; la ampliación desaparece de forma continua.
- **Manchas en los nodos**: cada nodo de más de 22 px lleva una elipse irregular de tinta.

### Senderos que se destiñen
En las decisiones ya cruzadas (la `chain` de `drawBase`), el sendero tomado conserva su tinta y los demás bajan al 42 % (los de la última decisión se destiñen de forma gradual). Toda la descendencia hereda esa opacidad.

### Sendero buscado
En tinta roja de rubricación (`rgb(168, 58, 34)`), más grueso y visible aunque el abanico sea diminuto. Hasta dos senderos: el primero en rojo de rubricación y el segundo en azul de tinta ferrogálica (`RUBRIC`, `IRON_GALL`). Cada nodo lleva un anillo por sendero y un rótulo («Ana María» · 3/6). Cada opción de la decisión va sobre su rama: las tomadas en la tinta de su sendero, las demás en tinta común. Si los dos senderos toman la misma rama, el azul va debajo y más ancho. Ver [[Recorrido de un nombre]].

## Rótulos

- **Fragmentos**: frases de la [[Base de textos de la vida]], según la etapa que corresponde al nivel del abanico (cada hijo hereda el nivel del padre + 1). Aparecen solo en una franja de escala (460–4400 px); se muestran como máximo 3.
- Con WebGL, los textos no se dibujan en la GPU: se registran y se dibujan en la capa 2D de arriba.
- **Rótulos del sendero**: van aparte, siempre se muestran (máximo 6) y tienen un halo color papel para leerse sobre las líneas.

## Relacionado
- [[Calidad adaptativa]]
- [[Rendimiento]]
