import labyrinthSvg from './assets/labyrinth.svg?raw'
import { makeFoxingCanvas } from './paper'
import type { Theme } from './engine/palette'

/**
 * Flattened backdrop. The paper, its washes, the dusk tint, the labyrinth
 * watermark, the rust spots, the vignette and the crop marks are composed ONCE
 * into a single static image used as a CSS background.
 *
 * They used to be six full-screen layers (some animated) that the GPU had to
 * blend every frame; now there is one.
 *
 * It is composed on two levels to keep it cheap:
 *  - the BASE (paper, watermark, rust, vignette and marks) is drawn once per
 *    window size: rasterising the huge labyrinth SVG is the expensive part;
 *  - each dusk step only copies the base and adds two gradients.
 *
 * There are two papers. By day, aged paper whose dusk warms it up; by night,
 * the same page by candlelight, dark chestnut with the watermark in old gold,
 * and the cycle becomes moonlight: a cold glow that grows and fades with the zoom.
 */

/** What changes between day and night paper. */
interface Paper {
  base: string
  /** Two washes: the lit area and the shaded corner. */
  light: string
  shade: string
  watermark: string
  watermarkAlpha: number
  foxingAlpha: number
  vignette: string
  marks: string
  /** The cyclic light: warm dusk by day, moonlight by night. */
  glowA: [string, string]
  glowB: [string, string]
}

const PAPERS: Record<Theme, Paper> = {
  day: {
    base: '#f2ece0',
    light: 'rgba(248, 244, 234, 1)',
    shade: 'rgba(232, 220, 198, 1)',
    watermark: '#5a4127',
    watermarkAlpha: 0.09,
    foxingAlpha: 1,
    vignette: 'rgba(110, 82, 48, 0.16)',
    marks: 'rgba(30, 26, 22, 0.32)',
    glowA: ['rgba(236, 170, 92, 0.32)', 'rgba(236, 170, 92, 0)'],
    glowB: ['rgba(196, 120, 96, 0.18)', 'rgba(196, 120, 96, 0)'],
  },
  night: {
    base: '#15120e',
    light: 'rgba(42, 34, 26, 1)',
    shade: 'rgba(9, 7, 5, 1)',
    watermark: '#c9a46a',
    watermarkAlpha: 0.065,
    foxingAlpha: 0.45,
    vignette: 'rgba(0, 0, 0, 0.5)',
    marks: 'rgba(239, 228, 207, 0.24)',
    glowA: ['rgba(150, 172, 214, 0.2)', 'rgba(150, 172, 214, 0)'],
    glowB: ['rgba(96, 110, 156, 0.13)', 'rgba(96, 110, 156, 0)'],
  },
}

/** Dusk moves in steps: each step means recomposing the backdrop. */
export const DUSK_STEPS = 8
const DEBOUNCE_MS = 160
/** Quiet time before the other theme's paper is composed in advance. */
const SPARE_DELAY_MS = 1200

/** A base (paper, watermark, rust, vignette, marks) cached per theme and size. */
interface Base {
  canvas: HTMLCanvasElement
  W: number
  H: number
  r: number
}

/** Quiet time after a day / night change before anything is composed again. */
const AFTER_SWITCH_MS = 2000

/** A finished backdrop image and what it was composed for. */
interface Sheet {
  theme: Theme
  W: number
  H: number
  dusk: number
  url: string
}

/** The other theme's paper, ready to be shown. */
export interface PreparedPaper {
  /** CSS `background-image` value (empty if it could not be composed). */
  image: string
  show: () => void
}

export class Backdrop {
  /** The backdrop on screen. */
  private sheet: Sheet | null = null
  private bases: Partial<Record<Theme, Base>> = {}
  /** The other theme's, kept ready so switching is instant. */
  private spare: Sheet | null = null
  /** No composing before this time (ms): the day / night change is running. */
  private quietUntil = 0
  private spareTimer = 0
  private foxing: HTMLCanvasElement | null = null
  private watermarks: Partial<Record<Theme, HTMLImageElement>> = {}
  private theme: Theme
  private size = { W: 0, H: 0 }
  private duskStep = -1
  private timer = 0
  private disposed = false
  /** Resolved when both watermarks are loaded, and when a finished paper is on screen. */
  private loaded: Promise<unknown>
  private shown: Promise<void>
  private onShown: () => void = () => undefined

  constructor(
    private el: HTMLElement,
    theme: Theme = 'day',
  ) {
    this.theme = theme
    this.foxing = makeFoxingCanvas()
    this.shown = new Promise((r) => (this.onShown = r))
    const loads: Promise<void>[] = []
    // The watermark: the 1709 labyrinth as an image, in sepia ink by day and
    // old gold by night.
    for (const t of ['day', 'night'] as const) {
      const svg = labyrinthSvg
        .replace('stroke="currentColor"', `stroke="${PAPERS[t].watermark}"`)
        .replace('stroke-width="0.85"', 'stroke-width="1.1"')
      const img = new Image()
      loads.push(
        new Promise((resolve) => {
          img.onload = () => {
            this.watermarks[t] = img
            delete this.bases[t] // rebuild the base with the watermark
            if (t === this.theme) this.schedule(0)
            resolve()
          }
          img.onerror = () => resolve() // the paper does without it
        }),
      )
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
    }
    this.loaded = Promise.all(loads)
  }

