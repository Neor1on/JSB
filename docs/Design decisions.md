---
tags: [garden, decisions, adr]
aliases: [ADR, Decision log]
---

# Design decisions

Each decision records **the options considered**, **which one was chosen** and **why**. The author made the decisions of the later rounds from options presented to them; the first ones came from the initial questions.

> [!info] Format
> **Context** → **Options** → **Chosen** → **Consequences**.

---

## D-01 Representing the fractal
- **Context**: draw "The Garden of Forking Paths" following a sketch (a stem that opens into a fan of almost parallel paths).
- **Options**: (a) only one path forks again, (b) all of them, with focus on one, (c) **all of them equally**.
- **Chosen**: (c). No branch is more real than another, as in Ts'ui Pên's novel.
- **Consequences**: the tree grows exponentially, hence the later performance work.

## D-02 S-curves and 22 to 36 paths per decision
- **Context**: the first straight lines looked poor, and with few branches the infinite was not felt.
- **Chosen**: paths born from the node with an S-curve, and between 22 and 36 per decision (later reduced, see D-15).
- **Consequences**: each child is at most 1/45 of its parent, so tiny fans are visually enlarged (×1.85 at most) to read as brushstrokes.

## D-03 Infinite in both directions
- **Context**: zooming out should never reach a beginning.
- **Chosen**: re-anchoring with deterministically invented pasts. See [[Infinite garden and re-anchoring]].

## D-04 Dynamic-island menu
- **Chosen**: an icons-only pill that transforms into a menu and a reader, with springs. See [[Dynamic island]].

