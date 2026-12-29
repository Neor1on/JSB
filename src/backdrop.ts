import labyrinthSvg from './assets/labyrinth.svg?raw'
import { makeFoxingCanvas } from './paper'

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
 */

/** Dusk moves in steps: each step means recomposing the backdrop. */
export const DUSK_STEPS = 8
const DEBOUNCE_MS = 160

export class Backdrop {
  private url: string | null = null
  private base: HTMLCanvasElement | null = null
  private baseSize = { W: 0, H: 0, r: 0 }
  private foxing: HTMLCanvasElement | null = null
  private watermark: HTMLImageElement | null = null
  private size = { W: 0, H: 0 }
  private duskStep = -1
  private timer = 0
  private disposed = false

  constructor(private el: HTMLElement) {
    this.foxing = makeFoxingCanvas()
    // The watermark: the 1709 labyrinth as an image, in sepia ink.
    const svg = labyrinthSvg
      .replace('stroke="currentColor"', 'stroke="#5a4127"')
      .replace('stroke-width="0.85"', 'stroke-width="1.1"')
    const img = new Image()
    img.onload = () => {
      this.watermark = img
      this.base = null // rebuild the base with the watermark
      this.schedule(0)
    }
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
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
    if (this.url) URL.revokeObjectURL(this.url)
  }

  private schedule(delay: number) {
    window.clearTimeout(this.timer)
    this.timer = window.setTimeout(() => this.compose(), delay)
  }

  private compose() {
    const { W, H } = this.size
    if (this.disposed || W < 2 || H < 2) return
    // The backdrop is soft: the screen's resolution (max. 1.5×) is enough.
    const r = Math.min(1.5, window.devicePixelRatio || 1)
    if (!this.base || this.baseSize.W !== W || this.baseSize.H !== H || this.baseSize.r !== r) {
      this.base = this.buildBase(W, H, r)
      this.baseSize = { W, H, r }
    }
    if (!this.base) return

    const c = document.createElement('canvas')
    c.width = this.base.width
    c.height = this.base.height
    const g = c.getContext('2d')
    if (!g) return
    g.drawImage(this.base, 0, 0)

    // Dusk: a warm tint whose strength depends on the step.
    const dusk = (this.duskStep / DUSK_STEPS) * 0.6
    if (dusk > 0.01) {
      g.scale(r, r)
      g.globalAlpha = dusk
      radial(g, W * 0.7, H * 0.15, Math.max(W, H) * 0.7, 'rgba(236, 170, 92, 0.32)', 'rgba(236, 170, 92, 0)')
      radial(g, W * 0.2, H * 1.0, Math.max(W, H) * 0.9, 'rgba(196, 120, 96, 0.18)', 'rgba(196, 120, 96, 0)')
      g.globalAlpha = 1
    }

    c.toBlob((blob) => {
      if (!blob || this.disposed) return
      const url = URL.createObjectURL(blob)
      // Decode before swapping: if an undecoded image is set, the browser
      // shows the plain background for an instant (a flash).
      const img = new Image()
      img.src = url
      img
        .decode()
        .catch(() => undefined)
        .then(() => {
          if (this.disposed) return URL.revokeObjectURL(url)
          const old = this.url
          this.url = url
          this.el.style.backgroundImage = `url("${url}")`
          // Release the previous image once the new one is in place.
          if (old) window.setTimeout(() => URL.revokeObjectURL(old), 1000)
        })
    }, 'image/png')
  }

  /** The fixed part of the backdrop: it only changes with the window size. */
  private buildBase(W: number, H: number, r: number): HTMLCanvasElement | null {
    const c = document.createElement('canvas')
    c.width = Math.round(W * r)
    c.height = Math.round(H * r)
    const g = c.getContext('2d')
    if (!g) return null
    g.scale(r, r)

    // Paper: base and two warm washes.
    g.fillStyle = '#f2ece0'
    g.fillRect(0, 0, W, H)
    radial(g, W * 0.3, H * 0.25, Math.max(W, H) * 0.75, 'rgba(248, 244, 234, 1)', 'rgba(248, 244, 234, 0)')
    radial(g, W * 0.85, H * 0.9, Math.max(W, H) * 0.65, 'rgba(232, 220, 198, 1)', 'rgba(232, 220, 198, 0)')

    // Watermark: huge, barely rotated and almost invisible, like a filigree.
    if (this.watermark) {
      const ww = Math.max(W * 1.3, H * 2)
      const wh = ww * (this.watermark.naturalHeight / this.watermark.naturalWidth || 0.576)
      g.save()
      g.globalAlpha = 0.09
      g.translate(W / 2, H / 2)
      g.rotate((-4 * Math.PI) / 180)
      g.drawImage(this.watermark, -ww / 2, -wh / 2, ww, wh)
      g.restore()
    }

    // Rust at the edges.
    if (this.foxing) g.drawImage(this.foxing, 0, 0, W, H)

    // Vignette: the paper edges, more toasted.
    const vr = Math.hypot(W, H) / 2
    const vg = g.createRadialGradient(W / 2, H * 0.48, vr * 0.52, W / 2, H * 0.48, vr)
    vg.addColorStop(0, 'rgba(110, 82, 48, 0)')
    vg.addColorStop(1, 'rgba(110, 82, 48, 0.16)')
    g.fillStyle = vg
    g.fillRect(0, 0, W, H)

    // Crop marks in the corners, as on a printed plate.
    g.strokeStyle = 'rgba(30, 26, 22, 0.32)'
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
