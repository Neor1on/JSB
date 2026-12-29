---
tags: [garden, features, texts, interface]
aliases: [Find your path, Guided journey, lifeDecisions, Common garden, Crossing names]
---

# Journey of a name

Files: `src/lifeDecisions.ts` (dilemma bank, common garden and validation), `src/components/JourneyCard.tsx` (the card), and in [[Engine core|GardenCore]]: `searchPath`, `crossWith`, `whatIf`, `trailGo`, `clearSecond`, `clearTrail` and `setOcclusion`.

Inspired by Jonathan Basile's digital version of *The Library of Babel*: every name has a fixed place in the garden. The same name always tells the same life.

![A name's journey, with its card](images/journey.jpg)

## What the searcher sees

1. They type a name in the island. If it is not valid, the reason appears and nothing is searched.
2. The camera travels to the **first** decision (Childhood) and stays still.
3. A card appears below with the stage, the question, what was chosen and the other options.
4. With **Next →** (the → key, or swiping on the card) it moves to the next decision; **←** goes back. On the last one, **Finish** closes the journey.
5. In the drawing, the chosen branch is red with its label, and the other options of that decision sit on their branches in ordinary ink.
6. **What if…?**: tapping another option builds the life in which the person chose that. It is blue, and from there the person keeps choosing on their own.
7. **Cross with another name**: the second life is blue and the card says where they part.

![Two lives crossed: where they part](images/crossing.jpg)

## The common garden

The question belongs to the **decision**, not to the person. Each fan in the garden (identified by its seed) poses a dilemma of its stage, and each option has **its fixed branch**. The only thing that changes from one name to another is the answer.

```mermaid
flowchart TD
  F["fan (seed)"] --> D["dilemmaFor(seed, stage)<br/>index of the dilemma: What do they study?"]
  F --> B["optionBranches(seed, n, options)<br/>medicine → branch 4, music → branch 9…"]
  N["name"] --> K["nameKey: no accents or capitals"]
  K --> P["pickFor(key, stage, dilemma)<br/>FNV-1a(name | Spanish question) mod options"]
  D --> P
  P --> R["branch taken = B[option]"]
  B --> R
  R --> H["child fan: the next stage"]
```

Consequences:
- **Two names that answer the same literally walk the same branch**, and part at the first decision where they answer differently. Example: Ana María and Juan share childhood and part in adolescence (she joins a theatre group; he joins a basketball team).
- Faced with the **same question**, the same name always answers the same, even if it finds it on another branch (in an alternative life, for example).
- The options are spread over the central area of the fan, spaced so their labels do not overlap, and the order of the options on the branches also depends on the fan.

## Two languages

The dilemma bank exists in Spanish and English (`DILEMMAS: Record<Lang, …>`), with the **same dilemmas in the same order and the same number of options**. A journey step stores only indices: `{ stage, dilemma, chosen }`. The text is looked up when it is shown (`stepText(step, lang)`).

> [!important] The answer is always hashed on the Spanish question
> `pickFor` mixes the name with the **Spanish** text of the question, whatever the site's language. So switching language translates the life without changing a single answer: Ana María "waits to gather courage for next summer" in English and «espera a juntar coraje para el próximo verano» in Spanish.

## Two lives: red and blue

The engine keeps up to two lives (`lives[0]` red, `lives[1]` blue). A life is a name and, if it is an alternative one, the forced answers: `overrides`, step → option.

| Action | Blue life | The camera goes to |
|---|---|---|
| `searchPath(name)` | cleared | step 1 |
| `crossWith(name)` | another name, no forced answers | the decision where they part |
| `whatIf(from, step, option)` | the same name, with the option forced at that step (and the earlier forced ones) | that step |
| `clearSecond()` | cleared | — |

- Each time they change, `refreshTrails()` recomputes both routes from the present and hands the [[Renderer]] the paths (`Trail`, with its colour) and the options of each decision (`TrailOptions`).
- **Shared branch**: if both lives take the same branch, the blue is drawn underneath, wider, and shows as a fillet on each side of the red.
- On the card, the option the other life took at the same decision is marked with its colour and its name (or "another life", "original life").
- The point of the step where they part carries a blue ring.
- Errors come back as codes (`LifeError`: `'digits'`, `'short'`, `'noName'`, `'noTrail'`…) and the interface translates them.

## What counts as a name

`checkName` accepts only letters (with accents and ñ), spaces, hyphen and apostrophe; 2 to 40 characters and up to 3 words. It returns the tidied name, with each word capitalised ("ana maría" → "Ana María", "jean-luc" → "Jean-Luc").

| Input | Result |
|---|---|
| `Ana 1990` | "A name has no numbers." |
| `Ana María López Pérez` | "Up to three words: first and last name." |
| `Who?` | "Only letters, spaces, hyphens and apostrophes." |
| `o'brien` | "O'Brien" |

## The dilemma bank

Six stages, in order: childhood, adolescence, youth, adulthood, maturity and old age. Each stage has four **dilemmas**. A dilemma is a concrete question with options that **exclude each other**:

> What do they study? → studies medicine · studies music · studies engineering · studies literature · learns carpentry · doesn't study and starts working

Writing rules:
- Each option is a third-person predicate that follows the name: "Ana María **joins a theatre group**".
- **No gender marks** (in Spanish, nothing like «decidido/decidida»), so they work with any name.
- Concrete options, typical of the stage and different from each other: so there are no ambiguous decisions.
- **Add any new dilemma in both languages, at the same position and with the same number of options.**

## Framing and card

- `trailGo(step, life)` frames the decision in the part of the screen the card does not cover: the interface measures the card and tells the engine with `setOcclusion(px)`. The branch taken stays near the centre of that area.
- While the tour lasts, the drift waits (`guided`). It is released by closing the card or resuming the drift.
- The left margin shows "Path of Ana María · Youth" while the visible decision belongs to the journey.

### On phones

Below 560 px wide, the card is a **sheet that slides up from the bottom**, edge to edge, with a handle, buttons of at least 40 px and the options in a scrolling row. Swiping sideways on the card changes decision. The island's pill shows only the logo and the drift dot, and the island's panes scroll if they do not fit on screen.

## Related
- [[Navigation features]]
- [[Renderer]]: the paths in rubrication red and iron-gall blue
- [[Life text bank]]: the sentences of the other branches
- [[Design decisions]] (D-20, D-21, D-22)
