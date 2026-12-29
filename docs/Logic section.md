---
tags: [garden, content, logic]
aliases: [predicate calculus, LogicPanel]
---

# Logic section

Files: `src/content.ts` (section `logica`), `src/components/LogicPanel.tsx`, `src/components/Island.tsx`.

It relates the garden to **predicate calculus** (first-order logic). It has two parts: an educational text with formulas and a **panel that evaluates formulas live** on the decision being looked at.

![The Logic section with the live evaluation panel](images/logic.jpg)

## Outline of the text

1. **Propositions**: *p* = "Yu Tsun takes the train"; `p ∨ ¬p` (excluded middle) and `¬(p ∧ ¬p)` (non-contradiction).
2. **Predicates of the domain**: `Decision(x)`, `Path(s)`, `Leaves(s, x)`, `Reaches(s, y)`, `Before(x, y)`, `Takes(x, s)` (in Spanish: `Decisión`, `Sendero`, `Sale`, `Llega`, `Antes`, `Elige`).
3. **Axioms of the garden**, which the page really satisfies:
   - every decision opens into at least two paths;
   - every path leads to exactly one decision (`∃!`);
   - there is no first and no last decision;
   - `Before` is transitive;
   - the past of each decision is linear: the garden is a **tree**.
4. **A life and the garden**: `∀x ∃!s Takes(x, s)` (a life) versus `∀x ∀s (Leaves(s, x) → Happens(s))` (Ts'ui Pên). The difference fits in a quantifier.
5. **Contradiction without contradiction**: `◇p ∧ ◇¬p` is consistent and `p ∧ ¬p` is not. Kripke's possible worlds.
6. **Branching time**: Arthur Prior and the CTL logic (`EF p`, `AF p`, `AG EF p`).
7. **Two infinities**: Kőnig's lemma (the drift walks an infinite branch) and Cantor's diagonal argument (there are more possible lives than decisions).
8. **Find your path as a function**: `f(name) = ⟨a₁, …, a₆⟩`, deterministic and not injective, by the pigeonhole principle.

Formulas are stored as `formulas: [{ f, reading }]` inside each block, and the island shows them highlighted with their reading in the current language.

## Live evaluation panel

```mermaid
flowchart LR
  M["Engine<br/>status event"] -- "level, folio, paths,<br/>marked path?" --> A[App]
  A -- "status, running" --> I["Island<br/>(Logic section)"]
  I --> L["LogicPanel<br/>formulas → T / F"]
```

*a* is the decision being looked at. Predicate names and truth values follow the language (`V`/`F` in Spanish, `T`/`F` in English).

| Formula | True when |
|---|---|
| `Decision(a)` | always (shows the folio) |
| `∃s₁ … ∃sₖ (⋀ Leaves(sᵢ, a) ∧ ⋀ sᵢ ≠ sⱼ)` | *k* = paths of *a* (`status.branches`) ≥ 2 |
| `Present(a)` | level = 0 |
| `Before(p₀, a)` / `Before(a, p₀)` | level > 0 / level < 0 |
| `∃y Before(y, a)`, `∃y Before(a, y)` | always (there is no first or last) |
| `Drift(a)` | the drift is moving (`running`) |
| `∃s (Marked(s) ∧ Leaves(s, a))` | *a* belongs to the marked path (`status.trail`) |
| `Stage(a)` | shows the life stage ([[Life text bank]]) |
| `◇p ∧ ◇¬p` | whenever *a* has at least 2 paths |
| `p ∧ ¬p` | never |

To feed it, the engine status includes `branches` (how many paths the current decision opens into) and `trail` (step, total and whether it is the destination).

## Related
- [[Navigation features#Find your path]]
- [[Design decisions#D-16 Logic section]]
