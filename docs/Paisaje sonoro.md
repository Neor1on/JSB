---
tags: [jardin, sonido]
aliases: [Soundscape]
---

# Paisaje sonoro

Archivo: `src/engine/soundscape.ts`. Corre en el hilo principal con la Web Audio API y no usa archivos: todo se sintetiza. Está apagado por defecto; el navegador exige que el visitante lo active.

## Tono infinito (Shepard–Risset)

Ocho senoidales separadas por octavas, desde 27,5 Hz. Cada una tiene un volumen en forma de campana centrada en ~290 Hz:

$$\text{pos}_i = (i + \text{shift}) \bmod 8 \qquad f_i = 27{,}5 \cdot 2^{\text{pos}_i} \qquad g_i = e^{-(\text{pos}_i - 3{,}4)^2 / (2 \cdot 1{,}1^2)}$$

con `shift = log-zoom / 3,7` (una octava por decisión, aproximadamente). Al acercarse todas suben; la que sale por arriba reaparece por abajo justo cuando su volumen es casi nulo. El oído percibe un **ascenso sin fin**, y al alejarse, un descenso sin fin.

## Ecos

Todo pasa por un bus con:
- una **reverberación** larga (respuesta al impulso de ruido con caída de 7 s);
- un **retardo que rebota** entre izquierda (0,47 s) y derecha (0,71 s), con realimentación del 48 % y un filtro que lo apaga.

## Notas de decisión

Cada decisión cruzada deja una nota pentatónica (do, re, mi, sol, la) lejana: aguda hacia el futuro, grave hacia el pasado.

## Capa de pausa

```mermaid
stateDiagram-v2
  Movimiento --> Quieta: 0,7 s sin moverse la cámara
  Quieta --> Movimiento: zoom o desplazamiento
  state Quieta {
    [*] --> Sostener
    Sostener: el tono infinito se detiene en su altura
    Sostener --> Quinta: entra una quinta tenue
    Quinta --> Notas: notas pentatónicas lentas cada 2,4–4,6 s
  }
```

Cuando la cámara queda quieta, la música **no se corta**: se sostiene en la altura que alcanzó, suma una quinta y notas lentas construidas desde esa misma altura (dos senoidales apenas desafinadas, en los mismos ecos). Al moverse otra vez, esa capa se retira y el tono retoma el ascenso o el descenso desde donde estaba.

## Relacionado
- [[Interfaz]]
- [[Funciones de navegación]]
