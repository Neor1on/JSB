import type { OpeningLine } from '../loader'
import { cacheSize, childSeedOf, getFan } from './fan'
import { Garden, copyFrame, type FanRef, type Frame, type ViewInfo } from './Garden'
import { PLACE_LABEL } from '../places'
import { APART_T, MEETING_CENTRE, MEETING_S, MEETING_ZOOM, drawMeeting } from './meeting'
import { Motes } from './motes'
import { PALETTES, counterpart, inksOf, type Palette, type Theme } from './palette'
import {
  GardenRenderer,
  makeCanvas,
  type Ctx2D,
  type DetailBudget,
  type Trail,
  type TrailOptions,
} from './renderer'
import type { Lang } from '../i18n'
import {
  JOURNEY_STAGES,
  checkName,
  dilemmaFor,
  dilemmaOf,
  meetingsOf,
  nameKey,
  optionBranches,
  optionCount,
  pickFor,
  type JourneyStep,
  type Meeting,
} from '../lifeDecisions'
import { lifeFragment } from '../lifeTexts'
import type { LifeError } from '../strings'
import { GLStage, InkBatch, drawTexts, webglWorks, type Sweep, type TextOp } from './glInk'

/**
 * The core of the garden: camera, drift, re-anchoring, adaptive quality and
 * drawing. It does not touch the DOM, so it can run inside a Web Worker (with
 * OffscreenCanvas) or, if the browser does not allow that, on the main thread.
 * It talks to the outside only through `emit` (events) and return values.
 */

export interface EngineStatus {
  /** Decisions travelled from the present (negative: towards the past). */
  level: number
  /** log10 of the total magnification relative to the present. */
  magnitude: number
  /** Seed of the current decision: its "folio" in the garden. */
  seed: number
  /** How many paths the current decision opens into. */
  branches: number
  /** Whether the current decision belongs to the marked path (step, total, destination). */
  trail: { step: number; total: number; dest: boolean } | null
}

/** Which of the two paths: 0 the first (red), 1 the second (blue). */
export type LifeSlot = 0 | 1

/** A life marked in the garden: a name and, if alternative, what it answered differently. */
interface Life {
  name: string
  key: string
  /** Step (1…6) → forced option. Empty: the life the name chooses on its own. */
  overrides: Map<number, number>
}

/** The result of marking a life, for the card. */
export interface LifeInfo {
  slot: LifeSlot
  name: string
  /** Whether it is an alternative life of the same name (from which step), or null. */
  altFrom: number | null
  journey: JourneyStep[]
  /** Indices (from 1) of the branch taken at each decision, starting from the present. */
  address: number[]
}

/** Result of searching a name's path (or crossing it, or branching an alternative). */
export type SearchResult =
  | {
      ok: true
      /** The marked lives (red and blue) and the one to follow. */
      lives: [LifeInfo | null, LifeInfo | null]
      active: LifeSlot
      /** First step where the two lives take different branches (null: there are not two, or they agree everywhere). */
      split: number | null
      /** The decisions where they meet again after parting. */
      meetings: Meeting[]
      /** The present is too far away: go back first (with a fade) and then call `trailGo`. */
      far: boolean
      /** The step worth going to. */
      goTo: number
    }
  | { ok: false; reason: LifeError }

/** A day / night change in step with the circle the page draws (runReveal in ThemeFx.tsx). */
export interface ThemeSweep {
  theme: Theme
  /** Centre of the circle and radius that covers the screen, in px. */
  x: number
  y: number
  R: number
  /** Start, in ms since the epoch (page and Worker have different clocks), and duration. */
  start: number
  ms: number
}

/** Events the core emits towards the interface. */
export type CoreEvent =
  | { type: 'status'; status: EngineStatus }
  | { type: 'auto'; enabled: boolean }
  /** The drift is really moving (enabled and nobody holding it). */
  | { type: 'running'; running: boolean }
  /** The camera is moving (zoom or shift), for whatever reason. */
  | { type: 'motion'; moving: boolean }
  | { type: 'interact' }
  /** Which layers have content (the interface hides empty ones so they are not composited). */
  | { type: 'layers'; ghost: boolean; motes: boolean }

export type AnyCanvas = HTMLCanvasElement | OffscreenCanvas

export interface CoreCanvases {
  ghost: AnyCanvas
  main: AnyCanvas
  motes: AnyCanvas
}

/** Rough width of a label's letter (px), to find its middle without measuring it. */
const LABEL_CHAR_PX = 6
const MAIN_SEED = 0x1941
const GHOST_SEED = 0x2b0d
/** Parallax of the background garden relative to the main one. */
const GHOST_PARALLAX = 0.5
/** The background garden is drawn at low resolution: upscaling softens it for free. */
const GHOST_DPR = 0.5
/** The background snapshot covers the screen plus this margin per side (fraction). */
const GHOST_MARGIN = 0.25
const GHOST_BUDGET: DetailBudget = { paths: 380, minFan: 4, newFans: 12 }
/** Base drift speed, in log-zoom units per second (~12 s per decision). */
const LOG_SPEED = 0.3
/**
 * How much manual zoom is steered towards where the fractal continues (0: not
 * at all, 1: straight to the node). "Gently", as requested: the cursor stays in charge.
 */
const ZOOM_STEER = 0.32
const IDLE_RESUME_MS = 3500
const START_DELAY_MS = 2400
/** Rest between the page's opening and the first drift. */
const BEGIN_DELAY_MS = 900
/** Beyond this distance, returning to the present is a fade and not a trip. */
const MAX_TRAVEL_LEVELS = 14
/** After arriving at a chosen path (random or searched), the drift waits a little. */
const ARRIVAL_PAUSE_MS = 4500
/** With no camera motion for this long, it counts as still. */
const STILL_AFTER_MS = 700
/**
 * With WebGL, the main garden's geometry is rebuilt at most once every so many
 * frames; in between, the GPU only slides and scales it.
 */
const REUSE_FRAMES = 3
/** If the camera moved more than this since the last build, rebuild now. */
const REUSE_MAX_ZOOM = 0.04
const REUSE_MAX_SHIFT = 0.03

/**
 * Quality levels, from lightest to most detailed. The adaptive control
 * measures the real time between frames and moves among them.
 */
interface Quality extends DetailBudget {
  dpr: number
  motes: number
  /** How often (s) the background garden snapshot is redone (0: off). */
  ghostInterval: number
}

const QUALITY: Quality[] = [
  { dpr: 0.75, paths: 500, minFan: 5, newFans: 24, motes: 0, ghostInterval: 0 },
  { dpr: 1, paths: 900, minFan: 4, newFans: 30, motes: 16, ghostInterval: 0.8 },
  { dpr: 1.25, paths: 1500, minFan: 3, newFans: 36, motes: 28, ghostInterval: 0.6 },
  { dpr: 1.5, paths: 2200, minFan: 2.5, newFans: 40, motes: 40, ghostInterval: 0.5 },
  { dpr: 2, paths: 3000, minFan: 2, newFans: 40, motes: 48, ghostInterval: 0.4 },
]

/**
 * Resolution on phones and tablets, by quality level. Their screens have 2 or 3
 * device pixels per CSS px, so the levels above (meant for laptops) would be
 * stretched up to three times and look blurry. The screen is also small: even at
 * these values it has about as many pixels as a laptop's. Only with WebGL, where
 * resolution costs little (thin lines on an empty canvas).
 */
const HANDHELD_DPR = [2, 2.5, 3, 3, 3]
/** Pixel ceiling of the above: keeps large tablets in check. */
const HANDHELD_MAX_PIXELS = 3.2e6

/**
 * Pure zoom between two framings: there is a world point that stays fixed on
 * screen and the scale advances in logarithmic space, so the perceived speed is
 * constant.
 */
