---
tags: [jardin, contenido, textos]
aliases: [lifeTexts, etapas de la vida]
---

# Base de textos de la vida

Archivo: `src/lifeTexts.ts`. Son las frases que aparecen junto a algunas decisiones al acercarse.

## Recorrer el jardín es recorrer una vida

La frase depende de **qué tan lejos del presente** está la decisión:

```mermaid
flowchart LR
  A["≤ −10<br/>Antes de nacer"] --> I["−9…−7<br/>Infancia"] --> AD["−6…−4<br/>Adolescencia"] --> J["−3…−1<br/>Juventud"]
  J --> P(("0…2<br/>Adultez<br/>(presente)"))
  P --> M["3…6<br/>Madurez"] --> V["7…10<br/>Vejez"] --> D["≥ 11<br/>Después"]
```

- **Antes de nacer**: decisiones de quienes vinieron antes («Tu bisabuela decide emigrar en otro país»). Como el pasado del jardín no termina, hacia atrás siempre hay más antepasados.
- **Después**: decisiones de quienes vienen después («Un nieto escribe sobre vos una mañana cualquiera»). Como el futuro tampoco termina, siempre hay alguien más.

La nota del margen izquierdo muestra la etapa actual («Decisión VII · Vejez»).

## Dos fuentes

1. **Frases escritas a mano**: unas 10 a 13 por etapa, de muchos temas (trabajo, amor, familia, salud, estudio, viajes, dinero, amistad, pérdidas, oficios).
2. **Gramática**: una acción propia de la etapa más entre 0 y 3 piezas opcionales, casi siempre 1 o 2, para que las frases no se alarguen:

```
[apertura] acción [compañía] [circunstancia] [cierre].
«Por amor,» «mudarse al mar» «con sus hijos» «a los cincuenta y tantos» «, por última vez».
```

- **Apertura**: «Casi sin pensarlo,», «Por miedo,», «Contra todo consejo,»…
- **Compañía**, propia de cada etapa: en la infancia, «con su abuela» (nunca «con su pareja»); en la vejez, «con sus nietos».
- **Circunstancia**, propia de cada etapa: «en el recreo», «a los quince», «con poco dinero», «un martes cualquiera», «cuando los hijos ya se fueron», «una tarde de lluvia».
- **Cierre**: «, por primera vez», «, por última vez», «, a medias»…

Con un 5 % de probabilidad aparece un desenlace del cuento («Albert es su amigo.»).

> [!info] Tamaño
> `lifeFragmentCount()` da **172 693** frases distintas posibles.

## Determinismo

`lifeFragment(semilla, nivel)` usa `rng(hash32(semilla, 0x11fe))`: cada decisión dice **siempre lo mismo**. El [[Render]] conoce el nivel de cada abanico porque lo hereda en el recorrido: el abanico base tiene `nivel de la raíz − 2` y cada hijo suma 1.

## Cómo ampliarla

Cada etapa es un objeto con cuatro listas en `BANKS`: `curated`, `actions`, `when` y, opcionalmente, `company`. Agregar elementos a cualquiera de ellas multiplica las combinaciones. Las acciones van en infinitivo, salvo en «Antes de nacer» y «Después», que llevan sujeto.

## Relacionado
- [[Render#Rótulos]]
- [[Decisiones de diseño#D-17 Textos de la vida por etapas]]
