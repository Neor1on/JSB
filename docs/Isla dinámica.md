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

## Animación

Usa `motion` (Framer Motion) con `layout`: al cambiar el contenido, la caja se anima sola hasta el nuevo tamaño con un resorte (`stiffness 420`, `damping 34`). El contenido entra y sale con un leve desenfoque y escala. Los radios de borde también se animan (22 → 30 px).

## Logotipo

`LabyrinthLogo.tsx` inserta `assets/labyrinth.svg`: los bordes de los senderos del grabado *Dessein d'un Labirinte avec des cabinets et Fontaines* (Dezallier d'Argenville, 1709), vectorizados con OpenCV. Se dibuja con `currentColor` y un trazo que no escala.

## Relacionado
- [[Interfaz]]
- [[Funciones de navegación]]
