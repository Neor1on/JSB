---
tags: [jardin, interfaz, react]
aliases: [App]
---

# Interfaz (`App.tsx`)

`App` guarda el estado de la interfaz y conecta todo: el motor (a través de `EngineHandle`), la [[Isla dinámica]], el [[Fondo aplanado]] y el [[Paisaje sonoro]].

## Estado

| Estado | De dónde sale | Para qué |
|---|---|---|
| `status` | evento `status` del motor | Contador inferior, notas al margen («Decisión XLII · Vejez», «Folio 7f3a·2c91»), aumento ×10ⁿ, atardecer, panel de [[Sección Lógica]] (usa `branches` y `trail`) |
| `running` | evento `running` | Botón Pausar / Reanudar y punto ámbar de la isla |
| `speed` | el visitante; se recuerda en `localStorage` | Velocidad de la deriva |
| `sound` | el visitante | Sonido activo o no |
| `echo` | cruce de cada 3 decisiones, o una búsqueda | Frase breve que aparece y se desvanece |
| `journey` | una búsqueda, un cruce o un «¿y si?» | Ficha del recorrido (`JourneyCard`): las dos vidas, la activa, el paso y dónde se separan. Ver [[Recorrido de un nombre]] |
| `fading` | volver al presente o buscar desde muy lejos | Fundido del escenario |

## Flujo de un evento

```mermaid
sequenceDiagram
  participant M as Motor (Worker)
  participant A as App
  participant S as Soundscape
  participant B as Backdrop
  M-->>A: status {level: 3, magnitude: 5,2, seed}
  A->>S: update(log-zoom) · note(+1)
  A->>A: ¿level múltiplo de 3? → eco
  A->>A: setStatus → re-render
  A->>B: update(W, H, escalón de atardecer)
  M-->>A: motion {moving: false}
  A->>S: setMoving(false) → capa de pausa
```

## Comandos al motor

Todos pasan por `engineRef.current` (un `EngineHandle`):
- **Inmediatos**: `setAuto`, `setSpeed`, `zoomBy`, `panBy`, `randomPath`, `clearTrail`, `reset`.
- **Con respuesta (promesa)**: `searchPath(nombre)` devuelve el recorrido (o el motivo del rechazo); `trailGo(paso)` dice si pudo viajar; `returnToPresent()` dice si pudo viajar (si no, la interfaz hace un fundido).

## Atajos de teclado

| Tecla | Acción |
|---|---|
| Espacio | Pausar / reanudar |
| `+` / `-` | Acercar / alejar (con [[Funciones de navegación#Zoom orientado|zoom orientado]]) |
| Flechas | Desplazar |
| `0` / Inicio | Volver al presente |
| `[` / `]` | Velocidad más lenta / más rápida |

No se activan mientras se escribe ni con el foco dentro de la isla.

## Textos

`content.ts` guarda las secciones (La idea, El cuento, Por qué un fractal, Teoría, Lógica, Sobre Borges), los ecos y las plantillas de búsqueda. Las frases de las decisiones están en `lifeTexts.ts` ([[Base de textos de la vida]]).

> [!warning] Derechos de autor
> Ningún texto reproduce el cuento: son paráfrasis y reflexiones propias. El texto de Borges sigue protegido y sus herederos suelen reclamarlo. `Cuento.md`, en la raíz, no forma parte del sitio compilado: no conviene subirlo a un repositorio público.

## Relacionado
- [[Isla dinámica]]
- [[Worker y protocolo]]
