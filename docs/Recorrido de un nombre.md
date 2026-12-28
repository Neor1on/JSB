---
tags: [jardin, funciones, textos, interfaz]
aliases: [Buscar tu sendero, Recorrido guiado, lifeDecisions, Jardín común, Cruce de nombres]
---

# Recorrido de un nombre

Archivos: `src/lifeDecisions.ts` (base de dilemas, jardín común y validación), `src/components/JourneyCard.tsx` (la ficha), y en [[Núcleo del motor|GardenCore]]: `searchPath`, `crossWith`, `whatIf`, `trailGo`, `clearSecond`, `clearTrail` y `setOcclusion`.

Inspirado en la versión digital de *La biblioteca de Babel* de Jonathan Basile: cada nombre tiene un lugar fijo en el jardín. El mismo nombre cuenta siempre la misma vida.

## Qué ve quien busca

1. Escribe un nombre en la isla. Si no es válido, aparece el motivo y no se busca.
2. La cámara viaja a la **primera** decisión (Infancia) y se queda quieta.
3. Abajo aparece una ficha con la etapa, la pregunta, lo elegido y las otras opciones.
4. Con **Siguiente →** (la flecha →, o deslizando el dedo sobre la ficha) pasa a la decisión siguiente; con **←** vuelve. En la última, **Terminar** cierra el recorrido.
5. En el dibujo, la rama elegida va en rojo con su rótulo, y las demás opciones de esa decisión van sobre sus ramas en tinta común.
6. **¿Y si…?**: tocar otra opción arma la vida en la que la persona eligió eso. Va en azul, y desde ahí la persona sigue eligiendo sola.
7. **Cruzar con otro nombre**: la segunda vida va en azul y la ficha dice dónde se separan.

## El jardín común

La pregunta pertenece a la **decisión**, no a la persona. Cada abanico del jardín (identificado por su semilla) plantea un dilema de la etapa que le toca, y cada opción tiene **su rama fija**. Lo único que cambia de un nombre a otro es la respuesta.

```mermaid
flowchart TD
  F["abanico (semilla)"] --> D["dilemmaFor(semilla, etapa)<br/>¿Qué estudia?"]
  F --> B["optionBranches(semilla, n, opciones)<br/>medicina → rama 4, música → rama 9…"]
  N["nombre"] --> K["nameKey: sin tildes ni mayúsculas"]
  K --> P["pickFor(clave, dilema)<br/>FNV-1a(nombre | pregunta) mod opciones"]
  D --> P
  P --> R["rama tomada = B[opción]"]
  B --> R
  R --> H["abanico hijo: la etapa siguiente"]
```

Consecuencias:
- **Dos nombres que responden lo mismo caminan literalmente por la misma rama**, y se separan en la primera decisión en que responden distinto. Ejemplo: Ana María y Juan comparten la infancia y se separan en la adolescencia (ella se suma a un grupo de teatro; él entra a un equipo de básquet).
- Ante la **misma pregunta**, el mismo nombre responde siempre lo mismo, aunque la encuentre en otra rama (en una vida alternativa, por ejemplo).
- Las opciones se reparten por la zona central del abanico, separadas para que sus rótulos no se pisen, y el orden de las opciones sobre las ramas también depende del abanico.

## Dos vidas: roja y azul

El motor guarda hasta dos vidas (`lives[0]` roja, `lives[1]` azul). Una vida es un nombre y, si es alternativa, las respuestas forzadas: `overrides`, paso → opción.

| Acción | Vida azul | La cámara va a |
|---|---|---|
| `searchPath(nombre)` | se borra | paso 1 |
| `crossWith(nombre)` | otro nombre, sin respuestas forzadas | la decisión donde se separan |
| `whatIf(desde, paso, opción)` | el mismo nombre, con la opción forzada en ese paso (y las forzadas anteriores) | ese paso |
| `clearSecond()` | se borra | — |

- Cada vez que cambian, `refreshTrails()` recalcula los dos caminos desde el presente y le pasa al [[Render]] los senderos (`Trail`, con su color) y las opciones de cada decisión (`TrailOptions`).
- **Rama compartida**: si las dos vidas toman la misma rama, el azul se dibuja debajo, más ancho, y queda como un filete a los lados del rojo.
- En la ficha, la opción que tomó la otra vida en la misma decisión se marca con su color y su nombre (o «otra vida», «vida original»).
- El punto del paso donde se separan lleva un anillo azul.

## Qué cuenta como nombre

`checkName` acepta solo letras (con tildes y ñ), espacios, guion y apóstrofo; de 2 a 40 caracteres y hasta 3 palabras. Devuelve el nombre prolijo, con mayúscula inicial en cada palabra («ana maría» → «Ana María», «jean-luc» → «Jean-Luc»).

| Entrada | Resultado |
|---|---|
| `Ana 1990` | «Un nombre no lleva números.» |
| `Ana María López Pérez` | «Hasta tres palabras: nombre y apellido.» |
| `¿Quién?` | «Solo letras, espacios, guiones y apóstrofos.» |
| `o'brien` | «O'Brien» |

## La base de dilemas

Seis etapas, en orden: infancia, adolescencia, juventud, adultez, madurez y vejez. Cada etapa tiene cuatro **dilemas**. Un dilema es una pregunta concreta con opciones que **se excluyen entre sí**:

> ¿Qué estudia? → estudia medicina · estudia música · estudia ingeniería · estudia letras · aprende el oficio de carpintería · no estudia y empieza a trabajar

Reglas de escritura:
- Cada opción es un predicado en tercera persona que sigue al nombre: «Ana María **se suma a un grupo de teatro**».
- **Sin marcas de género** (nada de «decidido/decidida»), para que sirvan con cualquier nombre.
- Opciones concretas, típicas de la etapa y distintas entre sí: así no hay decisiones ambiguas.

## Encuadre y ficha

- `trailGo(paso, vida)` encuadra la decisión en la parte de la pantalla que la ficha no tapa: la interfaz mide la ficha y se lo dice al motor con `setOcclusion(px)`. La rama tomada queda cerca del centro de esa zona.
- Mientras dura el recorrido, la deriva espera (`guided`). Se libera al cerrar la ficha o al reanudar la deriva.
- El margen izquierdo muestra «Sendero de Ana María · Juventud» mientras la decisión visible es del recorrido.

### En celulares

Por debajo de 560 px de ancho, la ficha es una **hoja que sale desde abajo**, de borde a borde, con una manija, botones de al menos 40 px y las opciones en una fila que se desliza. Deslizar el dedo a los lados sobre la ficha pasa de decisión. La píldora de la isla muestra solo el logo y el punto de la deriva, y los paneles de la isla se desplazan si no entran en la pantalla.

## Relacionado
- [[Funciones de navegación]]
- [[Render]]: los senderos en rojo de rubricación y azul ferrogálico
- [[Base de textos de la vida]]: las frases de las demás ramas
- [[Decisiones de diseño]] (D-20, D-21)