## D-05 Only what is seen exists
- **Context**: "what is no longer seen should be dropped from memory and the new ones loaded".
- **Chosen**: LRU cache of fans (1200 max.), limited generation per frame and a breadth-first traversal with a budget. See [[Fan geometry#Memory]].

## D-06 Clip giant curves
- **Context**: freezes of up to 1.4 s when crossing a decision.
- **Chosen**: split curves longer than 2400 px with de Casteljau and stroke only what is visible. See [[Renderer#Clipping giant curves]].

## D-07 Music: Shepard tone with echoes
- **Options**: separate notes / **endless tone tied to the zoom**.
- **Chosen**: Shepard–Risset with reverb and echoes, plus a pause layer connected to the pitch reached. See [[Soundscape]].

## D-08 Find your path (inspired by the Library of Babel)
- **Options presented**: permanent addresses, **find your path**, **random path**, each decision as a page, bookmarks, a findings archive, postcards, **theory**.
- **Chosen**: the three in bold.
- **Consequences**: the text becomes a deterministic route from the present; the path is marked in red with labels. See [[Navigation features#Find your path]].

## D-09 Draw on a separate thread
- **Context**: the site was still heavy on a laptop without a dedicated GPU.
- **Options**: stamps for small fans · simple brush for small things · 30 fps if the machine struggles · draw on a separate thread (OffscreenCanvas).
- **Chosen**: **stamps**, **simple brush** and **separate thread**. Capping at 30 fps was not chosen.
- **Consequences**: the engine was separated from the DOM (`GardenCore`) and runs in a Worker, with a local fallback; canvases are created on every mount. See [[Worker and protocol]] and [[Renderer#Stamps]].

## D-10 Flatten the backdrop
- **Options**: **flatten into one image** · flatten and remove effects · keep the layers.
- **Chosen**: flatten. The watermark stops rotating and dusk becomes steps baked into the image. See [[Flattened backdrop]].

## D-11 Ghost garden as a snapshot
- **Options**: **sliding snapshot** · only at high quality · remove it.
- **Chosen**: snapshot. See [[Ghost garden]].

## D-12 Documentation in Obsidian
- **Options**: **`docs/` in the project** · a `notas/` folder.
- **Chosen**: `docs/` as a vault, with one note per module, Mermaid diagrams and this log.

## D-13 Fix the flicker
- **Context**: periodic flashes on the screen.
- **Causes**: (1) the backdrop changed image without decoding it first; (2) quality changed at the end of the frame and the canvas was left empty; (3) quality oscillated between two levels.
- **Fix** (it is a bug, so there were no options to choose from): decode before changing the backdrop, decide quality at the start of the frame and add hysteresis. See [[Adaptive quality]].

## D-14 WebGL drawing
- **Options**: **WebGL** · 30 fps on modest machines · **fewer paths per fan** · manual light mode.
- **Chosen**: WebGL and fewer paths.
- **Consequences**: an adapter (`InkBatch`) lets the renderer be reused. The ghost moves to the GPU and the text to a 2D layer. Without WebGL2, Canvas 2D is used. See [[WebGL drawing]].

## D-15 Fewer paths per fan
- **Chosen**: 16 to 24 paths per decision (formerly 22 to 36), and start at the lightest quality level.
- **Why fixed and not by quality**: the number of paths defines the shape of the garden (where each child is). If it changed with quality, the garden would deform when climbing or dropping a level.

## D-16 Logic section
- **Options**: **educational + interactive** · educational with examples · formal and rigorous.
- **Chosen**: educational + interactive. See [[Logic section]].

## D-17 Life texts by stage
- **Base options**: **themes + grammar** · curated base only · grammar only.
- **Order options**: **life stages** · by theme on each branch · random.
- **Chosen**: themes + grammar, by stage. It gives 172,693 possible sentences. See [[Life text bank]].

## D-18 Public repository with no third-party material
- **Problem**: to be published, the repository cannot contain protected text or third-party files without their licences.
- **Done**:
  - `Cuento.md` stays out of the repository (it never entered the history). Borges' work is protected until 2056.
  - The variants that repeated the example of Fang and the intruder were rewritten in original words.
  - The skills in `.claude/skills/` and Obsidian's Cupertino theme stay on disk but out of git.
  - `LICENSE` (MIT) and `README.md` were added, with the independence notice and the credits of the 1709 engraving.

## D-19 Use much less
- **Engine options**: **reuse geometry between frames** · 30 fps cap · pause when the camera is still · lower resolution.
- **Extra options**: **island without `motion`** · ghost only on powerful machines · no fireflies on slow machines · **local fonts and sound on demand**.
- **Chosen**: the ones in bold. See [[WebGL drawing#Reusing geometry between frames]], [[Dynamic island#Animation]] and [[Performance]].

## D-20 Search only names, with a guided journey
- **Journey**: **step by step with a button** · automatic visit · click the marked branch.
- **How decisions read**: **choice and alternatives** · a life story · both.
- **Steps**: **one per stage (6)** · between 5 and 9 · 12.
- **Where it shows**: **card below + labels in the drawing** · labels only · card only.
- **What a name is**: **up to 3 words** (letters, space, hyphen, apostrophe; 2–40 characters) · first name only · no word limit.
- **Why**: the search used to jump straight to the last decision and the sentences were ambiguous. Now each step is a concrete dilemma with mutually exclusive options. See [[Journey of a name]].

## D-21 Polish without losing efficiency
- **Efficiency**: pause at rest · 30 fps on slow machines · manual saving mode · **curves computed on the GPU**.
- **Names**: summary at the end · **"what if they had chosen something else?"** · share link · **crossing two names**.
- **Experience**: **phones** · more dilemmas per stage · printable plate · accessibility.
- **Publishing**: GitHub Pages · share image · offline · **nothing for now**.
- **Crossing**: **common garden** (the question belongs to the decision; same answer, same branch) · independent lives.
- **"What if?"**: **follow another life** from that decision · just peek.
- **Colour of the second path**: **iron-gall blue** · copper green · golden ochre.
- See [[Journey of a name]] and [[WebGL drawing#Curves on the GPU]].

## D-22 English repository, bilingual site
- **Context**: present the project in a README with screenshots and an explanation of its goal, and open it to readers who do not speak Spanish.
- **Interface options**: **bilingual with a selector** · English only · Spanish only.
- **Also in English**: **code comments**, **commit messages**, **note names** (the conversation with the author stays in Spanish).
- **Chosen**: the ones in bold. The README, the notes in `docs/`, the comments and the commits are in English. The site detects the browser's language, remembers the choice and offers Español / English in the island.
- **How the lives survive the language**: the dilemma and sentence banks are parallel in both languages (same lists, same order, same lengths), journey steps store indices, and the answers are always hashed on the Spanish question. Switching language translates a life without changing it. See [[Interface#Languages]] and [[Journey of a name#Two languages]].
- **Unchanged**: internal identifiers that are data keys (`infancia`, `muy-lenta`, the section ids) stay in Spanish so saved preferences and hashes keep working.

## D-23 Night mode
- **Palette**: **library by candlelight** (dark chestnut paper, ivory ink) · cyanotype (midnight blue, cream ink) · charcoal and silver.
- **Cyclic light at night**: **moonlight** · candlelight · no cycle.
- **Start and switch**: **follow the system + button** (and the `N` key, remembered) · always day + button.
- **Transition**: **soft fade** · instant.
- **Chosen**: the ones in bold. It is the same manuscript at night, not another site: the watermark turns old gold, the rust fades, the two lives get lifted inks that glow on the dark, and the fireflies shine more.
- **How**: every colour lives in one place per layer (CSS variables, `PAPERS` in the backdrop, `PALETTES` in the engine). Switching costs one redraw and one backdrop composition, and nothing per frame. See [[Interface#Day and night]].
- **Revised after trying it**: the text button changed width ("Day mode" / "Night mode") and pushed the controls onto a second line, so it became a fixed-width sun/moon switch in the menu header. The soft fade was too plain, and a sunset/dawn sky sweeping the screen was too slow and covered the garden with flat colour. Then a quick translucent flash with the change at its peak; finally, on the author's suggestion (the expanding toggle of imabi.org, Darkmode.js), a **circle of light from the switch**: to day the lit garden grows out of it, to night the daylight shrinks back into it like a lamp going out, each with a rim of light, in 0.65 s and with the garden live inside (View Transitions). Then, asked for more detail at the same cost: an ink-like rippling edge, sun rays or stars, sparks, and a live switch, all only transform and opacity. Finally, the View Transition's frozen picture of the old page clashed with the moving garden, so the old theme became a live colour "mirror" of the new one (invert + hue-rotate); that was far too heavy on an integrated GPU. Final: the garden is live in the new ink everywhere and only the old paper lingers beneath it, clipped by the circle (a plain image layer). Later, to make it lighter for modest PCs, the clipping (which repainted the screen every frame) gave way to a disc moved only by the GPU, with half as many sparks and stars; the edge lost its ripple, now covered by the rim of light, and the flash fallback was no longer needed. The other theme's paper is composed in advance so it starts at once.

---

## D-24 The page opens from an infinity

- **Decision**: a loading screen with an infinity sign that, once everything is loaded, uncurls into the garden's first path.
- **Why**: the author asked for it; it hides the slow first compositions and tells the idea of the page (endless time becoming the first line of time) instead of showing a spinner.
- **How**: inline in `index.html`, lights moved by the GPU, real progress as ink on the line. See [[Interface#The opening]].

## D-25 Published on GitHub Pages

- **Decision**: a GitHub Actions workflow builds the site and publishes it on every push to `main`, with relative addresses (`base: './'`).
- **Why**: the site is entirely static, so it needs no server, and Pages is free for a public repository.
- **Discarded**: a fixed base (`/JSB/`), which would break if the repository were renamed or given its own domain; and a `gh-pages` branch, which would keep build output in the history.
- **How**: see [[Architecture#Publishing]].

## D-26 Showing where two lives meet

- **Context**: two lives parted and nothing showed how they were still connected through the labyrinth.
- **Options**: (a) a branch of the background garden comes forward and joins the other person's (the author's idea), (b) bridges between the two paths, (c) a braid of both lives on the card.
- **Chosen**: (a) and (c) together. The braid shows the whole plan; tapping a crossing travels there and the branch arrives.
- **Consequences**: one more GPU layer of about twenty curves, worked on only while it arrives or the camera moves. See [[Journey of a name#Where two lives meet again]].

## D-27 Mixing the hash of the answers

- **Context**: when counting meetings, 11 of 66 pairs of names had identical lives. 400 names gave only 4 different answer sheets to the four-option questions.
- **Decision**: mix the hash before taking the remainder. The same 400 names now give 400 answer sheets.
- **Consequences**: the lives of most names changed. The salt was chosen to keep Ana María's whole life and her crossing with Juan (childhood shared, parting in adolescence), used as examples in these notes and the README.

## D-28 The journey card as a side column

- **Context**: on a wide, low screen the card at the bottom covered the decision, and the other life showed only at the meetings, so most steps seemed to lack it.
- **Decision**: on wide screens the card is a narrow column at the left and the camera fits the whole decision beside it. The other life is drawn at every decision after they part.
- **Discarded**: a low bar across the bottom, which still takes height, and smaller type, which costs legibility.
- **How**: see [[Journey of a name#Framing and card]] and [[Journey of a name#The other life beside]].

## D-29 Reading the connections

- **Context**: the author found the connections hard to understand. The other life's fan was its decision of the same stage, so the line into the node suggested a cause that did not exist, and the card explained it in a long sentence.
- **Decision**: draw where the other life comes from, where it arrives and what it chooses, from left to right; and name the state of the two lives on the card with a drawing and two or three words.
- **How**: see [[Journey of a name#The other life beside]].

## D-30 Connections only between different people

- **Context**: the lives of a *what if* also showed meetings with the original life.
- **Decision**: the author asked for connections only between different people. A person's other life parts from the first and that is all; crossing a name with itself is refused.
- **How**: see [[Journey of a name#Where two lives meet again]].

## D-31 The whole page changes with the circle

- **Context**: when switching day and night, panels, letters and the garden's ink changed at the start, before the circle got to them.
- **Decision**: the author asked for them to change in parallel with the circle. Inside it everything is day, outside everything is night.
- **How**: the garden is recoloured by a shader on one side of the edge, the journey card is cut by a sliding arc, and the small texts change one by one as the edge reaches them. Chosen for cost after measuring heavier versions ([[Performance]], round 12). See [[Interface#Day and night]].

## D-32 On phones, nothing to slide and the name over the keyboard

- **Context**: on phones the other options were a row to scroll sideways, and the field for the name could be left far from the keyboard.
- **Decision**: the author asked to see every option without sliding, and to write the name right above the keyboard.
- **How**: the options take as many rows as they need, and one bar serves both name fields. See [[Interface#Writing a name on touch screens]].

## D-33 Lives meet at a place their choices lead to

- **Context**: two lives met where both would have given the same answer to a question. It was a coincidence: nothing they had lived took them there.
- **Options**: (a) each choice leads to a place, and lives meet when both choices lead to the same one, (b) each choice decides the next question, so different paths can lead to the same question, (c) the two people meet in a written scene.
- **Chosen**: (a), by the author. It explains every meeting and leaves everyone's life as it was; (b) would have changed all of them.
- **Consequences**: fewer pairs meet (67 of 120 instead of 108). The branches join at the end, where the place is, and the card says what took each person there. See [[Journey of a name#Where two lives meet again]].

## Open options for future improvements

> [!question] To decide
> These alternatives were evaluated but not applied. They remain candidates.

| Option | Expected gain | Cost / risk |
|---|---|---|
| **30 fps if the machine struggles** | Half the work per second at level 0 | The drift looks slightly less smooth |
| **Manual light mode** | The visitor sets the minimum quality | One more option in the island |
| **Permanent addresses in the URL** | Share an exact path with a link | The route from the present must be serialised |
| **Pause at rest** | Stop drawing when the camera is still, the tab is unfocused or a text is open | Nothing important |
| **Summary at the end** | The whole life in six sentences on reaching old age | None: text only |
| **Share link** | The name and the step in the page address | It must be read on load |
| **More dilemmas per stage** | From 4 to 8 questions: more different lives | Text only (in both languages) |
