---
tags: [jardin, interfaz, rendimiento]
aliases: [Backdrop]
---

# Fondo aplanado

Archivos: `src/backdrop.ts`, `src/paper.ts`.

## Idea

Todo lo decorativo y estático del fondo se compone en **una sola imagen**, que se usa como `background-image` del escenario:

- el papel y sus dos aguadas tibias;
- el tinte del atardecer;
- la marca de agua (el laberinto de 1709, enorme, girado −4° y al 9 %);
- las manchas de óxido de los bordes y el aro de taza;
- la viñeta;
- las marcas de corte en las esquinas.

> [!important] Por qué
> Antes eran seis capas a pantalla completa (la marca de agua, además, giraba). La GPU integrada tenía que mezclarlas todas en cada cuadro, aunque no cambiaran. Ahora es una sola capa. Ver [[Decisiones de diseño#D-10 Aplanar el fondo]].

## Dos niveles

```mermaid
flowchart LR
  subgraph Una vez por tamaño de ventana
    P[Papel + aguadas] --> Base
    WM[Marca de agua SVG] --> Base
    OX[Óxido] --> Base
    V[Viñeta + marcas] --> Base
  end
  Base --> C[Copiar base]
  D[Tinte de atardecer<br/>escalón 0…8] --> C
  C --> PNG[toBlob → URL] --> CSS[background-image]
```

- La **base** se compone solo cuando cambia el tamaño de la ventana. Rasterizar el SVG gigante del laberinto es lo caro: la primera versión lo hacía en cada escalón y provocaba tareas de hasta 1,3 s en el hilo de la interfaz.
- Cada **escalón del atardecer** (hay 8) solo copia la base y le suma dos degradados.
- La resolución tope es 1,5×: el fondo es suave y no necesita más.

## El atardecer

Es cíclico: el papel se entibia y vuelve a enfriarse cada ~14 órdenes de magnitud de zoom, porque el viaje no termina. En `App.tsx`:

$$\text{escalón} = \operatorname{round}\left(\frac{1 - \cos(2\pi \cdot m / 14)}{2} \cdot 8\right)$$

donde *m* es el log10 del aumento respecto del presente.

## Relacionado
- [[Interfaz]]
- [[Rendimiento]]
