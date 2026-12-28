---
tags: [jardin, interfaz]
---

# Isla dinámica

Archivo: `src/components/Island.tsx`. Imita **el funcionamiento** de la isla dinámica de Apple: una píldora que se transforma.

## Estados

```mermaid
stateDiagram-v2
  [*] --> Píldora
  Píldora --> Menú: mouse encima / toque
  Menú --> Píldora: mouse afuera (260 ms) / Esc / clic afuera
  Menú --> Lectura: elegir una sección
  Lectura --> Menú: flecha atrás
  Lectura --> Píldora: cerrar / Esc / clic afuera
  Menú --> Píldora: azar / búsqueda / volver al presente
```

- **Píldora**: el logotipo (el laberinto de 1709), los íconos de las secciones y el punto ámbar que late mientras la deriva avanza.
- **Menú**: secciones, «Sendero al azar», buscador, velocidad y controles (pausa, sonido, volver al presente).
- **Lectura**: la sección elegida, con desplazamiento propio.

> [!note] No se cierra mientras escribís
> Si el foco está en el buscador, sacar el mouse no cierra la isla.

> [!note] El buscador solo acepta nombres
> Si lo escrito no es un nombre válido, aparece debajo el motivo («Un nombre no lleva números.») y no se busca. Ver [[Recorrido de un nombre]].

## Animación

Solo CSS, sin librería de animación (antes usaba `motion`, que pesaba unos 130 KB de JavaScript).

```mermaid
sequenceDiagram
  participant U as Usuario
  participant I as Island
  participant P as Panel visible
  U->>I: abre el menú
  I->>P: monta el panel nuevo (fundido pane-in)
  I->>P: ResizeObserver mide su tamaño
  P-->>I: ancho y alto
  I->>I: fija width/height → transición CSS
```

- La isla toma el **tamaño medido** del panel que muestra y lo transiciona con `cubic-bezier(0.32, 1.22, 0.42, 1)`: se pasa apenas y vuelve, como un resorte.
- El panel queda **centrado** mientras la isla crece alrededor, como en la isla dinámica.
- El panel nuevo entra con un leve desenfoque y escala (`@keyframes pane-in`). La salida no se anima.
- La primera medición no se anima (clase `is-animated` recién después).
- Con «reducir movimiento» no hay transiciones.

## Logotipo

`LabyrinthLogo.tsx` inserta `assets/labyrinth.svg`: los bordes de los senderos del grabado *Dessein d'un Labirinte avec des cabinets et Fontaines* (Dezallier d'Argenville, 1709), vectorizados con OpenCV. Se dibuja con `currentColor` y un trazo que no escala.

## Relacionado
- [[Interfaz]]
- [[Funciones de navegación]]