function zoomInterp(A: Frame, B: Frame, t: number): Frame {
  const s = Math.exp(Math.log(A.s) + (Math.log(B.s) - Math.log(A.s)) * t)
  const ds = B.s - A.s
  if (Math.abs(ds) < A.s * 1e-9) {
    return { cx: A.cx + (B.cx - A.cx) * t, cy: A.cy + (B.cy - A.cy) * t, s }
  }
  const px = (B.s * B.cx - A.s * A.cx) / ds
  const py = (B.s * B.cy - A.s * A.cy) / ds
  return { cx: px + ((A.cx - px) * A.s) / s, cy: py + ((A.cy - py) * A.s) / s, s }
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/** requestAnimationFrame when available (also in Chrome and Firefox Workers); otherwise a timer. */
const schedule: (cb: (t: number) => void) => number =
  typeof requestAnimationFrame === 'function'
    ? (cb) => requestAnimationFrame(cb)
    : (cb) => setTimeout(() => cb(performance.now()), 16) as unknown as number
const unschedule: (id: number) => void =
  typeof cancelAnimationFrame === 'function' ? (id) => cancelAnimationFrame(id) : (id) => clearTimeout(id)

function ctx2d(c: AnyCanvas): Ctx2D {
  const ctx = c.getContext('2d') as Ctx2D | null
  if (!ctx) throw new Error('Canvas 2D no disponible')
  return ctx
}

export class GardenCore {
  private view: ViewInfo = { W: 1, H: 1, s0: 100, insetY: 0 }
  private dpr = 1
  private deviceDpr = 1
  /** Phone or tablet (the main pointer is a finger). */
  private handheld = false

  private main: Garden
  private ghost: Garden
  private renderer: GardenRenderer
  private ghostRenderer: GardenRenderer
  private motes: Motes
  private ctx: { ghost: Ctx2D | null; main: Ctx2D | null; motes: Ctx2D }
  /**
   * WebGL mode: both gardens are drawn on the main canvas by the GPU (batches of
   * capsules and curves) and the text and fireflies go on the 2D layer on top.
   * If null, Canvas 2D is used (fallback).
   */
  private gl: { stage: GLStage; main: InkBatch; ghost: InkBatch; meeting: InkBatch } | null = null
  /** Transform taking the ghost batch to the screen (scale, tx, ty). */
  private ghostXform: [number, number, number] = [1, 0, 0]
  /** Transform taking the built geometry to the current camera. */
  private mainXform: [number, number, number] = [1, 0, 0]
  private framesSinceBuild = 0
  /** The two marked lives (red and blue) and their computed routes. */
  private lives: [Life | null, Life | null] = [null, null]
  /** The other person a "what if?" of the first one took the place of. */
  private displaced: Life | null = null
  /** Language of the texts drawn in the garden. */
  private lang: Lang
  /** Day or night: the inks of both gardens, the lives and the fireflies. */
  private palette: Palette
  private lifePaths: [number[] | null, number[] | null] = [null, null]
  private journeys: [JourneyStep[] | null, JourneyStep[] | null] = [null, null]
  /** Where the two lives part and the decisions where they meet again. */
  private split: number | null = null
  private meetings: Meeting[] = []
  /**
   * The other life beside the decision on screen: whether they meet there,
   * the decision (re-expressed on every root
   * change), and its progress (0…1). It starts once the trip arrives.
   */
  private meeting: { step: number; slot: LifeSlot; meets: Meeting | null; ref: FanRef; t: number } | null = null
  private meetingDirty = false
  private lastMeetingCam: Frame | null = null
  /** Reduced motion: the meeting appears already complete. */
  private still = false
  /** The life the card follows (and the `trail` status). */
  private activeLife: LifeSlot = 0
  /** Height (px) covered by the card at the bottom: a step's framing avoids it. */
  private occludeBottom = 0
  /** The same at the left, when the card is a column on that side. */
  private occludeLeft = 0
  /** Guided tour along a path: the drift waits for the next step. */
  private guided = false
  private pendingFans = false
  /** Diagnostic counters: frames and builds since the last query. */
  private statFrames = 0
  private statBuilds = 0
  private glDirty = true
  /** Texts of the main garden's last drawing (WebGL mode). */
  private texts: TextOp[] = []
  private overlayDirty = true
  /** The day / night change in progress. */
  private sweep: ThemeSweep | null = null
  /** Whether the ghost has a snapshot drawn. */
  private ghostReady = false

  /** Background garden snapshot: redone every few tenths of a second and only slid in between. */
  private ghostSnap: AnyCanvas
  private ghostSnapCam: Frame | null = null
  private ghostSnapAge = 0
  private ghostComposed: Frame | null = null
  private layers = { ghost: true, motes: true }

  private goal: Frame = { cx: 0, cy: 0, s: 1 }
  private prevCam: Frame = { cx: 0, cy: 0, s: 1 }
  /** The present's framing, re-expressed on every root change. */
  private presentFrame: Frame = { cx: 0, cy: 0, s: 1 }
  private lastDrawn: Frame | null = null
  private dirty = true

  private autoEnabled: boolean
  private autoActive = false
  /** Drift speed multiplier (chosen by the visitor). */
  private speed = 1
  private segA: Frame = { cx: 0, cy: 0, s: 1 }
  private segB: Frame = { cx: 0, cy: 0, s: 1 }
  private segT = 0
  private segDur = 1
  private target: FanRef | null = null

  /** Trip in progress: towards the present or towards a chosen path. */
  private travel: { A: Frame; B: Frame; t: number; dur: number; toPresent: boolean } | null = null
  /** The present's fan, re-expressed on every root change (to search paths). */
  private presentRef: FanRef = { seed: MAIN_SEED, x: 0, y: 0, scale: 1 }

  private running = false
  private moving = false
  private lastMotion = 0

  private qLevel: number
  private frameEma = 16.7
  private workEma = 4
  private slowFor = 0
  private fastFor = 0
  private qCooldown = 0
  /** Time (ms) of the last quality drop: prevents climbing back right away. */
  private lastDowngrade = -Infinity
  private lastWorkMs = 4
  /** Promises waiting for frames to be drawn (counted at the start of each frame). */
  private frameWaiters: { frames: number; settled?: boolean; resolve: () => void }[] = []

  private manualUntil = 0
  private startAt = 0
  private raf = 0
  private lastTime = 0
  private lastStatus = ''
  private disposed = false
  private schedule = schedule
  private unschedule = unschedule

  private pointers = new Map<number, { x: number; y: number }>()
  private pinch: { dist: number; mx: number; my: number } | null = null

  constructor(
    private canvases: CoreCanvases,
    lang: Lang,
    private emit: (e: CoreEvent) => void,
    opts: {
      autoEnabled?: boolean
      cores?: number
      W: number
      H: number
      dpr: number
      handheld?: boolean
      forceTimer?: boolean
      theme?: Theme
      hold?: boolean
    },
  ) {
    this.palette = PALETTES[opts.theme ?? 'day']
    // Testing only: with the page hidden, requestAnimationFrame does not run in the Worker.
    if (opts.forceTimer) {
      this.schedule = (cb) => setTimeout(() => cb(performance.now()), 16) as unknown as number
      this.unschedule = (id) => clearTimeout(id)
    }
    this.ghostSnap = makeCanvas(1, 1)
    // WebGL2 is tried first: if the browser offers it, the GPU draws the paths.
    const glctx = !webglWorks()
      ? null
      : ((canvases.main as HTMLCanvasElement).getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
    }) as WebGL2RenderingContext | null)
    if (glctx) {
      const stage = new GLStage(glctx)
      const mainInk = new InkBatch()
      const ghostInk = new InkBatch()
      this.gl = { stage, main: mainInk, ghost: ghostInk, meeting: new InkBatch() }
      this.ctx = { ghost: null, main: null, motes: ctx2d(canvases.motes) }
      // The renderer talks to the batch as to an ordinary 2D context.
      this.renderer = new GardenRenderer(mainInk as unknown as Ctx2D, this.palette.main)
      this.ghostRenderer = new GardenRenderer(ghostInk as unknown as Ctx2D, this.palette.ghost)
      this.renderer.useSprites = false
      this.ghostRenderer.useSprites = false
    } else {
      this.ctx = { ghost: ctx2d(canvases.ghost), main: ctx2d(canvases.main), motes: ctx2d(canvases.motes) }
      this.renderer = new GardenRenderer(this.ctx.main!, this.palette.main)
      this.ghostRenderer = new GardenRenderer(ctx2d(this.ghostSnap), this.palette.ghost)
    }
    // Decision sentences come from the life-text bank, by stage, in the current language.
    this.lang = lang
    this.applyLang()
    this.motes = new Motes(this.ctx.motes)
    this.motes.glow = this.palette.glow
    this.main = new Garden(MAIN_SEED, this.view)
    this.ghost = new Garden(GHOST_SEED, this.view)
    this.autoEnabled = opts.autoEnabled ?? true
    this.still = !this.autoEnabled

    // A prudent starting point: machines with few cores start lighter. Start at
    // the lightest level (or the next, with more than 4 cores) and climb only if there is room.
    this.qLevel = (opts.cores ?? 4) <= 4 ? 0 : 1
    this.motes.setCount(QUALITY[this.qLevel].motes)

    this.handheld = opts.handheld ?? false
    this.resize(opts.W, opts.H, opts.dpr)
    this.reset()
    if (opts.hold) this.startAt = Infinity // until `begin`
    this.lastTime = performance.now()
    this.raf = this.schedule(this.tick)
  }

  dispose() {
    this.disposed = true
    this.unschedule(this.raf)
  }

  /** The label font finished loading: redraw. */
  fontsReady() {
    this.dirty = true
  }

  // ───────────────────────── Public API ─────────────────────────

  /** Back to the present at once: the starting point, which is not an origin but just any instant. */
  reset() {
    this.main.reset()
    this.main.logZoom = 0
    this.main.cam = this.presentFraming()
    this.ghost.reset()
    this.ghost.cam = { cx: 0.35, cy: 0.18, s: this.view.s0 * 0.42 }
    this.ghostSnapCam = null
    this.presentFrame = copyFrame(this.main.cam)
    this.presentRef = this.main.rootRef()
    this.goal = copyFrame(this.main.cam)
    this.prevCam = copyFrame(this.main.cam)
    this.autoActive = false
    this.target = null
    this.travel = null
    this.dropMeeting()
    this.manualUntil = 0
    this.startAt = performance.now() + START_DELAY_MS
    this.dirty = true
    this.emitStatus()
  }

  /**
   * Returns to the present by retracing the decisions with a continuous zoom.
   * Returns false if it is too far to travel (then a fade is better).
   */
  returnToPresent(): boolean {
    if (Math.abs(this.main.level) > MAX_TRAVEL_LEVELS) return false
    this.startTravel(copyFrame(this.presentFrame), true)
    return true
  }

  /** Dives through several decisions chosen at random from the one being looked at. */
  randomPath() {
    let ref = this.main.focusFan()
    const depth = 4 + Math.floor(Math.random() * 4)
    for (let i = 0; i < depth; i++) {
      const n = getFan(ref.seed).n
      ref = this.main.childRef(ref, Math.floor(Math.random() * n))
    }
    this.startTravel(this.main.framing(ref), false)
  }

  /**
   * Turns a name into a life: six decisions from the present, one per stage.
   * Each decision of the garden poses its own question and each option has its
   * branch (the garden is common); the name only chooses. The same name always
   * leads to the same path, as in the Library of Babel every text has its
   * place. The camera goes to the first decision; the next ones are walked with
   * `trailGo`.
   */
  searchPath(text: string): SearchResult {
    const check = checkName(text)
    if (!check.ok) return check
    this.lives = [{ name: check.name, key: nameKey(check.name), overrides: new Map() }, null]
    this.displaced = null
    return this.markLife(0, 1)
  }

  /** Marks another name's life in blue and goes to the decision where they part. */
  crossWith(text: string): SearchResult {
    const check = checkName(text)
    if (!check.ok) return check
    if (!this.lives[0]) return { ok: false, reason: 'noName' }
    if (nameKey(check.name) === this.lives[0].key) return { ok: false, reason: 'sameName' }
    this.lives[1] = { name: check.name, key: nameKey(check.name), overrides: new Map() }
    this.displaced = null
    return this.markLife(1, null)
  }

  /**
   * "What if they had chosen otherwise?": at step `step` of life `from`, the
   * person takes option `option`; from there on they keep choosing alone. The
   * new life goes in blue and the original stays marked. If that option is what
   * they would have chosen anyway, it is not another life: with nothing left
   * chosen differently, the original one comes back.
   */
  whatIf(from: LifeSlot, step: number, option: number): SearchResult {
    const base = this.lives[from]
    if (!base) return { ok: false, reason: 'noTrail' }
    const overrides = new Map([...base.overrides].filter(([k]) => k < step))
    const { stage, dilemma } = this.journeys[from]![step - 1]
    if (pickFor(base.key, stage, dilemma) !== option) overrides.set(step, option)
    const [first, second] = this.lives
    if (base.key === first!.key) {
      if (overrides.size === 0) {
        this.lives[1] = this.displaced
        this.displaced = null
        return this.markLife(0, step)
      }
      if (second && second.key !== base.key) this.displaced = second
    }
    this.lives[1] = { name: base.name, key: base.key, overrides }
    return this.markLife(1, step)
  }

  /** Changes the language of the drawn texts (decision sentences and path labels). */
  setLang(lang: Lang) {
    if (lang === this.lang) return
    this.lang = lang
    this.applyLang()
    this.refreshTrails()
  }

  /** Resolves once the garden is on the canvas with every fan generated. */
  settled(): Promise<void> {
    return new Promise((resolve) => this.frameWaiters.push({ frames: 2, settled: true, resolve }))
  }

  /**
   * The path that leads to the present, from the left edge of the screen to
   * its decision, as it is drawn (screen px). The page's opening lays the
   * infinity's line exactly on it.
   */
  openingLine(): OpeningLine {
    const { W, H } = this.view
    const cam = this.main.cam
    const anc = this.main.ancestors[this.main.ancestors.length - 1]
    const p = getFan(anc.seed).paths[anc.index]
    const S = cam.s / p.childScale
    const ox = W / 2 - cam.cx * cam.s - p.x1 * S
    const oy = H / 2 - cam.cy * cam.s - p.y1 * S
    const g = p.seg
    const points: [number, number][] = [[ox + p.x1 * S, oy + p.y1 * S]]
    // Backwards from the decision, along its last segments, until off screen.
    for (let s = 3; s > 0 && points[0][0] > -20; s--) {
      const i = s * 6
      const STEPS = 600
      for (let k = STEPS - 1; k >= 0 && points[0][0] > -20; k--) {
        const t = k / STEPS
        const u = 1 - t
        const at = (d: number) =>
          u * u * u * g[i - 2 + d] + 3 * u * u * t * g[i + d] + 3 * u * t * t * g[i + 2 + d] + t * t * t * g[i + 4 + d]
        points.unshift([ox + at(0) * S, oy + at(1) * S])
      }
    }
    return { points, width: 0.8, opacity: 0.95 }
  }

  /** The page's opening is over: the drift starts shortly. */
  begin() {
    if (this.startAt === Infinity && !this.guided) this.startAt = performance.now() + BEGIN_DELAY_MS
  }

  /**
   * Day or night. Only palettes change: the garden is redrawn once, nothing
   * more per frame.
   *
   * Switches the inks. Resolves once a frame in the new ink is on the canvas,
   * so the interface can start the day / night circle exactly then (on a slow
   * machine the first frame in a new ink, which redraws the ghost and the
   * labels, can take a while).
   */
  setTheme(theme: Theme): Promise<void> {
    const drawn = new Promise<void>((resolve) => this.frameWaiters.push({ frames: 2, resolve }))
    this.sweep = null
    this.applyInk(theme)
    return drawn
  }

  /**
   * Changes the ink along with the day / night circle. While it lasts nothing is
   * rebuilt: the GPU turns each colour into its counterpart on one side of the
   * edge. The palette changes once the circle ends.
   */
  sweepTheme(sweep: ThemeSweep) {
    if (PALETTES[sweep.theme] !== this.palette) this.sweep = sweep
  }

  /** Follows the circle: its radius now, or the new palette when it is over. */
  private updateSweep(now: number): Omit<Sweep, 'from' | 'to' | 'alpha'> | null {
    const s = this.sweep
    if (!s) return null
    const t = (performance.timeOrigin + now - s.start) / s.ms
    // Without WebGL there is one ink at a time: it changes halfway.
    if (t >= (this.gl ? 1 : 0.5)) {
      this.sweep = null
      this.applyInk(s.theme)
      return null
    }
    if (!this.gl) return null
    this.glDirty = true
    this.overlayDirty = true
    // Daylight is always inside the circle: it grows by day and shrinks by night.
    const dawn = s.theme === 'day'
    const k = easeInOut(Math.max(0, t))
    return { x: s.x, y: s.y, r: s.R * (dawn ? k : 1 - k), inside: dawn }
  }

  private applyInk(theme: Theme) {
    const p = PALETTES[theme]
    if (!p || p === this.palette) return
    this.palette = p
    this.renderer.setStyle(p.main)
    this.ghostRenderer.setStyle(p.ghost)
    this.motes.glow = p.glow
    // The ghost's snapshot carries the old ink: take a new one.
    this.ghostSnapCam = null
    this.ghostReady = false
    this.refreshTrails()
    this.dirty = true
    this.glDirty = true
    this.overlayDirty = true
  }

  private applyLang() {
    const lang = this.lang
    this.renderer.fragmentFor = (seed, level) => lifeFragment(seed, level, lang)
    this.renderer.endWord = lang === 'es' ? 'fin' : 'end'
    this.dirty = true
  }

  /** How much the interface covers at the bottom (the journey card), in px. */
  setOcclusion(bottom: number, left = 0) {
    this.occludeLeft = Math.max(0, Math.min(left, this.view.W * 0.5))
    this.occludeBottom = Math.max(0, Math.min(bottom, this.view.H * 0.7))
  }

  /** Clears the blue life (another name or an alternative). */
  clearSecond() {
    this.lives[1] = null
    this.displaced = null
    this.dropMeeting()
    this.activeLife = 0
    this.refreshTrails()
  }

  /**
   * Takes the camera to decision `step` (1…6) of a life and leaves it still
   * there, to be read. Returns false if there is no life or it is too far.
   */
  trailGo(step: number, slot: LifeSlot = this.activeLife): boolean {
    const addr = this.lifePaths[slot]
    if (!addr || step < 1 || step > addr.length) return false
    if (Math.abs(this.main.level) > MAX_TRAVEL_LEVELS) return false
    this.activeLife = slot
    this.lastStatus = ''
    let ref = this.presentRef
    for (let i = 0; i < step - 1; i++) ref = this.main.childRef(ref, addr[i])
    this.guided = true
    // Frame the decision in the part of the screen the card does not cover, with
    // the branch taken (and its label) near the centre of that area.
    const frame = this.main.framing(ref)
    // Once they part, the other life goes beside: leave room for it.
    this.meeting = this.companionAt(step, slot, ref)
    this.meetingDirty = true
    const { W, H } = this.view
    const top = 64
    if (this.occludeLeft > 0) {
      // Card at the side: the whole decision fits in what is left, centred.
      const [before, after] = this.meeting ? [0.84, 1.16] : [0.14, 1.2]
      const free = W - this.occludeLeft - 28
      const edge = this.occludeLeft + 14
      // The node stays near the middle: farther right, the centre of the screen
      // would belong to the previous decision (see `Garden.outsideRoot`).
      const reach = 0.09
      const S = Math.min(
        this.view.s0,
        free / (before + after),
        (H - top - 44) / 1.08,
        this.meeting ? Math.max(120, (W / 2 - edge) / (before - 0.08 - reach)) : Infinity,
      )
      const x = Math.min(W / 2 + reach * S, edge + (free - (before + after) * S) / 2 + before * S)
      frame.s = S / ref.scale
      frame.cx = ref.x - (x - W / 2) / frame.s
      frame.cy = ref.y - (top + (H - top - 44) / 2 - H / 2) / frame.s
      this.startTravel(frame, false)
      return true
    }
    const p = getFan(ref.seed).paths[addr[step - 1]]
    if (this.meeting) {
      frame.s *= MEETING_ZOOM
      frame.cx = ref.x + MEETING_CENTRE * ref.scale
      // The place where they meet, at the end of the branch, stays in view.
      if (this.meeting.meets) frame.cx = Math.max(frame.cx, ref.x + p.x1 * ref.scale - (W / 2 - 34) / frame.s)
    }
    const visible = Math.max(H * 0.3, H - this.occludeBottom - top)
    const target = top + visible * 0.45
    const wy = ref.y + ((p.y + p.y1) / 2) * ref.scale * 0.65
    frame.cy = wy - (target - H / 2) / frame.s
    this.startTravel(frame, false)
    return true
  }

  /** Clears the marked paths and lets the drift carry on. */
  clearTrail() {
    this.lives = [null, null]
    this.displaced = null
    this.dropMeeting()
    this.activeLife = 0
    this.refreshTrails()
    if (this.guided) {
      this.guided = false
      this.startAt = performance.now() + START_DELAY_MS
    }
  }

  /** Computes a life from the present: questions, answers and branches. */
  private walkLife(life: Life) {
    const journey: JourneyStep[] = []
    const path: number[] = []
    const steps: Trail['steps'] = new Map()
    const options: TrailOptions = new Map()
    let ref = this.presentRef
    JOURNEY_STAGES.forEach((stage, i) => {
      const fan = getFan(ref.seed)
      const dilemma = dilemmaFor(ref.seed, stage)
      const branches = optionBranches(ref.seed, fan.n, optionCount(stage, dilemma))
      const chosen = life.overrides.get(i + 1) ?? pickFor(life.key, stage, dilemma)
      const d = dilemmaOf(stage, dilemma, this.lang)
      journey.push({ stage, dilemma, chosen })
      path.push(branches[chosen])
      steps.set(ref.seed, { step: i + 1, index: branches[chosen] })
      options.set(
        ref.seed,
        branches.map((b, k) => ({ index: b, text: d.options[k] })),
      )
      ref = this.main.childRef(ref, branches[chosen])
    })
    return { journey, path, steps, options, dest: ref.seed }
  }

  /** Recomputes the marked lives and hands them to the renderer. */
  private refreshTrails() {
    const trails: Trail[] = []
    const options: TrailOptions = new Map()
    this.lives.forEach((life, slot) => {
      if (!life) {
        this.lifePaths[slot] = null
        return
      }
      const w = this.walkLife(life)
      this.lifePaths[slot] = w.path
      this.journeys[slot] = w.journey
      trails.push({
        label: this.labelOf(life),
        color: slot === 0 ? this.palette.rubric : this.palette.ironGall,
        steps: w.steps,
        dest: w.dest,
        total: w.journey.length,
      })
      for (const [seed, o] of w.options) options.set(seed, o)
    })
    this.renderer.setTrails(trails, options)
    this.findMeetings()
    this.meetingDirty = true
    this.dirty = true
    this.lastStatus = '' // re-emit the status: the current decision may belong to the path
  }

  /** Where the two lives part, and where they meet again. */
  private findMeetings() {
    const [a, b] = this.lives
    this.split = null
    this.meetings = []
    if (!a || !b) return
    const [pa, pb] = this.lifePaths
    const i = pa!.findIndex((branch, k) => branch !== pb![k])
    this.split = i < 0 ? null : i + 1
    this.meetings = meetingsOf(
      { key: a.key, journey: this.journeys[0]! },
      { key: b.key, journey: this.journeys[1]! },
      this.split,
    )
  }

  /** The other person's life beside decision `step` of life `slot`, once they have parted. */
  private companionAt(step: number, slot: LifeSlot, ref: FanRef): typeof this.meeting {
    const other = this.lives[slot === 0 ? 1 : 0]
    const life = this.lives[slot]
    if (!life || !other || life.key === other.key || this.split === null || step <= this.split) return null
    // They meet where this life's choice takes it to the place; if it had been
    // there before, the meeting is at the other's decision.
    const meets = this.meetings.find((m) => m.step === step && m.at[slot] === step) ?? null
    return { step, slot, meets, ref, t: 0 }
  }

  private dropMeeting() {
    this.meeting = null
    this.meetingDirty = true
  }

  /** Advances the meeting and, if it or the camera moved, redraws its few curves. */
  private updateMeeting(dt: number) {
    const m = this.meeting
    const end = m?.meets ? 1 : APART_T
    if (m && !this.travel && m.t < end) {
      m.t = this.still ? end : Math.min(end, m.t + dt / MEETING_S)
      this.meetingDirty = true
    }
    if (m && this.changed(this.main.cam, this.lastMeetingCam)) this.meetingDirty = true
    if (!this.meetingDirty) return
    this.meetingDirty = false
    this.lastMeetingCam = copyFrame(this.main.cam)
    if (this.gl) {
      this.gl.meeting.reset()
      this.gl.meeting.setTransform(this.dpr)
      if (m) this.drawMeeting(this.gl.meeting as unknown as Ctx2D, m)
      this.gl.stage.upload('meeting', this.gl.meeting)
      this.glDirty = true
      this.overlayDirty = true
    } else this.dirty = true // Canvas 2D: drawn together with the garden
  }

  private drawMeeting(c: Ctx2D, m: NonNullable<typeof this.meeting>) {
    const { step, slot } = m
    const guest = slot === 0 ? 1 : 0
    const life = this.lives[guest]
    const mine = this.lifePaths[slot]
    const theirs = this.lifePaths[guest]
    if (!life || !mine || !theirs) return
    // The decision of the other life that comes: the one that led it to the
    // place where they meet or, apart, its previous one.
    const from = m.meets ? m.meets.at[guest] : step - 1
    let seed = this.presentRef.seed
    for (let i = 0; i < from - 1; i++) seed = childSeedOf(seed, theirs[i])
    const cam = this.main.cam
    const journey = this.journeys[guest]!
    const chose = (s: JourneyStep) => dilemmaOf(s.stage, s.dilemma, this.lang).options[s.chosen]
    drawMeeting(
      c,
      {
        host: getFan(m.ref.seed),
        index: mine[step - 1],
        guest: getFan(seed),
        guestIndex: theirs[from - 1],
        own: getFan(childSeedOf(seed, theirs[from - 1])),
        ownIndex: theirs[step - 1],
        ox: (m.ref.x - cam.cx) * cam.s + this.view.W / 2,
        oy: (m.ref.y - cam.cy) * cam.s + this.view.H / 2,
        S: m.ref.scale * cam.s,
        t: m.t,
        place: m.meets && PLACE_LABEL[this.lang][m.meets.place],
        label: this.labelOf(life),
        before: chose(journey[from - 1]),
        now: chose(journey[step - 1]),
        minX: this.occludeLeft,
        sepia: this.palette.ghost.near,
        ink: guest === 0 ? this.palette.rubric : this.palette.ironGall,
        hostInk: slot === 0 ? this.palette.rubric : this.palette.ironGall,
        halo: this.palette.main.halo,
      },
      this.view.W,
    )
  }

  /** The name as written in the garden. */
  private labelOf(life: Life) {
    return quoted(life.overrides.size > 0 ? `${life.name}, ${OTHER_LIFE[this.lang]}` : life.name, this.lang)
  }

  /** A marked life, for the card. */
  private infoOf(slot: LifeSlot): LifeInfo | null {
    const life = this.lives[slot]
    if (!life) return null
    return {
      slot,
      name: life.name,
      altFrom: life.overrides.size > 0 ? Math.min(...life.overrides.keys()) : null,
      journey: this.journeys[slot]!,
      address: this.lifePaths[slot]!.map((b) => b + 1),
    }
  }

  /** Marks a life, makes it active and travels to the given step (or to where it parts from the other). */
  private markLife(slot: LifeSlot, goTo: number | null): SearchResult {
    this.refreshTrails()
    const { split, meetings } = this
    const step = goTo ?? split ?? 1
    this.activeLife = slot
    const far = Math.abs(this.main.level) > MAX_TRAVEL_LEVELS
    if (!far) this.trailGo(step, slot)
    return { ok: true, lives: [this.infoOf(0), this.infoOf(1)], active: slot, split, meetings, far, goTo: step }
  }

  setAuto(on: boolean) {
    this.autoEnabled = on
    this.autoActive = false
    if (on) this.guided = false
    // Resuming also lifts the wait left by a mouse interaction.
    this.manualUntil = 0
    if (on) this.startAt = Math.min(this.startAt, performance.now())
    this.emit({ type: 'auto', enabled: on })
    this.updateRunning(performance.now())
  }

  /** Changes the drift speed without cutting the segment in progress. */
  setSpeed(multiplier: number) {
    this.speed = Math.max(0.1, multiplier)
    if (this.autoActive) this.segDur = this.segmentDuration(this.segA, this.segB)
  }

  zoomBy(factor: number) {
    this.markManual()
    this.steeredZoom(this.view.W / 2, this.view.H / 2, factor)
  }

  panBy(dx: number, dy: number) {
    this.markManual()
    this.goal.cx -= dx / this.goal.s
    this.goal.cy -= dy / this.goal.s
  }

  /** Diagnostic data (browser console: `await __garden.debug()`). */
  debug() {
    const buildRatio = this.statFrames ? +(this.statBuilds / this.statFrames).toFixed(2) : 0
    this.statFrames = 0
    this.statBuilds = 0
    return {
      /** Fraction of frames that rebuilt the geometry since the previous query. */
      buildRatio,
      quality: this.qLevel,
      renderer: this.gl ? 'webgl' : 'canvas2d',
      segments: this.gl ? this.gl.main.count + this.gl.ghost.count : undefined,
      frameMs: +this.frameEma.toFixed(1),
      workMs: +this.workEma.toFixed(2),
      cachedFans: cacheSize(),
      level: this.main.level,
      ...this.renderer.stats,
      ghostFans: this.ghostRenderer.stats.fans,
    }
  }

  // ───────────────────────── Input ─────────────────────────
  // Coordinates in CSS px relative to the canvas (computed by whoever receives the event).

  wheel(x: number, y: number, deltaY: number, deltaMode: number, ctrlKey: boolean) {
    this.markManual()
    const unit = deltaMode === 1 ? 16 : deltaMode === 2 ? this.view.H : 1
    const sensitivity = ctrlKey ? 0.01 : 0.0016
    this.steeredZoom(x, y, Math.exp(-deltaY * unit * sensitivity))
  }

  pointerDown(id: number, x: number, y: number) {
    this.pointers.set(id, { x, y })
    this.pinch = null
    this.markManual()
  }

  pointerMove(id: number, x: number, y: number) {
    const prev = this.pointers.get(id)
    if (!prev) return
    this.pointers.set(id, { x, y })
    this.markManual()

    if (this.pointers.size === 1) {
      const dx = x - prev.x
      const dy = y - prev.y
      // Dragging moves the camera immediately, without smoothing.
      for (const f of [this.goal, this.main.cam]) {
        f.cx -= dx / f.s
        f.cy -= dy / f.s
      }
      return
    }

    const [a, b] = [...this.pointers.values()]
    const mx = (a.x + b.x) / 2
    const my = (a.y + b.y) / 2
    const dist = Math.hypot(a.x - b.x, a.y - b.y)
    if (this.pinch) {
      this.goal.cx -= (mx - this.pinch.mx) / this.goal.s
      this.goal.cy -= (my - this.pinch.my) / this.goal.s
      this.steeredZoom(mx, my, dist / Math.max(1, this.pinch.dist))
    }
    this.pinch = { dist, mx, my }
  }

  pointerUp(id: number) {
    this.pointers.delete(id)
    this.pinch = null
  }

  // ───────────────────────── Size ─────────────────────────

  resize(W: number, H: number, deviceDpr: number) {
    const oldS0 = this.view.s0
    this.view.W = Math.max(1, W)
    this.view.H = Math.max(1, H)
    this.view.s0 = Math.max(60, Math.min(this.view.W / 1.45, this.view.H / 1.05))
    this.deviceDpr = deviceDpr || 1
    this.applySizes()

    // Keep the framing relative to the new size (also if the first size was zero).
    const r = this.view.s0 / oldS0
    if (r !== 1) {
      for (const f of [this.main.cam, this.goal, this.prevCam, this.presentFrame, this.ghost.cam]) f.s *= r
      this.autoActive = false
    }
    this.ghostSnapCam = null
    this.dirty = true
  }

  /** Pixels per CSS px at the current quality level. */
  private resolution() {
    let dpr = QUALITY[this.qLevel].dpr
    if (this.handheld && this.gl) {
      const ceiling = Math.sqrt(HANDHELD_MAX_PIXELS / (this.view.W * this.view.H))
      dpr = Math.max(dpr, Math.min(HANDHELD_DPR[this.qLevel], ceiling))
    }
    return Math.min(this.deviceDpr, dpr)
  }

  /** Sets the pixel size of each canvas (reassigning clears it: only if it changed). */
  private applySizes() {
    const { W, H } = this.view
    this.dpr = this.resolution()
    const fit = (c: AnyCanvas, w: number, h: number) => {
      const pw = Math.max(1, Math.round(w))
      const ph = Math.max(1, Math.round(h))
      if (c.width !== pw) c.width = pw
      if (c.height !== ph) c.height = ph
    }
    fit(this.canvases.main, W * this.dpr, H * this.dpr)
    fit(this.canvases.motes, W * this.dpr, H * this.dpr)
    const k = 1 + GHOST_MARGIN * 2
    if (this.gl) {
      fit(this.canvases.ghost, 1, 1)
      this.glDirty = true
      this.overlayDirty = true
    } else {
      fit(this.canvases.ghost, W * GHOST_DPR, H * GHOST_DPR)
      fit(this.ghostSnap, W * k * GHOST_DPR, H * k * GHOST_DPR)
    }
    this.motes.resize(W, H)
    this.ghostComposed = null
  }

  private presentFraming(): Frame {
    const s = this.view.s0 * 0.7
    return { cx: 0.52, cy: -this.view.insetY / s, s }
  }

  // ───────────────────────── Drift ─────────────────────────

  private segmentDuration(A: Frame, B: Frame) {
    const zoomTime = Math.abs(Math.log(B.s / A.s)) / (LOG_SPEED * this.speed)
    const pan = (Math.hypot(B.cx - A.cx, B.cy - A.cy) * Math.min(A.s, B.s)) / this.view.s0
    return Math.max(zoomTime, (1.2 + pan * 2.6) / Math.sqrt(this.speed), 0.8)
  }

  /** Picks the next decision; central ones are likelier so the trip does not escape through the edges. */
  private pickChild(ref: FanRef): FanRef {
    const fan = getFan(ref.seed)
    const weights = fan.paths.map((p) => Math.exp(-((p.y / 0.3) ** 2)) + 0.1)
    let r = Math.random() * weights.reduce((a, b) => a + b, 0)
    let idx = 0
    for (; idx < weights.length - 1; idx++) {
      r -= weights[idx]
      if (r <= 0) break
    }
    return this.main.childRef(ref, idx)
  }

  private planFromCurrent() {
    const cam = this.main.cam
    this.segA = copyFrame(cam)
    let target = this.main.focusFan()
    let B = this.main.framing(target)
    // If that fan is already being framed, go straight on to a child.
    if (Math.abs(Math.log(B.s / cam.s)) < 0.15) {
      target = this.pickChild(target)
      B = this.main.framing(target)
    }
    this.target = target
    this.segB = B
    this.segT = 0
    this.segDur = this.segmentDuration(this.segA, B)
    this.autoActive = true
  }

  private nextSegment() {
    if (!this.target) return
    this.segA = copyFrame(this.segB)
    this.target = this.pickChild(this.target)
    this.segB = this.main.framing(this.target)
    this.segDur = this.segmentDuration(this.segA, this.segB)
  }

  private startTravel(B: Frame, toPresent: boolean) {
    const distance = Math.abs(Math.log(B.s / this.main.cam.s))
    this.travel = {
      A: copyFrame(this.main.cam),
      B,
      t: 0,
      dur: Math.min(toPresent ? 4.2 : 5.5, 1.4 + distance * 0.09),
      toPresent,
    }
    this.autoActive = false
    this.manualUntil = 0
  }

  private finishTravel() {
    const tr = this.travel
    this.travel = null
    if (!tr) return
    if (!tr.toPresent) {
      // Arriving at a chosen path: stay a moment before drifting on.
      // In a guided tour, stay until the next step is requested.
      this.goal = copyFrame(tr.B)
      this.startAt = this.guided ? Infinity : performance.now() + ARRIVAL_PAUSE_MS
      return
    }
    // On arrival, if rounding left the root on another fan, fix the exact present.
    if (this.main.level !== 0) {
      this.reset()
    } else {
      this.goal = copyFrame(this.presentFrame)
      this.startAt = performance.now() + START_DELAY_MS
    }
  }

  // ───────────────────────── Loop ─────────────────────────

  private tick = (now: number) => {
    if (this.disposed) return
    this.raf = this.schedule(this.tick)
    // A frame that starts means the previous one is on the canvas.
    if (this.frameWaiters.length) {
      this.frameWaiters = this.frameWaiters.filter((w) => --w.frames > 0 || (w.settled && this.pendingFans) || (w.resolve(), false))
    }
    const realMs = now - this.lastTime
    const dt = Math.min(0.05, Math.max(0, realMs / 1000))
    this.lastTime = now
    const time = now / 1000
    // Quality is decided before drawing: if the canvas size changes (which clears
    // them), they are redrawn in this same frame.
    this.adaptQuality(realMs, this.lastWorkMs, dt)
    const work0 = performance.now()
    const circle = this.updateSweep(now)

    const manual = this.pointers.size > 0 || now < this.manualUntil
    let k: number
    if (this.travel) {
      const tr = this.travel
      tr.t = Math.min(1, tr.t + dt / tr.dur)
      this.goal = zoomInterp(tr.A, tr.B, easeInOut(tr.t))
      k = 1
      if (tr.t >= 1) this.finishTravel()
    } else if (this.autoEnabled && !manual && now >= this.startAt) {
      if (!this.autoActive) this.planFromCurrent()
      this.segT += dt / this.segDur
      while (this.segT >= 1) {
        const prevDur = this.segDur
        this.nextSegment()
        this.segT = ((this.segT - 1) * prevDur) / this.segDur
      }
      this.goal = zoomInterp(this.segA, this.segB, this.segT)
      k = 1 - Math.exp(-dt * 2.4)
    } else {
      this.autoActive = false
      k = 1 - Math.exp(-dt * 14)
    }

    this.main.cam = zoomInterp(this.main.cam, this.goal, k)

    // Camera motion this frame, expressed on screen, for the parallax.
    const cam = this.main.cam
    const prev = this.prevCam
    const ratio = cam.s / prev.s
    const dx = (prev.cx - cam.cx) * cam.s
    const dy = (prev.cy - cam.cy) * cam.s

    const reanchored = this.main.reanchor((f, r) => {
      this.goal = f(this.goal)
      this.segA = f(this.segA)
      this.segB = f(this.segB)
      this.presentFrame = f(this.presentFrame)
      this.presentRef = r(this.presentRef)
      if (this.travel) {
        this.travel.A = f(this.travel.A)
        this.travel.B = f(this.travel.B)
      }
      if (this.target) this.target = r(this.target)
      if (this.meeting) this.meeting.ref = r(this.meeting.ref)
      if (this.lastMeetingCam) this.lastMeetingCam = f(this.lastMeetingCam)
    })
    if (reanchored) this.dirty = true
    this.prevCam = copyFrame(this.main.cam)

    const q = QUALITY[this.qLevel]
    this.motes.update(dt, time, ratio, dx, dy)
    this.emitStatus()
    this.updateRunning(now)
    if (Math.abs(ratio - 1) > 1e-4 || Math.abs(dx) + Math.abs(dy) > 0.15) this.lastMotion = now
    const moving = now - this.lastMotion < STILL_AFTER_MS
    if (moving !== this.moving) {
      this.moving = moving
      this.emit({ type: 'motion', moving })
    }

    this.updateGhost(dt, ratio, dx, dy, q)
    this.updateMeeting(dt)
    this.framesSinceBuild++
    this.statFrames++
    let built = false
    const wants = this.pendingFans || this.changed(this.main.cam, this.lastDrawn)
    if (this.dirty || (wants && this.mustRebuild())) {
      built = true
      this.statBuilds++
      this.framesSinceBuild = 0
      this.mainXform = [1, 0, 0]
      if (this.gl) this.gl.main.reset()
      this.renderer.render({ W: this.view.W, H: this.view.H, dpr: this.dpr }, this.main.drawBase(), q)
      if (!this.gl && this.meeting) {
        // Beneath what is already drawn, as on the GPU.
        const c = this.ctx.main!
        c.globalCompositeOperation = 'destination-over'
        this.drawMeeting(c, this.meeting)
        c.globalCompositeOperation = 'source-over'
      }
      this.lastDrawn = copyFrame(this.main.cam)
      this.dirty = false
      // Fans that did not fit in the budget are added in the next build.
      this.pendingFans = this.renderer.pending
      if (this.gl) {
        this.gl.stage.upload('main', this.gl.main)
        this.texts = this.gl.main.texts.slice()
        this.glDirty = true
        this.overlayDirty = true
      }
    }
    if (this.gl) this.composeGL(q, time, circle)
    else {
      if (q.motes > 0) this.motes.render(this.dpr, time)
      this.setLayers(q.ghostInterval > 0, q.motes > 0)
    }

    // Quality is adjusted by what a frame with a build costs: the in-between
    // frames are almost free and would lower the average misleadingly.
    if (built || !this.gl) this.lastWorkMs = performance.now() - work0
  }

  /**
   * Decides whether the main garden's geometry must be rebuilt or whether
   * sliding what is already on the GPU is enough. In Canvas 2D it is always
   * rebuilt. If not rebuilt, it prepares the transform from the last build's camera.
   */
  private mustRebuild(): boolean {
    const b = this.lastDrawn
    if (!this.gl || !b) return true
    const c = this.main.cam
    const { W, H } = this.view
    const k = c.s / b.s
    const sx = (b.cx - c.cx) * c.s
    const sy = (b.cy - c.cy) * c.s
    if (
      this.framesSinceBuild >= REUSE_FRAMES ||
      Math.abs(k - 1) > REUSE_MAX_ZOOM ||
      Math.abs(sx) > W * REUSE_MAX_SHIFT ||
      Math.abs(sy) > H * REUSE_MAX_SHIFT
    )
      return true
    // new_screen = k · built_screen + t
    this.mainXform = [k, W / 2 - (W / 2) * k + sx, H / 2 - (H / 2) * k + sy]
    this.glDirty = true
    this.overlayDirty = true
    return false
  }

  /**
   * WebGL mode: draws on the GPU the ghost (slid) and the main garden, and on
   * the 2D layer on top the fireflies and labels. Only redraws what changed.
   */
  private composeGL(q: Quality, time: number, circle: ReturnType<typeof this.updateSweep>) {
    const gl = this.gl!
    const { W, H } = this.view
    const next = circle && PALETTES[this.sweep!.theme]
    const sweepOf = (layer: 'main' | 'ghost', alpha: number): Sweep | undefined =>
      circle && next ? { ...circle, from: inksOf(this.palette, layer), to: inksOf(next, layer), alpha } : undefined
    if (this.glDirty) {
      gl.stage.clear(this.canvases.main.width, this.canvases.main.height)
      if (q.ghostInterval > 0 && this.ghostReady) gl.stage.draw('ghost', W, H, this.ghostXform, 1.8, this.palette.ghostAlpha, sweepOf('ghost', next?.ghostAlpha ?? 1))
      if (this.meeting) gl.stage.draw('meeting', W, H, [1, 0, 0], 1 / this.dpr, 1, sweepOf('main', 1))
      gl.stage.draw('main', W, H, this.mainXform, 1 / this.dpr, 1, sweepOf('main', 1))
      this.glDirty = false
    }
    // 2D layer: fireflies (always moving) and labels (they change with the drawing).
    if (q.motes > 0 || this.overlayDirty) {
      const c = this.ctx.motes
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, this.canvases.motes.width, this.canvases.motes.height)
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
      if (q.motes > 0) this.motes.draw(time)
      // Labels follow the slid geometry.
      const [k, tx, ty] = this.mainXform
      // During a day / night change each one takes the ink of its side of the
      // edge (by its middle: they are short, and the edge crosses them in an instant).
      const other = next && counterpart(this.palette, next)
      const ink = (k: number, tx: number, ty: number) =>
        circle && other
          ? (color: string, t: TextOp) => {
              const w = t.text.length * LABEL_CHAR_PX * (t.align === 'center' ? 0 : t.align === 'right' || t.align === 'end' ? -0.5 : 0.5)
              const d = Math.hypot((t.x + w) * k + tx - circle.x, t.y * k + ty - circle.y)
              return d < circle.r === circle.inside ? other(color) : color
            }
          : undefined
      c.setTransform(this.dpr * k, 0, 0, this.dpr * k, this.dpr * tx, this.dpr * ty)
      drawTexts(c, this.texts, ink(k, tx, ty))
      if (this.meeting) {
        c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
        drawTexts(c, gl.meeting.texts, ink(1, 0, 0))
      }
      this.overlayDirty = false
    }
    // The ghost canvas is unused with WebGL: hidden; the 2D layer stays (labels).
    this.setLayers(false, true)
  }

  private setLayers(ghost: boolean, motes: boolean) {
    if (ghost === this.layers.ghost && motes === this.layers.motes) return
    this.layers = { ghost, motes }
    if (!motes && !this.gl) this.motes.render(this.dpr, 0) // leaves it empty
    this.emit({ type: 'layers', ghost, motes })
  }

  /**
   * The background garden follows the main one at half speed (parallax) and is
   * gently pulled towards its nearest fan, so it never ends up empty.
   *
   * To cost almost nothing it is not drawn every frame: a snapshot (somewhat
   * larger than the screen, at low resolution) is taken every few tenths of a
   * second, and in between only that image is stamped, shifted and scaled by
   * how the camera has moved since.
   */
  private updateGhost(dt: number, ratio: number, dx: number, dy: number, q: Quality) {
    const g = this.ghost
    g.applyScreenMotion(Math.pow(ratio, GHOST_PARALLAX), dx * GHOST_PARALLAX, dy * GHOST_PARALLAX)
    const focus = g.framing(g.focusFan())
    const a = 1 - Math.exp(-dt * 0.7)
    g.cam.cx += (focus.cx - g.cam.cx) * a
    g.cam.cy += (focus.cy - g.cam.cy) * a
    if (g.cam.s > focus.s * 1.8) g.cam.s *= Math.exp(-dt * 0.05)
    g.reanchor((f) => {
      if (this.ghostSnapCam) this.ghostSnapCam = f(this.ghostSnapCam)
      if (this.ghostComposed) this.ghostComposed = f(this.ghostComposed)
    })
    if (q.ghostInterval <= 0) return

    const { W, H } = this.view
    const m = GHOST_MARGIN
    const Ws = W * (1 + 2 * m)
    const Hs = H * (1 + 2 * m)
    this.ghostSnapAge += dt
    const snap = this.ghostSnapCam
    let stale = !snap || this.ghostSnapAge >= q.ghostInterval
    if (snap && !stale) {
      // If the camera moved too far from the snapshot, the margin is no longer enough.
      const k = g.cam.s / snap.s
      const ox = Math.abs(snap.cx - g.cam.cx) * g.cam.s
      const oy = Math.abs(snap.cy - g.cam.cy) * g.cam.s
      stale = k < 0.75 || k > 1.6 || ox > W * m * 0.8 || oy > H * m * 0.8
    }
    if (stale) {
      const base = g.drawBase()
      base.ox += W * m
      base.oy += H * m
      if (this.gl) this.gl.ghost.reset()
      this.ghostRenderer.render({ W: Ws, H: Hs, dpr: this.gl ? this.dpr : GHOST_DPR }, base, GHOST_BUDGET)
      if (this.gl) {
        this.gl.stage.upload('ghost', this.gl.ghost)
        this.ghostReady = true
      }
      this.ghostSnapCam = copyFrame(g.cam)
      // If fans were left to generate, take it again soon.
      this.ghostSnapAge = this.ghostRenderer.pending ? q.ghostInterval * 0.7 : 0
      this.ghostComposed = null
    }

    // Stamp the snapshot with the transform from its camera to the current one.
    const s = this.ghostSnapCam!
    if (!this.changed(g.cam, this.ghostComposed)) return
    const k = g.cam.s / s.s
    const tx = W / 2 + (s.cx - g.cam.cx) * g.cam.s - (Ws / 2) * k
    const ty = H / 2 + (s.cy - g.cam.cy) * g.cam.s - (Hs / 2) * k
    if (this.gl) {
      this.ghostXform = [k, tx, ty]
      this.glDirty = true
      this.ghostComposed = copyFrame(g.cam)
      return
    }
    const c = this.ctx.ghost!
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, this.canvases.ghost.width, this.canvases.ghost.height)
    c.setTransform(GHOST_DPR * k, 0, 0, GHOST_DPR * k, GHOST_DPR * tx, GHOST_DPR * ty)
    c.drawImage(this.ghostSnap, 0, 0, Ws, Hs)
    this.ghostComposed = copyFrame(g.cam)
  }

  private updateRunning(now: number) {
    const held = this.pointers.size > 0 || now < this.manualUntil
    const running = this.autoEnabled && !held
    if (running !== this.running) {
      this.running = running
      this.emit({ type: 'running', running })
    }
  }

  /**
   * Adaptive quality control: if frames take longer than they should for a
   * while, it drops a level; if there is room to spare for several seconds, it climbs one.
   */
  private adaptQuality(realMs: number, workMs: number, dt: number) {
    if (realMs <= 0 || realMs > 250) return // tab in the background or paused
    this.frameEma += (realMs - this.frameEma) * 0.08
    this.workEma += (workMs - this.workEma) * 0.08
    this.qCooldown = Math.max(0, this.qCooldown - dt)
    if (this.qCooldown > 0) return

    if (this.frameEma > 24 || this.workEma > 14) {
      this.slowFor += dt
      this.fastFor = 0
    } else if (this.frameEma < 18.5 && this.workEma < 5) {
      this.fastFor += dt
      this.slowFor = 0
    } else {
      this.slowFor = 0
      this.fastFor = 0
    }

    // Dropping is fast; climbing is slow and never soon after a drop: so it does
    // not oscillate between two levels (each change redoes canvases and stamps).
    const now = performance.now()
    const recentlyDown = now - this.lastDowngrade < 45000
    if (this.slowFor > 0.8 && this.qLevel > 0) {
      this.lastDowngrade = now
      this.setQuality(this.qLevel - 1)
    } else if (this.fastFor > 12 && !recentlyDown && this.qLevel < QUALITY.length - 1) {
      this.setQuality(this.qLevel + 1)
    }
  }

  private setQuality(level: number) {
    this.qLevel = level
    this.slowFor = 0
    this.fastFor = 0
    this.qCooldown = 2.5
    this.motes.setCount(QUALITY[level].motes)
    this.applySizes()
    this.dirty = true
  }

  private changed(a: Frame, b: Frame | null) {
    if (!b) return true
    return (
      Math.abs(a.s / b.s - 1) > 1e-6 ||
      Math.abs(a.cx - b.cx) * a.s > 0.01 ||
      Math.abs(a.cy - b.cy) * a.s > 0.01
    )
  }

  private emitStatus() {
    const level = this.main.level
    const magnitude = this.main.totalLogZoom() / Math.LN10
    const seed = this.main.rootSeed
    const trail = this.renderer.trailStepOf(seed, this.lives[1] ? this.activeLife : 0)
    const key = `${level}|${magnitude.toFixed(1)}|${seed}|${trail ? trail.step : '-'}`
    if (key === this.lastStatus) return
    this.lastStatus = key
    const branches = getFan(seed).n
    this.emit({ type: 'status', status: { level, magnitude, seed, branches, trail } })
  }

  private markManual() {
    this.manualUntil = performance.now() + IDLE_RESUME_MS
    this.autoActive = false
    this.travel = null
    this.emit({ type: 'interact' })
  }

  private zoomAt(f: Frame, mx: number, my: number, factor: number) {
    const { W, H } = this.view
    const wx = (mx - W / 2) / f.s + f.cx
    const wy = (my - H / 2) / f.s + f.cy
    f.s *= factor
    f.cx = wx - (mx - W / 2) / f.s
    f.cy = wy - (my - H / 2) / f.s
  }

  /**
   * Gently steered manual zoom: when zooming in, the point being magnified
   * moves slightly from the cursor towards the nearest node where the fractal
   * continues. So, without taking control from the viewer, the zoom tends to
   * land on a new decision and not in the void between two paths.
   */
  private steeredZoom(mx: number, my: number, factor: number) {
    let zx = mx
    let zy = my
    if (factor > 1) {
      const g = this.goal
      const { W, H } = this.view
      const wx = (mx - W / 2) / g.s + g.cx
      const wy = (my - H / 2) / g.s + g.cy
      const t = this.main.continuationNear(wx, wy)
      const tx = (t.x - g.cx) * g.s + W / 2
      const ty = (t.y - g.cy) * g.s + H / 2
      const dist = Math.hypot(tx - mx, ty - my)
      // The farther the node, the weaker the pull: never an abrupt jump.
      const w = ZOOM_STEER * Math.exp(-((dist / (0.55 * Math.min(W, H))) ** 2))
      zx = mx + (tx - mx) * w
      zy = my + (ty - my) * w
    }
    this.zoomAt(this.goal, zx, zy, factor)
    this.clampGoal()
  }

  /** There is no limit backwards: zooming out always reveals an earlier decision. */
  private clampGoal() {
    this.goal.s = Math.min(this.goal.s, this.view.s0 * 4e3)
  }
}

const OTHER_LIFE: Record<Lang, string> = { es: 'otra vida', en: 'another life' }

/** A name between the quotation marks of each language. */
function quoted(text: string, lang: Lang) {
  return lang === 'es' ? `«${text}»` : `“${text}”`
}
