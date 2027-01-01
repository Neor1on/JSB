---
tags: [garden, features, texts, interface]
aliases: [Find your path, Guided journey, lifeDecisions, Common garden, Crossing names]
---

# Journey of a name

Files: `src/lifeDecisions.ts` (dilemma bank, common garden and validation), `src/places.ts` (where each choice leads), `src/components/JourneyCard.tsx` (the card), and in [[Engine core|GardenCore]]: `searchPath`, `crossWith`, `whatIf`, `trailGo`, `clearSecond`, `clearTrail` and `setOcclusion`.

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
  K --> P["pickFor(key, stage, dilemma)<br/>mix(FNV-1a(name | Spanish question)) mod options"]
  D --> P
  P --> R["branch taken = B[option]"]
  B --> R
  R --> H["child fan: the next stage"]
```

Consequences:
- **Two names that answer the same literally walk the same branch**, and part at the first decision where they answer differently. Example: Ana María and Juan share childhood and part in adolescence (she joins a theatre group; he joins a basketball team).
- Faced with the **same question**, the same name always answers the same, even if it finds it on another branch (in an alternative life, for example).
- `pickFor` passes the hash through an integer mixer (`ANSWER_SALT`) before taking the remainder. The last bits of FNV-1a are weak: without it, every name fell into one of four groups that answered all the four-option questions alike. **Changing the salt changes everyone's life.**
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
- **Going back to the original**: if the option tapped is what the person would have chosen anyway, nothing is forced at that step. With no forced answers left it is not another life: the blue one is removed and the camera stays on that decision of the original. If a *what if* of the first person had taken the place of someone they were crossed with, that person comes back (`displaced`).
- With two different people, the step dots become [[#The braid]]. With two lives of one person the dots stay, and the step where they part carries a blue ring.
- Crossing a name with itself (accents and capitals aside) is refused: `sameName`.
- Errors come back as codes (`LifeError`: `'digits'`, `'short'`, `'noName'`, `'noTrail'`…) and the interface translates them.

## Where two lives meet again

After two lives part they stand at different decisions, so they can no longer share a branch. They meet again only when **what each person chose takes both to the same place**: Ana María joins a theatre group in adolescence, Juan learns to paint in maturity, and both arrive at art.

`src/places.ts` says where each option leads. A place is a spot (the sea, the square, the garden) or a world (music, science, letters). There are 18. An option can lead to two places, or to none in particular («saves all of it»), and then it brings nobody together.

```mermaid
flowchart TD
  S["each step after they part<br/>(two different people)"] --> A{"Do both choices of this step<br/>lead to one place?"}
  A -- yes --> M["they meet there"]
  A -- no --> B{"Does one choice of this step lead where<br/>an earlier one of the other led?"}
  B -- yes --> M2["they meet there: one of them<br/>knew the place before"]
  B -- no --> N["separate paths"]
```

- `meetingsOf` in `lifeDecisions.ts` returns each `Meeting`: the step, the place and `at`, the step of each life whose choice leads there.
- One may arrive long before the other, but never before the decision where they part: until then they walk together. The latest earlier choice wins.
- Each choice brings the two together **once** at most, so an old trip to the sea does not explain every later meeting.
- **Only between different people.** The two lives of a *what if* belong to one person: they part and are not connected again, so they have no approaching fan, no banner of states and no braid.
- The result is fixed for each pair. Out of 120 pairs of common names, 67 meet at least once and 53 never do. The first version, which only asked whether both would answer a question alike, joined more pairs, but for no reason in their lives.

> [!important] When adding a dilemma
> Add its row to `LEADS` in `places.ts` too, in the same position and with one entry per option. Give a place only when the option clearly takes the person there.

### The other life beside

`src/engine/meeting.ts`. At **every** decision after the two part, the other life is drawn beside, and reads from left to right like the garden:

```mermaid
flowchart LR
  M{"Do they meet here?"}
  M -- yes --> D["the decision that led it to the place<br/>(with its name)"] -- "what it chose there" --> H["the end of the branch on screen:<br/>a double ring with the name of the place"]
  M -- no --> P["its previous decision<br/>(with its name)"] -- "what it chose there" --> O["a small decision of its own<br/>with what it chooses"]
