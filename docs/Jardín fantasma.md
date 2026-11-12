---
tags: [jardin, motor, rendimiento]
---

# Jardín fantasma

En `GardenCore.ts` (`updateGhost`). Es un segundo jardín, en sepia y desenfocado, que se mueve detrás del principal a la mitad de velocidad. Representa **las vidas de los demás**, que se bifurcan al mismo tiempo que la nuestra.

## Movimiento

- **Paralaje**: cada cuadro se aplica a su cámara el movimiento del principal con exponente 0,5 (`ratio^0,5`, `dx·0,5`, `dy·0,5`).
- **Atracción**: se deja llevar suavemente hacia su abanico más cercano, para no quedar nunca mirando el vacío entre dos senderos.
- Tiene su propio re-anclaje, porque también es infinito.

## Instantánea que se desliza

> [!tip] Casi gratis
> No se dibuja en cada cuadro. Cada 0,4 a 0,8 s (según la calidad) se toma una **instantánea**: un dibujo un 50 % más grande que la pantalla y a media resolución. En los cuadros intermedios solo se **estampa** esa imagen, desplazada y escalada según cuánto se movió la cámara desde entonces.

Si la cámara del fantasma tiene escala `s` y centro `c`, y la instantánea se tomó con `s'` y `c'` sobre un lienzo de `Ws × Hs` (con margen `m = 0,25`):

$$k = \frac{s}{s'} \qquad t_x = \frac{W}{2} + (c'_x - c_x)\,s - \frac{W_s}{2}\,k$$

y la instantánea se dibuja con la transformación `escala k, traslación (tx, ty)`.

La instantánea se rehace antes de tiempo si el zoom cambió más allá de ×0,75–×1,6 o si el desplazamiento se come el 80 % del margen.

```mermaid
flowchart LR
  T[Cada cuadro] --> M[Mover la cámara del fantasma]
  M --> Q{¿Instantánea vencida<br/>o fuera de margen?}
  Q -- sí --> R[Dibujar instantánea<br/>1,5× pantalla, dpr 0,5]
  Q -- no --> E
  R --> E[Estampar la instantánea<br/>con escala k y traslación]
```

## Con WebGL

La instantánea no es una imagen sino un **lote de segmentos** en la GPU (capa `ghost` de [[Dibujo con WebGL]]). Entre reconstrucciones, el shader aplica la misma transformación `(k, tx, ty)`. El resultado es nítido, con borde difuso de 1,8 px y opacidad 0,42, y el lienzo propio del fantasma ya no se usa.

## Aspecto (Canvas 2D)

El lienzo tiene la mitad de resolución que la pantalla y CSS lo estira: el reescalado lo suaviza solo, sin filtros de desenfoque, que eran caros. La opacidad (0,42) también la da CSS.

## Relacionado
- [[Núcleo del motor]]
- [[Decisiones de diseño#D-11 Jardín fantasma como instantánea]]
