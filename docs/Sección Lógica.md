---
tags: [jardin, contenido, logica]
aliases: [cálculo de predicados, LogicPanel]
---

# Sección Lógica

Archivos: `src/content.ts` (sección `logica`), `src/components/LogicPanel.tsx`, `src/components/Island.tsx`.

Relaciona el jardín con el **cálculo de predicados** (lógica de primer orden). Tiene dos partes: un texto didáctico con fórmulas y un **panel que evalúa fórmulas en vivo** sobre la decisión que se está mirando.

## Recorrido del texto

1. **Proposiciones**: *p* = «Yu Tsun toma el tren»; `p ∨ ¬p` (tercero excluido) y `¬(p ∧ ¬p)` (no contradicción).
2. **Predicados del dominio**: `Decisión(x)`, `Sendero(s)`, `Sale(s, x)`, `Llega(s, y)`, `Antes(x, y)`, `Elige(x, s)`.
3. **Axiomas del jardín**, que la página cumple de verdad:
   - toda decisión se abre en al menos dos senderos;
   - todo sendero lleva a exactamente una decisión (`∃!`);
   - no hay primera ni última decisión;
   - `Antes` es transitiva;
   - el pasado de cada decisión es lineal: el jardín es un **árbol**.
4. **Una vida y el jardín**: `∀x ∃!s Elige(x, s)` (una vida) frente a `∀x ∀s (Sale(s, x) → Ocurre(s))` (Ts'ui Pên). La diferencia cabe en un cuantificador.
5. **Contradicción sin contradicción**: `◇p ∧ ◇¬p` es consistente y `p ∧ ¬p` no lo es. Mundos posibles de Kripke.
6. **Tiempo ramificado**: Arthur Prior y la lógica CTL (`EF p`, `AF p`, `AG EF p`).
7. **Dos infinitos**: el lema de Kőnig (la deriva recorre una rama infinita) y el argumento diagonal de Cantor (hay más vidas posibles que decisiones).
8. **Buscar tu sendero como función**: es determinista y no inyectiva, por el principio del palomar.

Las fórmulas se guardan como `formulas: [{ f, reading }]` dentro de cada bloque, y la isla las muestra destacadas con su lectura en castellano.

## Panel de evaluación en vivo

```mermaid
flowchart LR
  M["Motor<br/>evento status"] -- "nivel, folio, senderos,<br/>¿sendero buscado?" --> A[App]
  A -- "status, running" --> I["Island<br/>(sección Lógica)"]
  I --> L["LogicPanel<br/>fórmulas → V / F"]
```

*a* es la decisión que se está mirando.

| Fórmula | Verdadera cuando |
|---|---|
| `Decisión(a)` | siempre (muestra el folio) |
| `∃s₁ … ∃sₖ (⋀ Sale(sᵢ, a) ∧ ⋀ sᵢ ≠ sⱼ)` | *k* = senderos de *a* (`status.branches`) ≥ 2 |
| `Presente(a)` | nivel = 0 |
| `Antes(p₀, a)` / `Antes(a, p₀)` | nivel > 0 / nivel < 0 |
| `∃y Antes(y, a)`, `∃y Antes(a, y)` | siempre (no hay primera ni última) |
| `Deriva(a)` | la deriva avanza (`running`) |
| `∃s (Rubricado(s) ∧ Sale(s, a))` | *a* pertenece al sendero buscado (`status.trail`) |
| `Etapa(a)` | muestra la etapa de la vida ([[Base de textos de la vida]]) |
| `◇p ∧ ◇¬p` | siempre que *a* tenga al menos 2 senderos |
| `p ∧ ¬p` | nunca |

Para alimentarlo, el estado del motor incluye `branches` (en cuántos senderos se abre la decisión actual) y `trail` (paso, total y si es el destino).

## Relacionado
- [[Funciones de navegación#Buscar tu sendero]]
- [[Decisiones de diseño#D-16 Sección de lógica]]