```

- The fan comes forward from the background garden and turns from sepia to that life's ink.
- Where they meet, its branch runs beside the one on screen and joins its **end**, not its node: what they share is where the choices lead, not the question. The fan waits above or below, on the side of the branch it will join.
- Apart, it starts from the **previous** decision on purpose. An earlier version drew the other life's decision of the same stage, and its line into the node read as if one person's choice led to the other's question.
- Up to the step where they part both are already on the same decision, so there is nothing to bring.
- If one of them had been at the place before, the meeting is seen from the life that gets there now. From the other one they are apart, and the card offers to go and see it.

Details:
- It takes 3 s (`MEETING_S`), half where they stay apart (`APART_T`), and starts when the camera arrives. With reduced motion it appears already complete.
- It is placed relative to the decision's fan, so it stays attached when panning and zooming, and fades out when too far or too close.
- The framing leaves room on the left. See [[#Framing and card]].
- It shows even when the ghost garden is off, at the lowest quality.
- On tall screens the camera moves right if needed, so the place stays in view.
- About forty curves in their own GPU layer, `meeting`, beneath the garden. They are only recorded again while arriving or when the camera moves. In Canvas 2D they are drawn with the garden.

### What the card says

A banner names how the two lives are at each step, with a small drawing made of the braid's threads:

| State | Banner | Sentence |
|---|---|---|
| `shared` | Together | the other chooses the same |
| `split` | Here they part | what the other chooses instead, and where they meet again |
| `apart` | Separate ways | what the other is deciding |
| `meeting` | Here they meet: *the place* | what each one chose that takes them there, and at which stage if it was earlier |

### The braid

`src/components/LifeBraid.tsx`. A small plan on the card: two threads through the six stages that run together, open where the lives part (small ring) and touch at each meeting (large ring). Tapping a stage goes there; at a meeting, it goes to a life that gets there at that stage. Between two meetings in a row the threads open, because they are different places. The arrows do the same.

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

- `trailGo(step, life)` frames the decision in the part of the screen the card does not cover: the interface measures the card and tells the engine with `setOcclusion(bottom, left)`.
- **Wide screens** (at least 720 px and 6:5): the card is a narrow column at the left, 256 to 290 px, because height is what these screens lack. The **whole decision** fits in the rest, with the other life if there is one. The node stays near the middle of the screen: farther right, the centre would belong to the previous decision and the level would be wrong. The same media query is in `styles.css` and `App.tsx` (`CARD_AT_SIDE`).
- **Tall screens**: the card goes at the bottom and the branch taken stays near the centre of the area above.
- A phone lying down uses the column at full height, with the arrows always in view.
- Adding or removing the second life is done beside the names, without a row of its own.
- The echoes are hidden while the card is open.
- While the tour lasts, the drift waits (`guided`). It is released by closing the card or resuming the drift.
- The left margin shows "Path of Ana María · Youth" while the visible decision belongs to the journey.

### On phones

Below 560 px wide, the card is a **sheet that slides up from the bottom**, edge to edge, with a handle, buttons of at least 40 px and every option in view, in as many rows as they need (they used to scroll sideways, which hid most of them). The name to cross with is written in a bar over the keyboard (see [[Interface#Writing a name on touch screens]]). Swiping sideways on the card changes decision. The island's pill shows only the logo and the drift dot, and the island's panes scroll if they do not fit on screen.

## Related
- [[Navigation features]]
- [[Renderer]]: the paths in rubrication red and iron-gall blue
- [[Life text bank]]: the sentences of the other branches
- [[Design decisions]] (D-20, D-21, D-22, D-26, D-27, D-33)
