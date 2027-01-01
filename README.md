<div align="center">

# The Garden of Forking Paths

*El jardín de senderos que se bifurcan*

**An endless fractal of decisions, after the short story by Jorge Luis Borges.**

Every decision opens into a fan of paths, and every path opens again, inwards and outwards, with no beginning and no end.

![The garden: a decision opening into many curved paths, each ending in a smaller decision](docs/images/garden.jpg)

**[Visit the garden →](https://neor1on.github.io/JSB/)**

English · Español &nbsp;|&nbsp; React · TypeScript · WebGL2 · Web Worker

</div>

---

## The goal

In Borges' story, the sinologist Stephen Albert explains that Ts'ui Pên's novel is a labyrinth *in time*: where an ordinary book picks one outcome and discards the rest, the novel chooses **all of them at once**, and each choice opens new futures that fork again.

This project tries to make that idea something you can see and walk through:

- **See the whole tree.** A life is lived as a single line, with the alternatives felt as losses. The garden shows the other view: every alternative drawn side by side, at every scale.
- **Feel that it never ends.** Zoom in and new decisions keep appearing; zoom out and earlier decisions keep appearing too. There is no first decision and no last one. The starting point is just called *present*.
- **Find yourself in it.** Type a name and the garden turns it into a life: six concrete decisions, one per life stage, always the same for that name. Then ask *what if?*, or cross your path with someone else's.
- **Stay light.** It all has to run smoothly on an ordinary laptop with no dedicated GPU.

## How it works

### An infinite garden from a seed

The garden is never stored. Each decision (a *fan*) is computed from a numeric **seed** when it comes into view and forgotten when it leaves; its children's seeds come from its own. Since everything is deterministic, returning to a place rebuilds it exactly. That is how a finite computer can show an infinite tree.

```mermaid
flowchart LR
  S["seed"] --> F["fan: 16–24 paths<br/>curves, widths, order"]
  F --> C1["child seed 1"] & C2["child seed 2"] & Cn["child seed n"]
  C1 --> F1["smaller fan"]
  C2 --> F2["smaller fan"]
  Cn --> Fn["smaller fan"]
```

The camera always lives in the coordinates of a nearby fan (the *root*). When you dive into a child, the child becomes the root; when you zoom out past the root, the root climbs to its parent, and if the parent does not exist yet, it is invented. There was always a decision before.

### A name becomes a life

Each decision of the garden poses a **fixed question** for its life stage (*What do they study?*, *Where do they live?*), and each option sits on a **fixed branch**. A name does not create a path; it only **answers**: the answer is a hash of the name and the question. So two names that answer alike literally walk the same branch, and part at the first decision where they answer differently.

```mermaid
flowchart TD
  N["“Ana María”"] --> K["key: ana maria"]
  D["decision (seed)"] --> Q["question of its stage"]
  D --> B["each option → its branch"]
  K --> A["answer = hash(key | question)"]
  Q --> A
  A --> R["branch taken"]
  B --> R
  R --> NEXT["next decision · next stage"]
```

<table>
<tr>
<td width="50%"><img src="docs/images/journey.jpg" alt="Journey card for Ana María at Childhood, step 1 of 6, with the chosen option in red on its branch"></td>
<td width="50%"><img src="docs/images/crossing.jpg" alt="Ana María in red and Juan in blue sharing their childhood and parting in adolescence"></td>
</tr>
<tr>
<td><b>Find your path.</b> The camera stops at the first decision; a card guides you through the six stages. The chosen branch is red; the other options sit on their own branches.</td>
<td><b>Cross two names.</b> The second life is drawn in iron-gall blue. The card tells you how many decisions they share and where they part.</td>
</tr>
</table>

**What if?** Tap any other option on the card and the garden follows the life in which that choice was made: it is drawn in blue from that step on, while the original stays marked in red. Tap the original option again and that other life disappears.

**Where paths meet again.** Every choice leads somewhere: the sea, music, letters, the family. After two lives part, they meet again when what each person chose takes both to the same place, and the card says why. It draws the two lives as a braid; tap a crossing and a branch from the background garden comes forward, takes the other life's ink and joins the other branch at that place. Some pairs meet several times, others never do.

### Fast enough for a laptop

| Technique | What it saves |
|---|---|
| **Web Worker + OffscreenCanvas** | All drawing runs off the main thread, so the menus and text stay fluid even if a frame is late. |
| **Bézier curves evaluated on the GPU** | The CPU only records four control points per curve; a vertex shader walks the curve and builds the ribbon. |
| **Geometry reuse** | The main garden is rebuilt at most every third frame; in between, the GPU just slides and scales it. |
| **Flattened backdrop** | Paper, watermark, rust spots and vignette are composed once into a single static image. |
| **Adaptive quality** | Frame times are measured and the detail level goes down quickly and up slowly. |
| **Breadth-first budget** | Big fans are drawn first; if time runs out, only the tiniest background detail is lost. |

Without WebGL2 or OffscreenCanvas, the same core runs on the main thread with Canvas 2D.

## Features

<table>
<tr>
<td width="50%"><img src="docs/images/menu.jpg" alt="The island menu open: six sections, random path, name search, speed and language"></td>
<td width="50%"><img src="docs/images/logic.jpg" alt="The Logic section with the live evaluation panel showing truth values"></td>
</tr>
<tr>
<td><b>A dynamic island</b> holds everything: six reading sections, a random path, the name search, drift speed, sound, language, day or night and the way back to the present.</td>
<td><b>Logic, live.</b> The garden written in predicate calculus, with a panel that evaluates formulas on the decision you are looking at.</td>
</tr>
<tr>
<td><img src="docs/images/echo.jpg" alt="The garden drifting, with the echo 'Every crossroads is also a return.'"></td>
<td><img src="docs/images/crossing-es.jpg" alt="The same crossing of Ana María and Juan with the interface in Spanish"></td>
</tr>
<tr>
<td><b>Endless drift.</b> The camera wanders on its own; every few decisions a short echo appears. The margins note the life stage and the decision's folio.</td>
<td><b>Bilingual.</b> Spanish and English, switchable from the island. The language never changes a life: answers are always computed on the Spanish text.</td>
</tr>
<tr>
<td colspan="2"><img src="docs/images/night.jpg" alt="Night mode: dark chestnut paper, ivory ink, and the two crossed lives in coral and pale blue"></td>
</tr>
<tr>
<td colspan="2"><b>Night mode.</b> The same manuscript by candlelight: dark chestnut paper, ivory ink, the watermark in old gold, brighter fireflies, and moonlight instead of dusk. Day spreads from the switch as a growing circle of light, and night comes as the light shrinking back into it, like a lamp going out; the garden keeps running inside. It follows the system's dark mode the first time and remembers your choice; switch it with the sun/moon switch in the menu or <code>N</code>.</td>
</tr>
<tr>
<td colspan="2"><b>The opening.</b> While everything loads, lights run along an infinity sign whose line fills with ink. Once ready, the line uncurls into the first path of the garden, and the garden grows from its first decision.</td>
</tr>
</table>

<p align="center">
<img src="docs/images/mobile-menu.jpg" width="260" alt="The menu on a phone">
&nbsp;&nbsp;
<img src="docs/images/mobile-journey.jpg" width="260" alt="The journey card as a bottom sheet on a phone">
</p>
<p align="center"><b>On phones</b>, the card becomes a bottom sheet you can swipe between decisions.</p>

Also:

- **Infinite zoom** both ways: mouse wheel, pinch or keyboard (`+` `-`, arrows, `Space` to pause, `0` to return, `[` `]` for speed, `N` for night mode). The menu's *Keyboard* section explains them all.
- **Sentences of a life**: up close, some branches show an ordinary choice of the stage they belong to (childhood behind, old age ahead, ancestors and descendants beyond).
- **A ghost garden** behind the main one: other people's lives, forking at the same time.
- **Soundscape** (optional): a Shepard–Risset tone that rises forever as you zoom in, with a distant pentatonic note at each decision.

## Running it

```bash
npm install
npm run dev      # development server
npm run build    # production build in dist/
```

Requires Node.js 20 or later. In the browser console, `await __garden.debug()` (development only) shows frame timings and drawing statistics.

### Publishing it

Every push to `main` builds the site and publishes it on GitHub Pages, through [`.github/workflows/pages.yml`](.github/workflows/pages.yml). To do the same in a fork, set **Settings → Pages → Source** to **GitHub Actions** once, before pushing. The build uses relative addresses, so it works under any repository name or on a domain of your own.

## Project layout

```
src/
  engine/          the garden: core, camera, renderer, WebGL, Worker, sound
  components/      island, journey card, logic panel, icons
  content.ts       reading sections and echoes (es / en)
  lifeDecisions.ts the dilemmas of a name's journey and the common garden
  lifeTexts.ts     the sentences of a life drawn on the branches (es / en)
  strings.ts       interface texts (es / en)
docs/              Obsidian vault: architecture and design notes, with diagrams
```

## Documentation

The [`docs/`](docs/00%20Index.md) folder is an Obsidian vault with notes and Mermaid diagrams on the architecture, the rendering, performance and every design decision. Start at [00 Index](docs/00%20Index.md).

The notes are plain Markdown, so they also read fine on GitHub or in any editor. Obsidian adds the links between notes, the graph view and the rendered diagrams.

### Opening the notes in Obsidian (optional)

1. Install [Obsidian](https://obsidian.md/) (free, for Windows, macOS and Linux).
2. Clone the repository, if you have not already:
   ```bash
   git clone https://github.com/Neor1on/JSB.git
   ```
3. In Obsidian, choose **Open folder as vault** and select the **`docs`** folder, not the repository root. That way Obsidian does not index `node_modules/` or the source code.
4. If Obsidian asks whether to trust the author of the vault, you can accept: the vault has no community plugins, only Obsidian's core plugins.
5. Open **00 Index** and follow the links. The graph view (`Ctrl/Cmd + G`) shows how the modules relate.

Good to know:

- **Nothing to install**: Mermaid diagrams, callouts and LaTeX formulas are built into Obsidian.
- **Theme**: the vault's settings point to the *Cupertino* theme, which is not in the repository because it belongs to another author. Without it, Obsidian uses its default theme. To get it, go to *Settings → Appearance → Themes → Manage* and install **Cupertino**.
- **Your own layout stays local**: `docs/.obsidian/workspace.json` (open tabs, panes) and `docs/.obsidian/themes/` are in `.gitignore`, so your local layout is never committed.
- **Screenshots** live in `docs/images/` and are shared by the notes and this README.
- **Links** use Obsidian's `[[Note name#Heading]]` syntax. If you rename a note, do it from Obsidian, so it updates every link that points to it.

## About the story

This is an independent project, not affiliated with the heirs of Jorge Luis Borges or his publishers. "The Garden of Forking Paths" (1941) is still under copyright, and this repository does **not** contain its text: the summaries and sentences in the app are original paraphrases and reflections. To read the story, look for an edition of *Ficciones*.

## Credits

- The logo traces the path edges of a garden maze engraved in 1709 by Antoine-Joseph Dezallier d'Argenville (public domain). The reference image is in [`img/`](img/).
- Typefaces Cormorant Garamond and EB Garamond (SIL Open Font License), bundled through [Fontsource](https://fontsource.org/) and served by the page itself.
- The *Find your path* idea is inspired by Jonathan Basile's digital *Library of Babel*.

## License

The code and the original texts are released under the [MIT license](LICENSE).
