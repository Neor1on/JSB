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

Solo acepta **nombres**. La cámara va a la **primera** decisión de esa persona y una ficha guía por las siguientes, una por etapa de la vida. El detalle está en [[Recorrido de un nombre]].

- `searchPath(nombre)` valida, arma las seis decisiones, marca el sendero en rojo y viaja a la primera.
- `crossWith(nombre)` y `whatIf(desde, paso, opción)` marcan una segunda vida en azul.
- `trailGo(paso, vida)` viaja a la decisión pedida y la deja quieta: mientras dura el recorrido la deriva espera (`guided`). Reanudar la deriva o cerrar la ficha la libera.
- El camino **siempre parte del presente** (`presentRef`, re-expresado en cada re-anclaje). Si el presente está a más de 14 decisiones, la interfaz hace un fundido, vuelve al presente y repite la búsqueda.

## Volver al presente

Si el presente está a 14 decisiones o menos, se desandan con un zoom continuo de hasta 4,2 s. Si está más lejos, se hace un fundido. Al llegar, si el redondeo dejó la raíz en otro abanico, se fija el presente exacto con `reset()`.

## Relacionado
- [[Render#Sendero buscado]]
- [[Jardín infinito y re-anclaje]]
