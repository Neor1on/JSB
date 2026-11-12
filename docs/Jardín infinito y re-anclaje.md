---
tags: [jardin, motor, matematica]
aliases: [Garden, re-anclaje]
---

# Jardín infinito y re-anclaje (`Garden`)

Archivo: `src/engine/Garden.ts`.

## El problema

Un zoom infinito no cabe en números de coma flotante: tras unas pocas decisiones, la escala sería de 10³⁰ y se perdería toda la precisión.

## La solución: siempre cerca del origen

La cámara vive **en el sistema de coordenadas de un abanico cercano**, la *raíz*. Cuando la cámara entra en un hijo, ese hijo pasa a ser la raíz y todo se re-expresa en sus coordenadas. Cuando se aleja, la raíz sube a su padre. Los números siempre quedan en un rango cómodo.

```mermaid
sequenceDiagram
  participant Cam as Cámara
  participant G as Garden
  Note over G: raíz = R, cámara en coords de R
  Cam->>G: zoom hacia el hijo C (escala relativa cs ≈ 1/40)
  G->>G: ¿centro dentro de la caja de C y s·cs ≥ 0,4·s0?
  G->>G: push(R a ancestros) · raíz = C · nivel+1
  G->>Cam: cam' = ((cx − x1)/cs, (cy − y1)/cs, s·cs)
  Note over G: también se transforman goal, tramos, viajes, presente…
  Cam->>G: zoom hacia afuera (s < 0,16·s0) o salida lateral
  G->>G: pop(ancestro) · raíz = padre · nivel−1
  G->>Cam: cam' = (x1 + cx·cs, y1 + cy·cs, s/cs)
```

### Condiciones

- **Descender** al hijo *i* si el centro visual cae en su caja (`x ∈ [x1 − 0,1·cs, x1 + 1,5·cs]` y `|y − y1| ≤ spacing/2`) y el hijo ya ocupa al menos el 40 % del encuadre.
- **Ascender** si la raíz ocupa menos del 16 % del encuadre, **o** si el centro salió por un costado de la caja de la raíz (`outsideRoot`).

> [!bug] La salida lateral
> Antes solo se subía de nivel al alejarse. Si la cámara salía por un costado (un arrastre o la trayectoria de un viaje), quedaba anclada a un abanico que ya no contenía la vista: el contador quedaba mal y la pantalla podía quedar vacía. `outsideRoot` usa la misma caja que el descenso, con un margen de 0,03, así que subir y bajar nunca se alternan sin fin.

## Un pasado que se inventa

Hacia atrás tampoco hay límite. Cuando hace falta un ancestro que no existe, `ensureAncestors` lo **inventa**:

1. La semilla del padre sale de la del hijo: `parent = hash32(child, 0x51a7)`.
2. El índice del sendero que lleva al hijo también es determinista.
3. Con `setChildOverride(parent, index, child)` se registra que ese sendero del padre desemboca en el abanico que ya existía, sin cambiar su forma.

El mismo presente tiene siempre el mismo pasado. Los ancestros guardados tienen un tope de 200; los más viejos se olvidan (`clearChildOverride`) y se reconstruyen si se vuelve a ellos.

## Qué se dibuja

`drawBase()` parte de **dos ancestros por encima** de la raíz. Así, los senderos vecinos siguen visibles aunque la cámara esté muy adentro. También devuelve la `chain`: en cada decisión ya cruzada, qué sendero se tomó y cuánta tinta conservan los demás (`PAST_INK = 0,42`). Así se logra que [[Render#Senderos que se destiñen|los senderos no elegidos se destiñan]].

## Otras funciones

- `framing(ref)`: el encuadre ideal de un abanico (llena la pantalla, centrado en x = 0,58).
- `focusFan()`: el abanico que se está mirando (para retomar la deriva).
- `continuationNear(x, y)`: el nodo más cercano donde el fractal continúa (para el [[Funciones de navegación#Zoom orientado|zoom orientado]]).
- `applyScreenMotion(ratio, dx, dy)`: aplica un movimiento de pantalla a otra cámara (lo usa el [[Jardín fantasma]]).

## Relacionado
- [[Geometría de un abanico]]
- [[Núcleo del motor]]
