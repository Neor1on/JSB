import { FAN_BOUNDS, beginFrame, childSeedOf, tryGetFan, type Fan, type FanPath } from './fan'
import { smoothstep } from './random'

/** Contexto 2D de un lienzo común o de un OffscreenCanvas (dentro de un Worker). */
export type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
type AnyCanvas = HTMLCanvasElement | OffscreenCanvas

/** Crea un lienzo auxiliar: OffscreenCanvas si existe (en un Worker es la única opción). */
export function makeCanvas(w: number, h: number): AnyCanvas {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

export interface Viewport {
  W: number
  H: number
  dpr: number
}

export interface DrawBase {
  seed: number
  /** Posición en pantalla (px CSS) del nodo de entrada del abanico base. */
  ox: number
  oy: number
  /** Altura en pantalla (px CSS) del abanico base. */
  S: number
  /** Decisiones ya cruzadas: qué sendero se tomó y cuánta tinta conservan los otros. */
  chain?: Array<{ seed: number; index: number; fade: number }>
  /** Nivel (decisiones desde el presente) del abanico base: elige la etapa de la vida de los textos. */
  level?: number
}

/** Límites de detalle por cuadro, que ajusta el control de calidad. */
export interface DetailBudget {
  /** Máximo de senderos dibujados por cuadro. */
  paths: number
  /** Tamaño mínimo (px) de un abanico para dibujarlo. */
  minFan: number
  /** Abanicos nuevos que se pueden generar en este cuadro. */
  newFans: number
}

/** Aspecto de un jardín: el principal o el fantasma del fondo. */
export interface InkStyle {
  far: [number, number, number]
  near: [number, number, number]
  /** Multiplicador del grosor del trazo. */
  width: number
  labels: boolean
}

export const MAIN_INK: InkStyle = { far: [132, 110, 84], near: [30, 26, 22], width: 1, labels: true }

/**
 * El sendero de una vida: una decisión por etapa. El primero se dibuja en
 * tinta roja, como la rubricación de los manuscritos; el segundo (otro nombre
 * o una vida alternativa), en azul de tinta ferrogálica.
 */
export interface Trail {
  /** El nombre, tal como se va a mostrar. */
  label: string
  color: string
  /** Para cada decisión del sendero (por semilla): su número y la rama tomada. */
  steps: Map<number, { step: number; index: number }>
  /** Semilla de la decisión de destino. */
  dest: number
  total: number
}

/** Opciones de una decisión de los senderos marcados: cada una sobre su rama. */
export type TrailOptions = Map<number, { index: number; text: string }[]>

/** Tinta roja de rubricación para el primer sendero. */
export const RUBRIC = 'rgb(168, 58, 34)'
/** Azul de tinta ferrogálica para el segundo. */
export const IRON_GALL = 'rgb(46, 74, 112)'
const TRAIL_FONT = 'italic 13.5px "EB Garamond", Georgia, serif'
const TRAIL_WIDTH = 1.7

interface Label {
  text: string
  x: number
  y: number
  a: number
  color?: string
  align?: CanvasTextAlign
}

interface QueueItem {
  seed: number
  ox: number
  oy: number
  S: number
  alpha: number
  /** Nivel de la decisión respecto del presente. */
  level: number
}

const MARGIN = 24
const LABEL_FONT = 'italic 14px "EB Garamond", Georgia, serif'
const MAX_LABELS = 3
/** Por encima de este tamaño (px), una curva se recorta a la pantalla antes de trazarla. */
const CLIP_EXTENT = 2400
const TONES = 32
/** Grosor relativo de cada tramo: el pincel nace grueso en el nodo y se afina. */
const TAPER = [1.75, 1.35, 1.0, 0.68]

/**
 * Pasadas de pincel. En los abanicos grandes, cuatro trazos (uno por tramo, cada
 * uno más fino): el pincel que se afina. En los medianos, un solo trazo con el
 * grosor promedio: a ese tamaño la diferencia no se ve y cuesta cuatro veces menos.
 */
interface Pass {
  width: number
  segs: readonly number[]
}
const TAPER_PASSES: readonly Pass[] = TAPER.map((width, i) => ({ width, segs: [i] }))
const SIMPLE_PASSES: readonly Pass[] = [{ width: 1.18, segs: [0, 1, 2, 3] }]
/** Desde este tamaño (px) se usa el pincel completo de cuatro grosores. */
const FULL_BRUSH_PX = 180

/**
 * Sellos: un abanico chico se dibuja una sola vez como imagen y después se
 * estampa con drawImage, que es mucho más barato que trazar sus ~30 curvas en
 * cada cuadro. Se guarda uno por abanico y por «escalón» de tamaño (cada 16 %),
 * con su geometría real, así que no hay saltos al pasar de sello a trazo.
 */
const SPRITE_MAX_PX = 64
const SPRITE_STEP = Math.log(1.16)
const SPRITE_LIMIT = 500
/** Sellos nuevos por cuadro: el resto se traza normal y se sella en cuadros siguientes. */
const SPRITES_PER_FRAME = 36
const SPRITE_PAD = 3

interface Sprite {
  canvas: AnyCanvas
  /** Tamaño nominal del abanico sellado (px CSS). */
  S: number
  /** Posición del nodo dentro del sello y tamaño del sello (px CSS). */
  ax: number
  ay: number
  w: number
  h: number
}

/** Umbral de aparición de cada sendero según su rango y el tamaño del abanico en pantalla. */
function rankAlpha(rank: number, h: number): number {
  const k = rank + 1
  return smoothstep(2.1 * k, 3.8 * k, h)
}

/**
 * Dibuja el jardín de lo más grande a lo más chico (recorrido en anchura) hasta
 * agotar el presupuesto del cuadro. Así, si el equipo no da abasto, lo que se
 * pierde es el detalle diminuto del fondo y nunca la estructura principal.
 */
export class GardenRenderer {
  private labels: Label[] = []
  private alphas = new Float32Array(48)
  private queue: QueueItem[] = []
  private tones: string[]
  private vp: Viewport = { W: 0, H: 0, dpr: 1 }
  private chain: NonNullable<DrawBase['chain']> = []
  private trails: Trail[] = []
  private trailOptions: TrailOptions = new Map()
  private trailLabels: Label[] = []
  private sprites = new Map<number, Sprite>()
  private spritePool: AnyCanvas[] = []
  private spriteDpr = 0
  private spriteBudget = 0
  /**
   * Frase de una decisión según su semilla y su nivel (la base de textos de la
   * vida). Si no se define, se usan los fragmentos fijos.
   */
  fragmentFor: ((seed: number, level: number) => string) | null = null
  /** Sellos para abanicos chicos (en WebGL no hacen falta: la GPU dibuja todo). */
  useSprites = true
  /** Nivel del abanico que se está dibujando (lo hereda cada hijo, +1). */
  private curLevel = 0
  /** Diagnóstico del último cuadro. */
  stats = { fans: 0, paths: 0, skipped: 0, stamped: 0, sprites: 0 }
  /** Quedaron abanicos por generar: hay que volver a dibujar el próximo cuadro. */
  pending = false

  constructor(
    private ctx: Ctx2D,
    private style: InkStyle = MAIN_INK,
    private fragments: readonly string[] = [],
  ) {
    // La tinta se aclara con la distancia: paleta precalculada de lejos a cerca.
    this.tones = Array.from({ length: TONES }, (_, i) => {
      const t = i / (TONES - 1)
      const c = style.far.map((f, j) => Math.round(f + (style.near[j] - f) * t))
      return `rgb(${c[0]}, ${c[1]}, ${c[2]})`
    })
  }

  setTrails(trails: Trail[], options: TrailOptions) {
    this.trails = trails
    this.trailOptions = options
  }

  /** Si la decisión pertenece a algún sendero marcado (o es su destino). */
  private onTrail(seed: number) {
    return this.trails.some((t) => t.steps.has(seed) || t.dest === seed)
  }

  /** Si la decisión pertenece al sendero `which`: su paso (1…total), o null. */
  trailStepOf(seed: number, which = 0): { step: number; total: number; dest: boolean } | null {
    const t = this.trails[which]
    if (!t) return null
    if (t.dest === seed) return { step: t.total, total: t.total, dest: true }
    const st = t.steps.get(seed)
    return st ? { step: st.step, total: t.total, dest: false } : null
  }

  render(vp: Viewport, base: DrawBase, budget: DetailBudget) {
    const { ctx } = this
    this.vp = vp
    this.labels.length = 0
    this.trailLabels.length = 0
    this.stats.fans = 0
    this.stats.paths = 0
    this.stats.skipped = 0
    this.stats.stamped = 0
    this.pending = false
    this.chain = base.chain ?? []
    this.spriteBudget = SPRITES_PER_FRAME
    if (vp.dpr !== this.spriteDpr) {
      // Otra resolución: los sellos viejos se verían borrosos o enormes.
      for (const sp of this.sprites.values()) this.spritePool.push(sp.canvas)
      this.sprites.clear()
      this.spriteDpr = vp.dpr
    }

    ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0)
    ctx.clearRect(0, 0, vp.W, vp.H)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    const q = this.queue
    let tail = 0
    const push = (seed: number, ox: number, oy: number, S: number, alpha: number) => {
      const item = q[tail] ?? (q[tail] = { seed: 0, ox: 0, oy: 0, S: 0, alpha: 0, level: 0 })
      item.seed = seed
      item.ox = ox
      item.oy = oy
      item.S = S
      item.alpha = alpha
      item.level = this.curLevel + 1
      tail++
    }

    beginFrame(budget.newFans)
    this.curLevel = (base.level ?? 0) - 1
    push(base.seed, base.ox, base.oy, base.S, 1)
    let remaining = budget.paths
    for (let head = 0; head < tail; head++) {
      if (remaining <= 0) {
        this.stats.skipped = tail - head
        break
      }
      const it = q[head]
      this.curLevel = it.level
      remaining -= this.drawFan(it.seed, it.ox, it.oy, it.S, it.alpha, budget.minFan, push)
    }

    this.drawLabels()
    ctx.globalAlpha = 1
    this.stats.sprites = this.sprites.size
  }

  /** Dibuja un abanico, encola sus hijos visibles y devuelve cuántos senderos trazó. */
  private drawFan(
    seed: number,
    ox: number,
    oy: number,
    S: number,
    alphaMul: number,
    minFan: number,
    push: (seed: number, ox: number, oy: number, S: number, alpha: number) => void,
  ): number {
    // Los abanicos diminutos se dibujan algo ampliados para que se lean como
    // pinceles; la ampliación desaparece de forma continua al acercarse.
    S *= 1 + 0.85 * (1 - smoothstep(6, 48, S))
    const h = S
    if (h < minFan || alphaMul < 0.01) return 0
    const { W, H } = this.vp
    if (
      ox + FAN_BOUNDS.left * S > W + MARGIN ||
      ox + FAN_BOUNDS.right * S < -MARGIN ||
      oy + FAN_BOUNDS.half * S < -MARGIN ||
      oy - FAN_BOUNDS.half * S > H + MARGIN
    ) {
      return 0
    }

    const fan = tryGetFan(seed)
    if (!fan) {
      this.pending = true
      return 0
    }
    const { ctx } = this
    this.stats.fans++

    const fanAlpha = smoothstep(minFan, minFan + 7, h) * alphaMul * 0.95
    const near = Math.sqrt(smoothstep(2, 320, h))
    ctx.strokeStyle = this.tones[Math.round(near * (TONES - 1))]
    const lw = (0.7 + 0.45 * near) * this.style.width

    const alphas = this.alphas
    const bandHalf = fan.spacing * S * 0.6
    let full = 0
    let drawn = 0
    for (const p of fan.paths) {
      let a = rankAlpha(p.rank, h)
      if (a > 0 && !this.pathVisible(oy, p.y * S, bandHalf)) a = -1
      alphas[p.index] = a
      if (a >= 0.999) full++
      if (a > 0) drawn++
    }

    // Si esta decisión ya se cruzó, el sendero tomado conserva su tinta y los
    // demás se destiñen (y con ellos, todo lo que crece a partir de ellos).
    let chosen = -1
    let dim = 1
    for (const c of this.chain) {
      if (c.seed === seed) {
        chosen = c.index
        dim = c.fade
        break
      }
    }
    const pathDim = (i: number) => (i === chosen || chosen < 0 ? 1 : dim)

    // Abanico chico y sin marcas especiales: se estampa su sello.
    if (
      this.useSprites &&
      h < SPRITE_MAX_PX &&
      chosen < 0 &&
      !this.onTrail(seed) &&
      this.stamp(seed, fan, ox, oy, h, fanAlpha)
    ) {
      for (const p of fan.paths) {
        const a = alphas[p.index]
        if (a <= 0.02) continue
        const cy = oy + p.y1 * S
        if (cy + bandHalf < -MARGIN || cy - bandHalf > H + MARGIN) continue
        push(childSeedOf(seed, p.index), ox + p.x1 * S, cy, S * p.childScale, alphaMul * a)
      }
      this.stats.stamped++
      this.stats.paths += drawn
      return 1
    }
    const passes = h < FULL_BRUSH_PX ? SIMPLE_PASSES : TAPER_PASSES

    // ¿Esta decisión pertenece a un sendero marcado? Su rama tomada va en color y
    // se dibuja aunque el abanico sea diminuto: el hilo se sigue desde lejos.
    const marks: { index: number; color: string }[] = []
    for (const t of this.trails) {
      const st = t.steps.get(seed)
      if (st) marks.push({ index: st.index, color: t.color })
    }
    const isMarked = (i: number) => marks.some((m) => m.index === i)
    for (const m of marks) {
      if (alphas[m.index] < 1 && this.pathVisible(oy, fan.paths[m.index].y * S, bandHalf)) {
        if (alphas[m.index] <= 0) drawn++
        alphas[m.index] = 1
      }
    }

    // Senderos totalmente visibles: un trazo por grosor y por abanico.
    if (full > 0) {
      ctx.globalAlpha = fanAlpha * dim
      for (const pass of passes) {
        ctx.lineWidth = lw * pass.width
        ctx.beginPath()
        for (const p of fan.paths) {
          if (alphas[p.index] >= 0.999 && p.index !== chosen && !isMarked(p.index)) {
            for (const sg of pass.segs) this.traceSegment(p, sg, ox, oy, S)
          }
        }
        ctx.stroke()
      }
    }

    // El sendero tomado y los que están apareciendo: cada uno con su opacidad.
    for (const p of fan.paths) {
      const a = alphas[p.index]
      if (a <= 0 || isMarked(p.index) || (a >= 0.999 && p.index !== chosen)) continue
      ctx.globalAlpha = fanAlpha * Math.min(1, a) * pathDim(p.index)
      for (const pass of passes) {
        ctx.lineWidth = lw * pass.width
        ctx.beginPath()
        for (const sg of pass.segs) this.traceSegment(p, sg, ox, oy, S)
        ctx.stroke()
      }
    }

    // Los senderos marcados, en su tinta y algo más gruesos. Si los dos toman la
    // misma rama, el segundo va debajo, más ancho: se ve como un filete azul a
    // los lados del rojo.
    if (marks.length > 0) {
      const tone = ctx.strokeStyle
      ctx.globalAlpha = Math.min(1, smoothstep(minFan, minFan + 4, h) * 1.2) * 0.95
      const shared = marks.length === 2 && marks[0].index === marks[1].index
      for (let k = marks.length - 1; k >= 0; k--) {
        const m = marks[k]
        const wide = shared && k === 1 ? 2.1 : 1
        ctx.strokeStyle = m.color
        for (let s = 0; s < TAPER.length; s++) {
          ctx.lineWidth = Math.max(0.9, lw * TAPER[s] * TRAIL_WIDTH) * wide
          ctx.beginPath()
          this.traceSegment(fan.paths[m.index], s, ox, oy, S)
          ctx.stroke()
        }
      }
      ctx.strokeStyle = tone
    }
    if (this.onTrail(seed)) this.markTrailNode(seed, fan, ox, oy, S)

    // Mancha de tinta donde nace la decisión, como si el pincel se apoyara.
    if (h > 22 && ox > -MARGIN && ox < W + MARGIN && oy > -MARGIN && oy < H + MARGIN) {
      const r = lw * TAPER[0] * 0.95 + Math.min(4.5, h * 0.005)
      const rot = ((seed & 255) / 255) * Math.PI
      const aspect = 0.62 + (((seed >>> 8) & 255) / 255) * 0.4
      ctx.globalAlpha = fanAlpha * 0.9
      ctx.fillStyle = ctx.strokeStyle
      ctx.beginPath()
      ctx.ellipse(ox + r * 0.35, oy, r * 1.35, r * aspect, rot, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalAlpha = fanAlpha * 0.55
      ctx.beginPath()
      ctx.arc(ox - r * 0.55, oy + r * (aspect - 0.8), r * 0.5, 0, Math.PI * 2)
      ctx.fill()
    }

    if (this.style.labels) this.collectLabel(fan, ox, oy, S, alphaMul)

    // Cada sendero desemboca en un abanico igual al primero, más pequeño.
    for (const p of fan.paths) {
      const a = alphas[p.index]
      if (a <= 0.02) continue
      const cy = oy + p.y1 * S
      if (cy + bandHalf < -MARGIN || cy - bandHalf > H + MARGIN) continue
      push(
        childSeedOf(seed, p.index),
        ox + p.x1 * S,
        cy,
        S * p.childScale,
        isMarked(p.index) ? Math.max(alphaMul, 0.9) : alphaMul * a * pathDim(p.index),
      )
    }

    this.stats.paths += drawn
    return drawn
  }

  /**
   * Estampa el sello del abanico (creándolo si hace falta y queda presupuesto).
   * Devuelve false si no pudo: entonces el abanico se traza de la forma normal.
   */
  private stamp(seed: number, fan: Fan, ox: number, oy: number, h: number, alpha: number): boolean {
    const step = Math.round(Math.log(h) / SPRITE_STEP)
    const key = seed * 128 + (step & 127)
    let sp = this.sprites.get(key)
    if (sp) {
      // Uso reciente: al final del Map (los primeros son los más viejos).
      this.sprites.delete(key)
      this.sprites.set(key, sp)
    } else {
      if (this.spriteBudget <= 0) return false
      this.spriteBudget--
      sp = this.makeSprite(seed, fan, Math.exp(step * SPRITE_STEP))
      this.sprites.set(key, sp)
      if (this.sprites.size > SPRITE_LIMIT) {
        const oldest = this.sprites.keys().next().value!
        this.spritePool.push(this.sprites.get(oldest)!.canvas)
        this.sprites.delete(oldest)
      }
    }
    const k = h / sp.S
    this.ctx.globalAlpha = alpha
    this.ctx.drawImage(sp.canvas, ox - sp.ax * k, oy - sp.ay * k, sp.w * k, sp.h * k)
    return true
  }

  /** Dibuja un abanico una vez, a tamaño nominal, en un lienzo propio. */
  private makeSprite(seed: number, fan: Fan, S: number): Sprite {
    const dpr = this.spriteDpr || 1
    const ax = SPRITE_PAD
    const ay = FAN_BOUNDS.half * S + SPRITE_PAD
    const w = 1.16 * S + SPRITE_PAD * 2
    const hh = 2 * FAN_BOUNDS.half * S + SPRITE_PAD * 2
    const pw = Math.ceil(w * dpr)
    const ph = Math.ceil(hh * dpr)
    const canvas = this.spritePool.pop() ?? makeCanvas(pw, ph)
    canvas.width = pw // reasignar el tamaño también lo limpia
    canvas.height = ph
    const c = canvas.getContext('2d') as Ctx2D
    c.setTransform(dpr, 0, 0, dpr, ax * dpr, ay * dpr)
    c.lineCap = 'round'
    c.lineJoin = 'round'

    const near = Math.sqrt(smoothstep(2, 320, S))
    const tone = this.tones[Math.round(near * (TONES - 1))]
    const lw = (0.7 + 0.45 * near) * this.style.width
    c.strokeStyle = tone
    c.lineWidth = lw * SIMPLE_PASSES[0].width
    for (const p of fan.paths) {
      const a = rankAlpha(p.rank, S)
      if (a <= 0) continue
      c.globalAlpha = Math.min(1, a)
      c.beginPath()
      c.moveTo(0, 0)
      const g = p.seg
      for (let sg = 0; sg < 4; sg++) {
        const i = sg * 6
        c.bezierCurveTo(g[i] * S, g[i + 1] * S, g[i + 2] * S, g[i + 3] * S, g[i + 4] * S, g[i + 5] * S)
      }
      c.stroke()
    }
    if (S > 22) {
      // La mancha de tinta del nodo, igual que en el trazo directo.
      const r = lw * TAPER[0] * 0.95 + Math.min(4.5, S * 0.005)
      const rot = ((seed & 255) / 255) * Math.PI
      const aspect = 0.62 + (((seed >>> 8) & 255) / 255) * 0.4
      c.fillStyle = tone
      c.globalAlpha = 0.9
      c.beginPath()
      c.ellipse(r * 0.35, 0, r * 1.35, r * aspect, rot, 0, Math.PI * 2)
      c.fill()
    }
    return { canvas, S, ax, ay, w, h: hh }
  }

  /** La curva en S recorre desde el nodo hasta su altura: se ve si cualquier tramo entra en pantalla. */
  private pathVisible(oy: number, dy: number, half: number): boolean {
    const top = oy + Math.min(0, dy) - half
    const bottom = oy + Math.max(0, dy) + half
    return bottom >= -MARGIN && top <= this.vp.H + MARGIN
  }

  private traceSegment(p: FanPath, s: number, ox: number, oy: number, S: number) {
    const g = p.seg
    let x0 = ox
    let y0 = oy
    if (s > 0) {
      const j = s * 6 - 2 // fin del tramo anterior
      x0 = ox + g[j] * S
      y0 = oy + g[j + 1] * S
    }
    const i = s * 6
    this.traceCubic(
      x0,
      y0,
      ox + g[i] * S,
      oy + g[i + 1] * S,
      ox + g[i + 2] * S,
      oy + g[i + 3] * S,
      ox + g[i + 4] * S,
      oy + g[i + 5] * S,
      0,
    )
  }

  /**
   * Traza una cúbica recortada a la pantalla. Una curva de un abanico muy
   * ampliado puede medir millones de píxeles; el navegador la subdivide según su
   * largo total aunque solo se vea un fragmento, y eso congela el cuadro. Por eso
   * las curvas enormes se parten (de Casteljau) y solo se trazan los trozos cuya
   * envolvente toca la pantalla.
   */
  private traceCubic(
    x0: number, y0: number, x1: number, y1: number,
    x2: number, y2: number, x3: number, y3: number,
    depth: number,
  ) {
    const minX = Math.min(x0, x1, x2, x3)
    const maxX = Math.max(x0, x1, x2, x3)
    const minY = Math.min(y0, y1, y2, y3)
    const maxY = Math.max(y0, y1, y2, y3)
    const { W, H } = this.vp
    if (maxX < -MARGIN || minX > W + MARGIN || maxY < -MARGIN || minY > H + MARGIN) return

    const extent = Math.max(maxX - minX, maxY - minY)
    if (extent <= CLIP_EXTENT || depth >= 40) {
      this.ctx.moveTo(x0, y0)
      this.ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3)
      return
    }
    const ax = (x0 + x1) / 2, ay = (y0 + y1) / 2
    const bx = (x1 + x2) / 2, by = (y1 + y2) / 2
    const cx = (x2 + x3) / 2, cy = (y2 + y3) / 2
    const dx = (ax + bx) / 2, dy = (ay + by) / 2
    const ex = (bx + cx) / 2, ey = (by + cy) / 2
    const mx = (dx + ex) / 2, my = (dy + ey) / 2
    this.traceCubic(x0, y0, ax, ay, dx, dy, mx, my, depth + 1)
    this.traceCubic(mx, my, ex, ey, cx, cy, x3, y3, depth + 1)
  }

  /**
   * Marca una decisión de los senderos: un anillo en el nodo, un rótulo con el
   * nombre y el paso, y cada opción sobre su rama. Las opciones tomadas van en
   * la tinta de su sendero; las demás, en tinta común.
   */
  private markTrailNode(seed: number, fan: Fan, ox: number, oy: number, S: number) {
    const { ctx } = this
    const h = S
    const { W, H } = this.vp
    if (h < 10) return
    const here = this.trails.filter((t) => t.steps.has(seed) || t.dest === seed)
    if (here.length === 0) return

    // Anillo y rótulo en el nodo (solo si el nodo está a la vista).
    if (ox > -MARGIN && ox < W + MARGIN && oy > -MARGIN && oy < H + MARGIN) {
      const r = 2.6 + Math.min(5, h * 0.008)
      ctx.globalAlpha = smoothstep(10, 30, h) * 0.9
      ctx.lineWidth = 1.2
      here.forEach((t, k) => {
        ctx.strokeStyle = t.color
        ctx.beginPath()
        ctx.arc(ox, oy, r + 2.5 + k * 3, 0, Math.PI * 2)
        ctx.stroke()
      })

      const la = smoothstep(70, 140, h) * (1 - smoothstep(3200, 5200, h))
      if (la > 0.02 && oy > 60 && oy < H - 40) {
        here.forEach((t, k) => {
          const step = t.steps.get(seed)?.step
          this.trailLabels.push({
            text: step ? `«${t.label}» · ${step}/${t.total}` : `«${t.label}» · fin`,
            x: ox + r + 7,
            y: oy - r - 4 - k * 17,
            a: la * 0.95,
            color: t.color,
            align: 'left',
          })
        })
      }
    }

    const opts = this.trailOptions.get(seed)
    const fa = smoothstep(260, 480, h) * (1 - smoothstep(2800, 4600, h))
    if (!opts || fa <= 0.02) return
    for (const o of opts) {
      const p = fan.paths[o.index]
      const x = ox + ((p.xs + p.x1) / 2) * S
      const y = oy + ((p.y + p.y1) / 2) * S - 5
      if (x < -300 || x > W + 300 || y < 60 || y > H - 40) continue
      const owner = here.find((t) => t.steps.get(seed)?.index === o.index)
      this.trailLabels.push({
        text: o.text,
        x: Math.min(W - 170, Math.max(170, x)),
        y,
        a: fa * (owner ? 0.95 : 0.6),
        color: owner ? owner.color : this.tones[TONES - 1],
      })
    }
  }

  /** Los fragmentos aparecen solo en una franja de escala: al acercarse, y se van al pasar de largo. */
  private collectLabel(fan: Fan, ox: number, oy: number, S: number, alphaMul: number) {
    if (!fan.fragment || this.fragments.length === 0) return
    // Las decisiones del sendero buscado muestran sus propias elecciones.
    if (this.onTrail(fan.seed)) return
    const h = S
    const a = smoothstep(460, 760, h) * (1 - smoothstep(2600, 4400, h)) * alphaMul * 0.66
    if (a < 0.02) return
    const p = fan.paths[fan.fragment.path]
    const x = ox + ((p.xs + p.x1) / 2) * S
    const y = oy + ((p.y + p.y1) / 2) * S - 5
    if (x < -300 || x > this.vp.W + 20 || y < 60 || y > this.vp.H - 40) return
    this.labels.push({
      text: this.fragmentFor
        ? this.fragmentFor(fan.seed, this.curLevel)
        : this.fragments[fan.fragment.text % this.fragments.length],
      x,
      y,
      a,
    })
  }

  private drawLabels() {
    const { ctx } = this
    ctx.textBaseline = 'bottom'
    if (this.labels.length > 0) {
      this.labels.sort((a, b) => b.a - a.a)
      ctx.font = LABEL_FONT
      ctx.textAlign = 'center'
      ctx.fillStyle = this.tones[TONES - 1]
      for (const l of this.labels.slice(0, MAX_LABELS)) {
        ctx.globalAlpha = l.a
        ctx.fillText(l.text, l.x, l.y)
      }
    }
    // Los rótulos del sendero buscado van aparte: siempre se muestran, con un halo
    // color papel para que se lean sobre las líneas.
    if (this.trailLabels.length > 0) {
      ctx.font = TRAIL_FONT
      ctx.lineJoin = 'round'
      ctx.lineWidth = 5
      ctx.strokeStyle = 'rgb(244, 238, 226)'
      for (const l of this.trailLabels.slice(0, 12)) {
        ctx.textAlign = l.align ?? 'center'
        ctx.globalAlpha = l.a * 0.9
        ctx.strokeText(l.text, l.x, l.y)
        ctx.fillStyle = l.color ?? RUBRIC
        ctx.globalAlpha = l.a
        ctx.fillText(l.text, l.x, l.y)
      }
    }
  }
}
