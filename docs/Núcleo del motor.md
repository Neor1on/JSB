---
tags: [jardin, motor]
aliases: [GardenCore]
---

# Núcleo del motor (`GardenCore`)

Archivo: `src/engine/GardenCore.ts`. Es el corazón del sistema y **no toca el DOM**, así que corre igual en el [[Worker y protocolo|Worker]] o en el hilo principal.

## Qué contiene

- Dos [[Jardín infinito y re-anclaje|jardines]]: el **principal** (semilla `0x1941`) y el **fantasma** (`0x2b0d`).
- Dos [[Render|renderers]], uno por jardín, y las luciérnagas (`Motes`).
- La **cámara** (`main.cam`) y su **objetivo** (`goal`).
- La **deriva** automática (tramos `segA → segB`).
- Los **viajes** (al presente, al azar, a un sendero buscado).
- El control de [[Calidad adaptativa|calidad]].

## La cámara

Un `Frame` es `{ cx, cy, s }`: el centro, en coordenadas del abanico raíz, y la escala en píxeles CSS por unidad. La cámara nunca salta: en cada cuadro se acerca a `goal` con un **zoom puro** (`zoomInterp`).

> [!note] Zoom puro
> Entre dos encuadres A y B existe un punto del mundo que queda fijo en la pantalla. La escala avanza en espacio logarítmico, así que la velocidad percibida es constante, ya se pase de 1× a 2× o de 1000× a 2000×.
> $$s(t) = s_A^{1-t}\, s_B^{t} \qquad P = \frac{s_B c_B - s_A c_A}{s_B - s_A} \qquad c(t) = P + (c_A - P)\frac{s_A}{s(t)}$$

## Estados del bucle

```mermaid
stateDiagram-v2
  [*] --> Espera: reset (2,4 s)
  Espera --> Deriva: termina la espera
  Deriva --> Manual: rueda / arrastre / pellizco
  Manual --> Deriva: 3,5 s sin tocar
  Deriva --> Pausa: botón Pausar
  Pausa --> Deriva: botón Reanudar
  Manual --> Deriva: botón Reanudar (al instante)
  Deriva --> Viaje: azar / búsqueda / volver al presente
  Manual --> Viaje
  Viaje --> Espera: llegada (4,5 s; 2,4 s al presente)
  Viaje --> Manual: cualquier interacción
```

Cada cuadro (`tick`):

1. Calcula `goal` según el estado:
   - **Viaje**: zoom puro de A a B con aceleración suave (`easeInOut`).
   - **Deriva**: avanza por el tramo actual; al terminarlo elige el próximo hijo (`pickChild`, con preferencia por los senderos centrales para no escaparse por los bordes).
   - **Manual**: `goal` lo mueve la entrada; la cámara lo sigue rápido.
2. Acerca la cámara a `goal`.
3. Calcula cuánto se movió la cámara (`ratio`, `dx`, `dy`) para el paralaje del fantasma y las luciérnagas.
4. **Re-ancla** si hace falta (ver [[Jardín infinito y re-anclaje]]) y transforma todos los encuadres guardados al nuevo sistema de coordenadas.
5. Emite eventos: `status` (nivel, aumento y folio), `running` y `motion`.
6. Actualiza el [[Jardín fantasma]] y dibuja el principal **solo si la cámara cambió**.
7. Mide el tiempo y ajusta la [[Calidad adaptativa|calidad]].

## Eventos que emite

| Evento | Cuándo | Para qué lo usa la interfaz |
|---|---|---|
| `status` | Cambia el nivel, el aumento (de a 0,1 en log10) o la decisión | Contador, notas al margen, atardecer, ecos, sonido |
| `running` | La deriva empieza o deja de avanzar (incluso si la frena el mouse) | Etiqueta Pausar / Reanudar y punto ámbar |
| `motion` | La cámara empieza o deja de moverse | Capa de pausa de la música |
| `interact` | Cualquier interacción manual | Ocultar la ayuda |
| `layers` | La calidad apaga o enciende el fantasma o las luciérnagas | Ocultar lienzos vacíos |

## Velocidad de la deriva

`LOG_SPEED = 0.3` unidades de log-zoom por segundo, multiplicado por la velocidad elegida (0,5 / 0,85 / 1,4 / 2,5). Una decisión equivale a unas 3,7 unidades (el factor de zoom entre un abanico y su hijo es de alrededor de 40). En «Media» eso da unos 9 segundos por decisión.

## Relacionado
- [[Funciones de navegación]]
- [[Calidad adaptativa]]
