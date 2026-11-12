---
tags: [jardin, motor, geometria]
aliases: [fan, abanico]
---

# Geometría de un abanico (`fan.ts`)

Archivo: `src/engine/fan.ts`. Un **abanico** es la unidad del fractal: el instante de una decisión.

## Coordenadas locales

- El nodo de entrada está en `(0, 0)` y la altura total es 1 (`y ∈ [−0,5; 0,5]`).
- Tiene entre **16 y 24 senderos** (antes 22 a 36; ver [[Decisiones de diseño#D-15 Menos senderos de entrada]]), separados por `spacing = 1/(n − 1)`.
- Cada sendero termina en `(x1, y1)` (con `x1 ≈ 1 ± 0,1`), donde nace un hijo de escala `childScale ≈ 0,64–0,70 · spacing`. Así, los hijos caben entre sus vecinos.

```mermaid
flowchart LR
  N(("nodo (0,0)")) -- "curva en S" --> XS["(xs, y)"]
  XS -- "ondulación<br/>(2 mitades)" --> X1["(x1, y1)"]
  X1 --> H(("abanico hijo<br/>escala childScale"))
```

## Un sendero, cuatro tramos

1. **Curva en S** desde el nodo: sale horizontal y llega horizontal a su altura `y` en `xs`. Controles en `(xs/2, 0)` y `(xs/2, y)`.
2. **Ondulación** hasta `(x1, y1)`, con tangente horizontal en ambos extremos.

Cada curva se parte por la mitad con **de Casteljau** (`split`), y quedan 4 tramos. Se precalculan en `p.seg` (24 números). Sirven para el pincel que se afina: cada tramo con un grosor distinto. Ver [[Render#Pincel]].

## Orden de aparición

Al acercarse, los senderos aparecen de a poco. `rank` define el orden: primero el central y después siempre el más alejado de los ya elegidos (muestreo del punto más lejano). Como ese orden depende solo de `n`, se calcula **una vez por cada `n`** (`rankOrder`), no por cada abanico.

La visibilidad de cada sendero depende del tamaño en pantalla `h`: `rankAlpha(rank, h) = smoothstep(2,1·k, 3,8·k, h)` con `k = rank + 1`.

## Semillas y determinismo

Todo sale de una semilla de 32 bits y del generador `mulberry32` (`random.ts`):

- `n`, las alturas, las ondulaciones y las escalas de los hijos.
- La semilla de cada hijo: `childSeedOf(padre, i) = hash32(padre, i + 1)`, salvo los pasados inventados (ver [[Jardín infinito y re-anclaje#Un pasado que se inventa]]).

Volver a un lugar ya visitado reconstruye **exactamente** lo mismo.

## Memoria

> [!info] Solo existe lo que se mira
> `getFan` guarda los abanicos en un `Map` que conserva el orden de uso. Al pasar de 1200, se olvidan los 300 más viejos. `tryGetFan` limita además cuántos abanicos **nuevos** se generan por cuadro (lo decide la calidad: de 24 a 40). Los que no entran se generan en el cuadro siguiente, así que nunca se crea medio nivel de golpe.

## Relacionado
- [[Render]]
- [[Jardín infinito y re-anclaje]]