  /**
   * Resolves once the finished paper is on screen and the other theme's is
   * ready too, so not even the first switch has to wait (the loading screen
   * covers this work).
   */
  async ready(): Promise<void> {
    await this.loaded
    await this.shown
    window.clearTimeout(this.spareTimer)
    if (!this.hasSpare()) await this.composeSpare()
  }

  /**
   * Prepares the other paper without showing it: composes and decodes it unless
   * it is already there. `show` puts it on screen at once, and the paper it
   * replaces becomes the spare: switching back and forth composes nothing.
   */
  async prepare(theme: Theme): Promise<PreparedPaper> {
    window.clearTimeout(this.spareTimer)
    // Ready in advance (perhaps some dusk steps behind: corrected afterwards).
    const next = this.theme !== theme && this.hasSpare() ? this.spare : await this.render(theme)
    return {
      image: next ? `url("${next.url}")` : '',
      show: () => {
        this.theme = theme
        this.quietUntil = performance.now() + AFTER_SWITCH_MS
        if (next) this.show(next)
        const { W, H } = this.size
        if (!next || next.dusk !== this.duskStep || next.W !== W || next.H !== H) this.schedule(0)
      },
    }
  }

  /** Requests a backdrop for this size and dusk step (0…DUSK_STEPS). */
  update(W: number, H: number, duskStep: number) {
    if (W === this.size.W && H === this.size.H && duskStep === this.duskStep) return
    const resized = W !== this.size.W || H !== this.size.H
    this.size = { W, H }
    this.duskStep = duskStep
    this.schedule(resized ? DEBOUNCE_MS : 0)
  }

  dispose() {
    this.disposed = true
    window.clearTimeout(this.timer)
    window.clearTimeout(this.spareTimer)
    if (this.sheet) URL.revokeObjectURL(this.sheet.url)
    if (this.spare) URL.revokeObjectURL(this.spare.url)
  }

  /**
   * Composes the other theme's backdrop in advance, once things are quiet, so
   * the day / night switch can show it at once. Skipped if it is already ready
   * for this size: one dusk step behind is not noticeable.
   */
  private scheduleSpare() {
    window.clearTimeout(this.spareTimer)
    if (this.hasSpare()) return
    this.spareTimer = window.setTimeout(() => {
      const idle = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
        .requestIdleCallback
      const run = () => void this.composeSpare()
      if (idle) idle(run, { timeout: 2000 })
      else run()
    }, SPARE_DELAY_MS)
  }

  private get other(): Theme {
    return this.theme === 'night' ? 'day' : 'night'
  }

  /** Whether the other theme's backdrop is ready for this size. */
  private hasSpare(): boolean {
    const s = this.spare
    return !!s && s.theme === this.other && s.W === this.size.W && s.H === this.size.H
  }

  private async composeSpare(): Promise<void> {
    const sheet = await this.render(this.other)
    if (!sheet) return
    if (this.disposed || this.theme === sheet.theme) return URL.revokeObjectURL(sheet.url)
    if (this.spare) URL.revokeObjectURL(this.spare.url)
    this.spare = sheet
  }

  private schedule(delay: number) {
    window.clearTimeout(this.timer)
    const wait = Math.max(delay, this.quietUntil - performance.now())
    this.timer = window.setTimeout(() => this.compose(), wait)
  }

  private compose() {
    void this.render(this.theme).then((sheet) => {
      if (!sheet) return
      // A later request (another theme) already replaced this one.
      if (sheet.theme !== this.theme || this.disposed) return URL.revokeObjectURL(sheet.url)
      this.show(sheet)
    })
  }

  /** Puts a composed backdrop on screen; the previous one is kept as the spare or released. */
  private show(sheet: Sheet) {
    if (this.disposed) return URL.revokeObjectURL(sheet.url)
    const old = this.sheet
    if (this.spare === sheet) this.spare = null
    this.sheet = sheet
    this.el.style.backgroundImage = `url("${sheet.url}")`
    let unused = old
    if (old && old.theme !== sheet.theme) {
      unused = this.spare
      this.spare = old
    }
    // Released once the new one is in place.
    if (unused) {
      const { url } = unused
      window.setTimeout(() => URL.revokeObjectURL(url), 2000)
    }
    if (this.watermarks[this.theme]) this.onShown()
    this.scheduleSpare()
  }

