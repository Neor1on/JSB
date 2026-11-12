import labyrinthSvg from './assets/labyrinth.svg?raw'
import { makeFoxingCanvas } from './paper'

/**
 * Fondo aplanado. El papel, sus aguadas, el tinte del atardecer, la marca de
 * agua del laberinto, las manchas de óxido, la viñeta y las marcas de corte se
 * componen UNA vez en una sola imagen estática que se usa como fondo CSS.
 *
 * Antes eran seis capas a pantalla completa (algunas animadas) que la GPU tenía
 * que mezclar en cada cuadro; ahora es una sola.
 *
 * Se compone en dos niveles para que sea barato:
 *  - la BASE (papel, marca de agua, óxido, viñeta y marcas) se dibuja una vez por
 *    tamaño de ventana: rasterizar el SVG gigante del laberinto es lo caro;
 *  - cada escalón del atardecer solo copia la base y le suma dos degradados.
 */

/** El atardecer avanza en escalones: cada escalón implica recomponer el fondo. */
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
    // La marca de agua: el laberinto de 1709 como imagen, en tinta sepia.
    const svg = labyrinthSvg
      .replace('stroke="currentColor"', 'stroke="#5a4127"')
      .replace('stroke-width="0.85"', 'stroke-width="1.1"')
    const img = new Image()
    img.onload = () => {
      this.watermark = img
      this.base = null // rehacer la base con la marca de agua
      this.schedule(0)
    }
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  }

  /** Pide un fondo para este tamaño y este escalón de atardecer (0…DUSK_STEPS). */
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
    // El fondo es suave: con la resolución de la pantalla (máx. 1,5×) alcanza.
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

    // Atardecer: un tinte cálido cuya intensidad depende del escalón.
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
      // Decodificar antes de cambiar: si se pone una imagen sin decodificar, el
      // navegador muestra un instante el fondo liso (un destello).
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
          // Liberar la imagen anterior cuando la nueva ya está puesta.
          if (old) window.setTimeout(() => URL.revokeObjectURL(old), 1000)
        })
    }, 'image/png')
  }

  /** La parte fija del fondo: solo cambia con el tamaño de la ventana. */
  private buildBase(W: number, H: number, r: number): HTMLCanvasElement | null {
    const c = document.createElement('canvas')
    c.width = Math.round(W * r)
    c.height = Math.round(H * r)
    const g = c.getContext('2d')
    if (!g) return null
    g.scale(r, r)

    // Papel: base y dos aguadas tibias.
    g.fillStyle = '#f2ece0'
    g.fillRect(0, 0, W, H)
    radial(g, W * 0.3, H * 0.25, Math.max(W, H) * 0.75, 'rgba(248, 244, 234, 1)', 'rgba(248, 244, 234, 0)')
    radial(g, W * 0.85, H * 0.9, Math.max(W, H) * 0.65, 'rgba(232, 220, 198, 1)', 'rgba(232, 220, 198, 0)')

    // Marca de agua: enorme, apenas girada y casi invisible, como una filigrana.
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

    // Óxido en los bordes.
    if (this.foxing) g.drawImage(this.foxing, 0, 0, W, H)

    // Viñeta: los bordes del papel, más tostados.
    const vr = Math.hypot(W, H) / 2
    const vg = g.createRadialGradient(W / 2, H * 0.48, vr * 0.52, W / 2, H * 0.48, vr)
    vg.addColorStop(0, 'rgba(110, 82, 48, 0)')
    vg.addColorStop(1, 'rgba(110, 82, 48, 0.16)')
    g.fillStyle = vg
    g.fillRect(0, 0, W, H)

    // Marcas de corte en las esquinas, como en una lámina impresa.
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
