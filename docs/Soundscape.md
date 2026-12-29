---
tags: [garden, sound]
aliases: [Sound]
---

# Soundscape

File: `src/engine/soundscape.ts`. It runs on the main thread with the Web Audio API and uses no audio files: everything is synthesised. It is off by default (the browser requires the visitor to switch it on), and the module itself is **downloaded only the first time** sound is enabled.

## Endless tone (Shepard–Risset)

Eight sine waves an octave apart, from 27.5 Hz. Each has a bell-shaped volume centred around ~290 Hz:

$$\text{pos}_i = (i + \text{shift}) \bmod 8 \qquad f_i = 27.5 \cdot 2^{\text{pos}_i} \qquad g_i = e^{-(\text{pos}_i - 3.4)^2 / (2 \cdot 1.1^2)}$$

with `shift = log-zoom / 3.7` (roughly one octave per decision). Zooming in, they all rise; the one leaving at the top reappears at the bottom just when its volume is almost zero. The ear perceives an **endless ascent**, and when zooming out, an endless descent.

## Echoes

Everything goes through a bus with:
- a long **reverb** (impulse response of noise with a 7 s decay);
- a **ping-pong delay** between left (0.47 s) and right (0.71 s), with 48 % feedback and a filter that dulls it.

## Decision notes

Each decision crossed leaves a distant pentatonic note (C, D, E, G, A): high towards the future, low towards the past.

## Pause layer

```mermaid
stateDiagram-v2
  Moving --> Still: 0.7 s without camera motion
  Still --> Moving: zoom or shift
  state Still {
    [*] --> Hold
    Hold: the endless tone stops at its pitch
    Hold --> Fifth: a faint fifth comes in
    Fifth --> Notes: slow pentatonic notes every 2.4–4.6 s
  }
```

When the camera stands still, the music **does not stop**: it holds the pitch it reached, adds a fifth and slow notes built from that same pitch (two slightly detuned sine waves, in the same echoes). When moving again, that layer withdraws and the tone resumes its ascent or descent from where it was.

## Related
- [[Interface]]
- [[Navigation features]]