  /** Composes the backdrop of a theme at the current size and dusk step; resolves with its decoded image. */
  private render(theme: Theme): Promise<Sheet | null> {
    const { W, H } = this.size
    const step = this.duskStep
    if (this.disposed || W < 2 || H < 2) return Promise.resolve(null)
    // The backdrop is soft: the screen's resolution (max. 1.5×) is enough.
    const r = Math.min(1.5, window.devicePixelRatio || 1)
    let base = this.bases[theme]
    if (!base || base.W !== W || base.H !== H || base.r !== r) {
      const canvas = this.buildBase(W, H, r, PAPERS[theme], this.watermarks[theme] ?? null)
      if (!canvas) return Promise.resolve(null)
      base = { canvas, W, H, r }
      this.bases[theme] = base
    }
    const paper = PAPERS[theme]

    const c = document.createElement('canvas')
    c.width = base.canvas.width
    c.height = base.canvas.height
    const g = c.getContext('2d')
    if (!g) return Promise.resolve(null)
    g.drawImage(base.canvas, 0, 0)

    // Dusk (or moonlight): a tint whose strength depends on the step.
    const dusk = (step / DUSK_STEPS) * 0.6
    if (dusk > 0.01) {
      g.scale(r, r)
      g.globalAlpha = dusk
      radial(g, W * 0.7, H * 0.15, Math.max(W, H) * 0.7, ...paper.glowA)
      radial(g, W * 0.2, H * 1.0, Math.max(W, H) * 0.9, ...paper.glowB)
      g.globalAlpha = 1
    }

    return new Promise((resolve) => {
      // JPEG: the backdrop is soft and opaque, and it encodes several times faster than PNG.
      c.toBlob((blob) => {
        if (!blob || this.disposed) return resolve(null)
        const url = URL.createObjectURL(blob)
        // Decode before showing: if an undecoded image is set, the browser
        // shows the plain background for an instant (a flash).
        const img = new Image()
        img.src = url
        img
          .decode()
          .catch(() => undefined)
          .then(() => resolve({ theme, W, H, dusk: step, url }))
      }, 'image/jpeg', 0.92)
    })
  }

  /** The fixed part of the backdrop: it only changes with the window size. */
  private buildBase(
    W: number,
    H: number,
    r: number,
    paper: Paper,
    watermark: HTMLImageElement | null,
  ): HTMLCanvasElement | null {
    const c = document.createElement('canvas')
    c.width = Math.round(W * r)
    c.height = Math.round(H * r)
    const g = c.getContext('2d')
    if (!g) return null
    g.scale(r, r)

    // Paper: base and two washes (by night, the candle's pool of light).
    g.fillStyle = paper.base
    g.fillRect(0, 0, W, H)
    radial(g, W * 0.3, H * 0.25, Math.max(W, H) * 0.75, paper.light, transparent(paper.light))
    radial(g, W * 0.85, H * 0.9, Math.max(W, H) * 0.65, paper.shade, transparent(paper.shade))

    // Watermark: huge, barely rotated and almost invisible, like a filigree.
    if (watermark) {
      const ww = Math.max(W * 1.3, H * 2)
      const wh = ww * (watermark.naturalHeight / watermark.naturalWidth || 0.576)
      g.save()
      g.globalAlpha = paper.watermarkAlpha
      g.translate(W / 2, H / 2)
      g.rotate((-4 * Math.PI) / 180)
      g.drawImage(watermark, -ww / 2, -wh / 2, ww, wh)
      g.restore()
    }

    // Rust at the edges.
    if (this.foxing) {
      g.globalAlpha = paper.foxingAlpha
      g.drawImage(this.foxing, 0, 0, W, H)
      g.globalAlpha = 1
    }

    // Vignette: the paper edges, more toasted.
    const vr = Math.hypot(W, H) / 2
    const vg = g.createRadialGradient(W / 2, H * 0.48, vr * 0.52, W / 2, H * 0.48, vr)
    vg.addColorStop(0, transparent(paper.vignette))
    vg.addColorStop(1, paper.vignette)
    g.fillStyle = vg
    g.fillRect(0, 0, W, H)

    // Crop marks in the corners, as on a printed plate.
    g.strokeStyle = paper.marks
    g.lineWidth = 1
    const m = 14.5
    const L = 18
    g.beginPath()
    for (const [x, y, sx, sy] of [
      [m, m, 1, 1],
      [W - m, m, -1, 1],
      [m, H - m, 1, -1],
      [W - m, H - m, -1, -1],
    ]) {
      g.moveTo(x, y)
      g.lineTo(x + L * sx, y)
      g.moveTo(x, y)
      g.lineTo(x, y + L * sy)
    }
    g.stroke()
    return c
  }
}

function radial(g: CanvasRenderingContext2D, x: number, y: number, r: number, from: string, to: string) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, from)
  grad.addColorStop(1, to)
  g.fillStyle = grad
  g.fillRect(0, 0, g.canvas.width, g.canvas.height)
}

/** The same colour with zero opacity (gradients fade to it, not to black). */
function transparent(rgba: string): string {
  return rgba.replace(/,\s*[\d.]+\)$/, ', 0)')
}
