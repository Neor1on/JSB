# El jardín de senderos que se bifurcan

Una representación fractal e infinita del tiempo que se bifurca, inspirada en el
cuento de Jorge Luis Borges. Cada decisión se abre en un abanico de senderos, y
cada sendero vuelve a abrirse, hacia adentro y hacia afuera, sin principio ni fin.

## Funciones

- Zoom infinito en ambos sentidos, con deriva automática y control manual.
- Sendero al azar y búsqueda de un sendero propio a partir de un nombre, una fecha o una pregunta.
- Fragmentos de vidas posibles, ordenados por etapas.
- Paisaje sonoro con un tono que sube sin fin.
- Secciones de lectura: la idea, el cuento, el fractal, teoría, lógica y Borges.
- Dibujo con WebGL y respaldo en Canvas 2D, pensado para notebooks sin GPU dedicada.

## Cómo correrlo

```bash
npm install
npm run dev      # servidor de desarrollo
npm run build    # compilación en dist/
```

Requiere Node.js 20 o posterior.

## Documentación

La carpeta [`docs/`](docs/00%20Índice.md) es una bóveda de Obsidian con notas y
diagramas Mermaid que explican la arquitectura y las decisiones de diseño.

## Aviso sobre el cuento

Este es un proyecto independiente, sin relación con los herederos de Jorge Luis
Borges ni con sus editores. El cuento «El jardín de senderos que se bifurcan»
(1941) sigue protegido por derechos de autor, y este repositorio **no** contiene
su texto: los resúmenes y las frases de la aplicación son paráfrasis y
reflexiones propias. Para leer el cuento, buscá una edición de *Ficciones*.

## Créditos

- El logotipo traza los bordes de un laberinto de jardín grabado en 1709 por
  Antoine-Joseph Dezallier d’Argenville (dominio público). La imagen de
  referencia está en [`img/`](img/).
- Tipografías Cormorant Garamond y EB Garamond, servidas por Google Fonts
  (SIL Open Font License).

## Licencia

El código y los textos propios se publican bajo la [licencia MIT](LICENSE).
