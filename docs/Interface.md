---
tags: [garden, interface, react]
aliases: [App]
---

# Interface (`App.tsx`)

`App` holds the interface state and connects everything: the engine (through `EngineHandle`), the [[Dynamic island]], the journey card, the [[Flattened backdrop]] and the [[Soundscape]].

## State

| State | Where it comes from | What for |
|---|---|---|
| `status` | the engine's `status` event | Bottom counter, margin notes ("Decision XLII · Old age", "Folio 7f3a·2c91"), magnification ×10ⁿ, dusk, the [[Logic section]] panel (uses `branches` and `trail`) |
| `running` | `running` event | Pause / Resume button and the island's amber dot |
| `speed` | the visitor; remembered in `localStorage` | Drift speed |
| `lang` | the visitor or the browser; remembered in `localStorage` | Site language. See [[#Languages]] |
| `sound` | the visitor | Sound on or off |
| `echo` | crossing every 3 decisions | Short sentence that appears and fades (stored as an index, so it follows the language) |
| `journey` | a search, a crossing or a "what if?" | Journey card (`JourneyCard`): the two lives, the active one, the step and where they part. See [[Journey of a name]] |
| `fading` | going back to the present or searching from very far | Stage fade |

## Flow of an event

```mermaid
sequenceDiagram
  participant M as Engine (Worker)
  participant A as App
  participant S as Soundscape
  participant B as Backdrop
  M-->>A: status {level: 3, magnitude: 5.2, seed}
  A->>S: update(log-zoom) · note(+1)
  A->>A: level a multiple of 3? → echo
  A->>A: setStatus → re-render
  A->>B: update(W, H, dusk step)
  M-->>A: motion {moving: false}
  A->>S: setMoving(false) → pause layer
```

## Commands to the engine

They all go through `engineRef.current` (an `EngineHandle`):
- **Immediate**: `setAuto`, `setSpeed`, `zoomBy`, `panBy`, `randomPath`, `clearTrail`, `clearSecond`, `setOcclusion`, `setLang`, `reset`.
- **With a reply (promise)**: `searchPath(name)`, `crossWith(name)` and `whatIf(from, step, option)` return the life (or the reason for rejecting it); `trailGo(step, life)` says whether it could travel; `returnToPresent()` says whether it could travel (if not, the interface fades).

## Languages

The site is **bilingual** (Spanish and English). The choice is in the island menu.

```mermaid
flowchart LR
  L["initialLang()<br/>localStorage, else navigator.language"] --> S[lang state]
  S --> CTX["LangContext<br/>(useLang in components)"]
  S --> T["STRINGS[lang]<br/>interface texts"]
  S --> C["SECTIONS[lang], ECHOES[lang]"]
  S --> E["engine.setLang(lang)<br/>drawn sentences and labels"]
  S --> D["document.lang, title, description"]
```

- `src/i18n.ts`: the `Lang` type, detection (`initialLang`) and saving (`saveLang`), and the React context.
- `src/strings.ts`: every interface text in both languages, including functions for sentences with names and numbers. Errors travel from the engine as **codes** (`'digits'`, `'noName'`…) and are translated here.
- `src/content.ts`: the reading sections and echoes, as `Record<Lang, …>`.
- The engine draws text too (sentences on the branches, path labels): `setLang` switches its language without rebuilding anything else.

> [!important] The language never changes a life
> Journey steps are stored as indices (stage, dilemma, option), not text, and the answers are always hashed on the **Spanish** question. Switching language only changes the words. See [[Journey of a name#Two languages]].

## Keyboard shortcuts

| Key | Action |
|---|---|
| Space | Pause / resume |
| `+` / `-` | Zoom in / out (with [[Navigation features#Steered zoom|steered zoom]]) |
| Arrows | Move (with a journey open: previous / next decision) |
| `0` / Home | Back to the present |
| `[` / `]` | Slower / faster |
| Esc | Close the journey |

They do not fire while typing or with the focus inside the island.

## Texts

`content.ts` holds the sections (The idea, The story, Why a fractal, Theory, Logic, About Borges) and the echoes. Decision sentences are in `lifeTexts.ts` ([[Life text bank]]); the dilemmas of a journey, in `lifeDecisions.ts`.

> [!warning] Copyright
> No text reproduces the story: they are original paraphrases and reflections. Borges' text is still protected and his heirs often enforce it. `Cuento.md`, at the root, is not part of the built site and is listed in `.gitignore`: it must not be pushed to the public repository.

## Related
- [[Dynamic island]]
- [[Worker and protocol]]
