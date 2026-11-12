---
tags: [jardin, funciones]
---

# Funciones de navegación

Todas viven en [[Núcleo del motor|GardenCore]], salvo los fundidos y la etiqueta, que son de la [[Interfaz]].

## Deriva

La cámara desciende sola por decisiones elegidas al azar, con preferencia por los senderos centrales. Tiene cuatro velocidades y se retoma 3,5 s después de la última interacción. Ver [[Núcleo del motor#Estados del bucle]].

## Zoom orientado

Al **acercarse** (rueda, pellizco o `+`), el punto hacia el que se amplía se corre un poco desde el cursor hacia el nodo más cercano donde el fractal continúa (`continuationNear`).

$$z = m + (t - m) \cdot 0{,}32 \cdot e^{-(d / 0{,}55\,\min(W,H))^2}$$

donde *m* es el cursor, *t* el nodo y *d* la distancia entre ambos. Cuanto más lejos está el nodo, menos tira, así que nunca hay un salto brusco. Al alejarse no se orienta.

## Sendero al azar

Desde el abanico que se está mirando, elige entre 4 y 7 hijos al azar y viaja hasta el último con un zoom continuo. Al llegar espera 4,5 s antes de retomar la deriva.

## Buscar tu sendero

Inspirada en la versión digital de *La biblioteca de Babel* de Jonathan Basile, donde cada texto tiene un lugar fijo.

```mermaid
flowchart LR
  T["«Jorge Luis Borges»"] --> N["normalizar<br/>jorge luis borges"]
  N --> H["FNV-1a<br/>→ semilla"]
  H --> R["mulberry32"]
  R --> D["profundidad 5–9"]
  R --> I["en cada decisión:<br/>índice = ⌊azar · n⌋"]
  I --> A["dirección<br/>26·9·18·9·14·31·27"]
  A --> V["viaje desde el presente"]
  A --> M["marcar el sendero en rojo"]
```

- La normalización quita tildes, mayúsculas y espacios: «Jorge Luis Borges» y «jorge luis BORGES» llevan al mismo sendero.
- El camino **siempre parte del presente** (`presentRef`, re-expresado en cada re-anclaje). Si el presente está a más de 10 decisiones, la interfaz hace un fundido, vuelve al presente y repite la búsqueda.
- **Cómo se nota que esas decisiones son tuyas**:
  - el sendero va en rojo de rubricación, visible aun en abanicos diminutos;
  - cada nodo lleva un anillo y un rótulo (««Borges» · 3/7», «· destino»);
  - las frases junto a esas decisiones nombran lo buscado. La forma depende de qué se escribió (`queryKind`): un **nombre** («Borges toma el otro tren.»), una **fecha** («El 12 de marzo de 1990, …» o «En 1941, …») o una **pregunta** («Una respuesta: todavía no.»);
  - abajo queda una etiqueta: tocándola se vuelve a recorrer el sendero y la × lo borra.

## Volver al presente

Si el presente está a 14 decisiones o menos, se desandan con un zoom continuo de hasta 4,2 s. Si está más lejos, se hace un fundido. Al llegar, si el redondeo dejó la raíz en otro abanico, se fija el presente exacto con `reset()`.

## Relacionado
- [[Render#Sendero buscado]]
- [[Jardín infinito y re-anclaje]]
