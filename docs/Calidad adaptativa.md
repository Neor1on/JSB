---
tags: [jardin, motor, rendimiento]
---

# Calidad adaptativa

En `GardenCore.ts` (`QUALITY`, `adaptQuality`, `setQuality`).

El motor mide en cada cuadro dos cosas, con media móvil exponencial:

- **frameMs**: el tiempo real entre cuadros. Refleja todo, incluida la composición en la GPU.
- **workMs**: cuánto tarda el propio `tick` (CPU del motor).

## Niveles

| Nivel | dpr máx. | Senderos por cuadro | Abanico mín. | Abanicos nuevos | Luciérnagas | Fantasma |
|---|---|---|---|---|---|---|
| 0 | 0,75 | 500 | 5 px | 24 | 0 | apagado |
| 1 | 1 | 900 | 4 px | 30 | 16 | cada 0,8 s |
| 2 | 1,25 | 1500 | 3 px | 36 | 28 | cada 0,6 s |
| 3 | 1,5 | 2200 | 2,5 px | 40 | 40 | cada 0,5 s |
| 4 | 2 | 3000 | 2 px | 40 | 48 | cada 0,4 s |

Arranca en el nivel **0** si el equipo tiene 4 núcleos o menos, y en el **1** si tiene más. Sube solo si sobra margen.

## Reglas

```mermaid
stateDiagram-v2
  [*] --> Medir
  Medir --> Lento: frameMs > 24 ms o workMs > 14 ms
  Medir --> Holgado: frameMs < 18,5 ms y workMs < 5 ms
  Lento --> Bajar: sostenido 0,8 s
  Holgado --> Subir: sostenido 12 s y sin bajadas en los últimos 45 s
  Bajar --> Espera: nivel − 1
  Subir --> Espera: nivel + 1
  Espera --> Medir: 2,5 s
```

- Bajar es rápido (0,8 s) y subir es lento (12 s, y nunca dentro de los 45 s posteriores a una bajada): se prefiere quedar un poco por debajo antes que oscilar.
- Cada cambio de nivel reajusta el tamaño de los lienzos (`applySizes`), la cantidad de luciérnagas y la frecuencia del fantasma.
- La calidad se decide **al comienzo** del cuadro: si el cambio borra los lienzos, se redibujan en ese mismo cuadro.
- Si la pestaña queda en segundo plano (más de 250 ms entre cuadros), no se mide.

> [!bug] El parpadeo
> Antes la calidad se decidía al final del cuadro. Al cambiar el tamaño, el lienzo se borraba y ese cuadro salía vacío. Como además el nivel oscilaba (bajaba y volvía a subir a los 6 s), el destello se repetía cada cierto tiempo. Se corrigió con la decisión al inicio y con la histéresis.

> [!note] Capas apagadas
> En el nivel 0 el fantasma y las luciérnagas se apagan, y la interfaz los oculta con `display: none` (evento `layers`). Así, además de no dibujarlos, la GPU no tiene que componerlos.

## Relacionado
- [[Rendimiento]]
- [[Render]]
