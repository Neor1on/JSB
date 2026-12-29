---
tags: [garden, content, texts]
aliases: [lifeTexts, life stages]
---

# Life text bank

File: `src/lifeTexts.ts`. These are the sentences that appear next to some decisions when zooming in.

## Walking the garden is walking a life

The sentence depends on **how far from the present** the decision is:

```mermaid
flowchart LR
  A["≤ −10<br/>Before birth"] --> I["−9…−7<br/>Childhood"] --> AD["−6…−4<br/>Adolescence"] --> J["−3…−1<br/>Youth"]
  J --> P(("0…2<br/>Adulthood<br/>(present)"))
  P --> M["3…6<br/>Maturity"] --> V["7…10<br/>Old age"] --> D["≥ 11<br/>Afterwards"]
```

- **Before birth**: decisions of those who came before ("Your great-grandmother decides to emigrate in another country"). Since the garden's past never ends, there are always more ancestors further back.
- **Afterwards**: decisions of those who come after ("A grandson writes about you one ordinary morning"). Since the future does not end either, there is always someone else.

The left margin note shows the current stage ("Decision VII · Old age").

## Two sources

1. **Hand-written sentences**: some 10 to 13 per stage, on many themes (work, love, family, health, study, travel, money, friendship, loss, trades).
2. **Grammar**: an action typical of the stage plus between 0 and 3 optional pieces, usually 1 or 2, so the sentences do not grow long:

```
[opener] action [company] [circumstance] [coda].
"Out of love," "move to the seaside" "with their children" "in their fifties" ", for the last time".
```

- **Opener**: "Almost without thinking,", "Out of fear,", "Against all advice,"…
- **Company**, specific to each stage: in childhood, "with grandma" (never "with their partner"); in old age, "with their grandchildren".
- **Circumstance**, specific to each stage: "at break time", "at fifteen", "with little money", "on an ordinary Tuesday", "once the children have left", "one rainy afternoon".
- **Coda**: ", for the first time", ", for the last time", ", halfway"…

With a 5 % probability, an outcome of the story appears ("Albert is his friend.").

> [!info] Size
> `lifeFragmentCount()` gives **172,693** different possible sentences (per language).

## Two languages, one sentence

The Spanish and English banks are **parallel**: the same lists, in the same order and with the same lengths. `lifeFragment` draws indices from the seed, so the same decision picks the same sentence in both languages; only the words change. `parallelMismatches()` lists any list whose lengths differ (it should return an empty array).

## Determinism

`lifeFragment(seed, level, lang)` uses `rng(hash32(seed, 0x11fe))`: each decision **always** says the same thing. The [[Renderer]] knows each fan's level because it inherits it during the traversal: the base fan has `root level − 2` and each child adds 1. The engine passes the current language through `setLang` (see [[Interface#Languages]]).

## How to extend it

Each stage is an object with four lists in `BANKS_ES` and `BANKS_EN`: `curated`, `actions`, `when` and, optionally, `company`. Adding items to any of them multiplies the combinations. **Add them in both languages, at the same position.** Actions are in the infinitive, except in "Before birth" and "Afterwards", which carry a subject.

## Related
- [[Renderer#Labels]]
- [[Design decisions#D-17 Life texts by stage]]
