import { cacheSize, getFan } from './fan'
import { Garden, copyFrame, type FanRef, type Frame, type ViewInfo } from './Garden'
import { Motes } from './motes'
import {
  GardenRenderer,
  MAIN_INK,
  makeCanvas,
  type Ctx2D,
  type DetailBudget,
  type InkStyle,
  IRON_GALL,
  RUBRIC,
  type Trail,
  type TrailOptions,
} from './renderer'
import {
  JOURNEY_STAGES,
  checkName,
  dilemmaFor,
  journeyStep,
  nameKey,
  optionBranches,
  pickFor,
  type JourneyStep,
} from '../lifeDecisions'
import { lifeFragment } from '../lifeTexts'
import { GLStage, InkBatch, drawTexts, webglWorks, type TextOp } from './glInk'

/**
 * Núcleo del jardín: cámara, deriva, re-anclaje, calidad adaptativa y dibujo.
 * No toca el DOM, así que puede correr dentro de un Web Worker (con
 * OffscreenCanvas) o, si el navegador no lo permite, en el hilo principal.
 * Se comunica hacia afuera solo con `emit` (eventos) y valores de retorno.
 */

export interface EngineStatus {
  /** Decisiones recorridas desde el presente (negativo: hacia el pasado). */
  level: number
  /** log10 del aumento total respecto del presente. */
  magnitude: number
  /** Semilla de la decisión actual: su «folio» en el jardín. */
  seed: number
  /** En cuántos senderos se abre la decisión actual. */
  branches: number
  /** Si la decisión actual pertenece al sendero buscado (paso, total, destino). */
  trail: { step: number; total: number; dest: boolean } | null
}

/** Cuál de los dos senderos: 0 el primero (rojo), 1 el segundo (azul). */
export type LifeSlot = 0 | 1

/** Una vida marcada en el jardín: un nombre y, si es alternativa, qué respondió distinto. */
interface Life {
  name: string
  key: string
  /** Paso (1…6) → opción forzada. Vacío: la vida que el nombre elige solo. */
  overrides: Map<number, number>
}

/** El resultado de marcar una vida, para la ficha. */
export interface LifeInfo {
  slot: LifeSlot
  name: string
  /** Si es una vida alternativa del mismo nombre (desde qué paso), o null. */
  altFrom: number | null
  journey: JourneyStep[]
  /** Índices (desde 1) de la rama tomada en cada decisión, a partir del presente. */
  address: number[]
}

/** Resultado de buscar el sendero de un nombre (o de cruzarlo, o de una alternativa). */
export type SearchResult =
  | {
      ok: true
      life: LifeInfo
      /** Primer paso en que las dos vidas toman ramas distintas (null: no hay dos, o coinciden en todo). */
      split: number | null
      /** El presente está demasiado lejos: hay que volver antes (con un fundido) y llamar a `trailGo`. */
      far: boolean
      /** El paso al que conviene ir. */
      goTo: number
    }
  | { ok: false; reason: string }

/** Eventos que el núcleo emite hacia la interfaz. */
export type CoreEvent =
  | { type: 'status'; status: EngineStatus }
  | { type: 'auto'; enabled: boolean }
  /** La deriva avanza de verdad (activada y sin que nadie la esté frenando). */
  | { type: 'running'; running: boolean }
  /** La cámara se está moviendo (zoom o desplazamiento), por la causa que sea. */
  | { type: 'motion'; moving: boolean }
  | { type: 'interact' }
  /** Qué capas tienen contenido (la interfaz oculta las vacías para no componerlas). */
  | { type: 'layers'; ghost: boolean; motes: boolean }

export type AnyCanvas = HTMLCanvasElement | OffscreenCanvas

export interface CoreCanvases {
  ghost: AnyCanvas
  main: AnyCanvas
  motes: AnyCanvas
}

const MAIN_SEED = 0x1941
const GHOST_SEED = 0x2b0d
/** Paralaje del jardín de fondo respecto del principal. */
const GHOST_PARALLAX = 0.5
/** El jardín de fondo se dibuja a baja resolución: el reescalado lo suaviza gratis. */
const GHOST_DPR = 0.5
/** La instantánea del fondo cubre la pantalla más este margen por lado (fracción). */
const GHOST_MARGIN = 0.25
const GHOST_INK: InkStyle = { far: [200, 184, 158], near: [128, 112, 92], width: 2.2, labels: false }
const GHOST_BUDGET: DetailBudget = { paths: 380, minFan: 4, newFans: 12 }
/** Velocidad base de la deriva, en unidades de log-zoom por segundo (~12 s por decisión). */
const LOG_SPEED = 0.3
/**
 * Cuánto se orienta el zoom manual hacia donde continúa el fractal (0: nada,
 * 1: directo al nodo). «Levemente», por pedido: el cursor sigue mandando.
 */
const ZOOM_STEER = 0.32
const IDLE_RESUME_MS = 3500
const START_DELAY_MS = 2400
/** Más allá de esta distancia, volver al presente es un fundido y no un viaje. */
const MAX_TRAVEL_LEVELS = 14
/** Tras llegar a un sendero elegido (al azar o por búsqueda), la deriva espera un poco. */
const ARRIVAL_PAUSE_MS = 4500
/** Sin movimiento de cámara durante este tiempo, se considera quieta. */
const STILL_AFTER_MS = 700
/**
 * Con WebGL, la geometría del jardín principal se rearma como mucho una vez
 * cada tantos cuadros; en los intermedios la GPU solo la desliza y la escala.
 */
const REUSE_FRAMES = 3
/** Si la cámara se movió más que esto desde el último armado, se rearma ya. */
const REUSE_MAX_ZOOM = 0.04
const REUSE_MAX_SHIFT = 0.03

/**
 * Niveles de calidad, de más liviano a más detallado. El control adaptativo
 * mide el tiempo real entre cuadros y se mueve entre ellos.
 */
interface Quality extends DetailBudget {
  dpr: number
  motes: number
  /** Cada cuántos segundos se rehace la instantánea del jardín de fondo (0: apagado). */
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
 * Zoom puro entre dos encuadres: existe un punto del mundo que queda fijo en la
 * pantalla y la escala avanza en espacio logarítmico, así la velocidad percibida
 * es constante.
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

/** requestAnimationFrame si existe (también en Workers de Chrome y Firefox); si no, un temporizador. */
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

  private main: Garden
  private ghost: Garden
  private renderer: GardenRenderer
  private ghostRenderer: GardenRenderer
  private motes: Motes
  private ctx: { ghost: Ctx2D | null; main: Ctx2D | null; motes: Ctx2D }
  /**
   * Modo WebGL: los dos jardines se dibujan en el lienzo principal con la GPU
   * (lotes de cápsulas) y el texto y las luciérnagas van en la capa 2D de arriba.
   * Si es null, se usa Canvas 2D (respaldo).
   */
  private gl: { stage: GLStage; main: InkBatch; ghost: InkBatch } | null = null
  /** Transformación que lleva el lote del fantasma a la pantalla (escala, tx, ty). */
  private ghostXform: [number, number, number] = [1, 0, 0]
  /** Transformación que lleva la geometría armada a la cámara actual. */
  private mainXform: [number, number, number] = [1, 0, 0]
  private framesSinceBuild = 0
  /** Las dos vidas marcadas (roja y azul) y sus caminos ya calculados. */
  private lives: [Life | null, Life | null] = [null, null]
  private lifePaths: [number[] | null, number[] | null] = [null, null]
  /** La vida que sigue la ficha (y el estado `trail`). */
  private activeLife: LifeSlot = 0
  /** Alto (px) que tapa la ficha abajo: el encuadre de un paso lo evita. */
  private occludeBottom = 0
  /** Recorrido guiado por un sendero: la deriva espera al paso siguiente. */
  private guided = false
  private pendingFans = false
  /** Contadores para el diagnóstico: cuadros y armados desde la última consulta. */
  private statFrames = 0
  private statBuilds = 0
  private glDirty = true
  /** Textos del último dibujo del jardín principal (modo WebGL). */
  private texts: TextOp[] = []
  private overlayDirty = true
  /** Si el fantasma tiene una instantánea dibujada. */
  private ghostReady = false

  /** Instantánea del jardín de fondo: se rehace cada pocas décimas y entre medio solo se desliza. */
  private ghostSnap: AnyCanvas
  private ghostSnapCam: Frame | null = null
  private ghostSnapAge = 0
  private ghostComposed: Frame | null = null
  private layers = { ghost: true, motes: true }

  private goal: Frame = { cx: 0, cy: 0, s: 1 }
  private prevCam: Frame = { cx: 0, cy: 0, s: 1 }
  /** El encuadre del presente, re-expresado en cada cambio de raíz. */
  private presentFrame: Frame = { cx: 0, cy: 0, s: 1 }
  private lastDrawn: Frame | null = null
  private dirty = true

  private autoEnabled: boolean
  private autoActive = false
  /** Multiplicador de la velocidad de la deriva (lo elige el visitante). */
  private speed = 1
  private segA: Frame = { cx: 0, cy: 0, s: 1 }
  private segB: Frame = { cx: 0, cy: 0, s: 1 }
  private segT = 0
  private segDur = 1
  private target: FanRef | null = null

  /** Viaje en curso: hacia el presente o hacia un sendero elegido. */
  private travel: { A: Frame; B: Frame; t: number; dur: number; toPresent: boolean } | null = null
  /** El abanico del presente, re-expresado en cada cambio de raíz (para buscar senderos). */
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
  /** Momento (ms) de la última bajada de calidad: impide volver a subir enseguida. */
  private lastDowngrade = -Infinity
  private lastWorkMs = 4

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
    fragments: readonly string[],
    private emit: (e: CoreEvent) => void,
    opts: { autoEnabled?: boolean; cores?: number; W: number; H: number; dpr: number; forceTimer?: boolean },
  ) {
    // Solo para pruebas: con la página oculta, requestAnimationFrame no corre en el Worker.
    if (opts.forceTimer) {
      this.schedule = (cb) => setTimeout(() => cb(performance.now()), 16) as unknown as number
      this.unschedule = (id) => clearTimeout(id)
    }
    this.ghostSnap = makeCanvas(1, 1)
    // Primero se intenta WebGL2: si el navegador lo da, la GPU dibuja los senderos.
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
      this.gl = { stage, main: mainInk, ghost: ghostInk }
      this.ctx = { ghost: null, main: null, motes: ctx2d(canvases.motes) }
      // El render le habla al lote como a un contexto 2D común.
      this.renderer = new GardenRenderer(mainInk as unknown as Ctx2D, MAIN_INK, fragments)
      this.ghostRenderer = new GardenRenderer(ghostInk as unknown as Ctx2D, GHOST_INK)
      this.renderer.useSprites = false
      this.ghostRenderer.useSprites = false
    } else {
      this.ctx = { ghost: ctx2d(canvases.ghost), main: ctx2d(canvases.main), motes: ctx2d(canvases.motes) }
      this.renderer = new GardenRenderer(this.ctx.main!, MAIN_INK, fragments)
      this.ghostRenderer = new GardenRenderer(ctx2d(this.ghostSnap), GHOST_INK)
    }
    // Las frases de las decisiones salen de la base de textos de la vida, por etapa.
    this.renderer.fragmentFor = lifeFragment
    this.motes = new Motes(this.ctx.motes)
    this.main = new Garden(MAIN_SEED, this.view)
    this.ghost = new Garden(GHOST_SEED, this.view)
    this.autoEnabled = opts.autoEnabled ?? true

    // Punto de partida prudente: equipos con pocos núcleos arrancan más livianos.
    // Se arranca en el nivel más liviano (o el siguiente, con más de 4 núcleos) y se sube solo si sobra.
    this.qLevel = (opts.cores ?? 4) <= 4 ? 0 : 1
    this.motes.setCount(QUALITY[this.qLevel].motes)

    this.resize(opts.W, opts.H, opts.dpr)
    this.reset()
    this.lastTime = performance.now()
    this.raf = this.schedule(this.tick)
  }

  dispose() {
    this.disposed = true
    this.unschedule(this.raf)
  }

  /** La tipografía de los rótulos terminó de cargar: redibujar. */
  fontsReady() {
    this.dirty = true
  }

  // ───────────────────────── API pública ─────────────────────────

  /** Vuelve al presente de inmediato: el punto de partida, que no es un origen sino un instante cualquiera. */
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
    this.manualUntil = 0
    this.startAt = performance.now() + START_DELAY_MS
    this.dirty = true
    this.emitStatus()
  }

  /**
   * Vuelve al presente desandando las decisiones con un zoom continuo. Devuelve
   * false si está demasiado lejos para viajar (entonces conviene un fundido).
   */
  returnToPresent(): boolean {
    if (Math.abs(this.main.level) > MAX_TRAVEL_LEVELS) return false
    this.startTravel(copyFrame(this.presentFrame), true)
    return true
  }

  /** Se zambulle por varias decisiones elegidas al azar desde la que se está mirando. */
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
   * Convierte un nombre en una vida: seis decisiones a partir del presente, una
   * por etapa. Cada decisión del jardín plantea su propia pregunta y cada
   * opción tiene su rama (el jardín es común); el nombre solo elige. El mismo
   * nombre lleva siempre al mismo sendero, como en la biblioteca de Babel cada
   * texto tiene su lugar. La cámara va a la primera decisión; las siguientes se
   * recorren con `trailGo`.
   */
  searchPath(text: string): SearchResult {
    const check = checkName(text)
    if (!check.ok) return check
    this.lives = [{ name: check.name, key: nameKey(check.name), overrides: new Map() }, null]
    return this.markLife(0, 1)
  }

  /** Marca en azul la vida de otro nombre y va a la decisión donde se separan. */
  crossWith(text: string): SearchResult {
    const check = checkName(text)
    if (!check.ok) return check
    if (!this.lives[0]) return { ok: false, reason: 'Primero hay que buscar un nombre.' }
    this.lives[1] = { name: check.name, key: nameKey(check.name), overrides: new Map() }
    return this.markLife(1, null)
  }

  /**
   * «¿Y si hubiera elegido otra cosa?»: en el paso `step` de la vida `from`, la
   * persona toma la opción `option`; desde ahí sigue eligiendo sola. La vida
   * nueva va en azul y la original queda marcada.
   */
  whatIf(from: LifeSlot, step: number, option: number): SearchResult {
    const base = this.lives[from]
    if (!base) return { ok: false, reason: 'No hay un sendero marcado.' }
    const overrides = new Map([...base.overrides].filter(([k]) => k < step))
    overrides.set(step, option)
    this.lives[1] = { name: base.name, key: base.key, overrides }
    return this.markLife(1, step)
  }

  /** Cuánto tapa la interfaz abajo (la ficha del recorrido), en px. */
  setOcclusion(bottom: number) {
    this.occludeBottom = Math.max(0, Math.min(bottom, this.view.H * 0.7))
  }

  /** Borra la vida azul (otro nombre o una alternativa). */
  clearSecond() {
    this.lives[1] = null
    this.activeLife = 0
    this.refreshTrails()
  }

  /**
   * Lleva la cámara a la decisión `step` (1…6) de una vida y la deja quieta
   * ahí, para leerla. Devuelve false si no hay vida o queda muy lejos.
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
    // Encuadrar la decisión en la parte de la pantalla que la ficha no tapa, con
    // la rama tomada (y su rótulo) cerca del centro de esa zona.
    const frame = this.main.framing(ref)
    const p = getFan(ref.seed).paths[addr[step - 1]]
    const { H } = this.view
    const top = 64
    const visible = Math.max(H * 0.3, H - this.occludeBottom - top)
    const target = top + visible * 0.45
    const wy = ref.y + ((p.y + p.y1) / 2) * ref.scale * 0.65
    frame.cy = wy - (target - H / 2) / frame.s
    this.startTravel(frame, false)
    return true
  }

  /** Borra los senderos marcados y deja seguir la deriva. */
  clearTrail() {
    this.lives = [null, null]
    this.activeLife = 0
    this.refreshTrails()
    if (this.guided) {
      this.guided = false
      this.startAt = performance.now() + START_DELAY_MS
    }
  }

  /** Calcula una vida desde el presente: preguntas, respuestas y ramas. */
  private walkLife(life: Life) {
    const journey: JourneyStep[] = []
    const path: number[] = []
    const steps: Trail['steps'] = new Map()
    const options: TrailOptions = new Map()
    let ref = this.presentRef
    JOURNEY_STAGES.forEach((stage, i) => {
      const fan = getFan(ref.seed)
      const d = dilemmaFor(ref.seed, stage)
      const branches = optionBranches(ref.seed, fan.n, d.options.length)
      const chosen = life.overrides.get(i + 1) ?? pickFor(life.key, d)
      journey.push(journeyStep(stage, d, chosen))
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

  /** Recalcula las vidas marcadas y se las pasa al render. */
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
      trails.push({
        label: life.overrides.size > 0 ? `${life.name}, otra vida` : life.name,
        color: slot === 0 ? RUBRIC : IRON_GALL,
        steps: w.steps,
        dest: w.dest,
        total: w.journey.length,
      })
      for (const [seed, o] of w.options) options.set(seed, o)
    })
    this.renderer.setTrails(trails, options)
    this.dirty = true
    this.lastStatus = '' // re-emitir el estado: la decisión actual puede pertenecer al sendero
  }

  /** Marca una vida, la vuelve activa y viaja al paso indicado (o a donde se separa de la otra). */
  private markLife(slot: LifeSlot, goTo: number | null): SearchResult {
    this.refreshTrails()
    const life = this.lives[slot]!
    const w = this.walkLife(life)
    const other = this.lifePaths[slot === 0 ? 1 : 0]
    let split: number | null = null
    if (other) {
      const i = w.path.findIndex((b, k) => b !== other[k])
      split = i < 0 ? null : i + 1
    }
    const step = goTo ?? split ?? 1
    this.activeLife = slot
    const altFrom = life.overrides.size > 0 ? Math.min(...life.overrides.keys()) : null
    const info: LifeInfo = {
      slot,
      name: life.name,
      altFrom,
      journey: w.journey,
      address: w.path.map((b) => b + 1),
    }
    const far = Math.abs(this.main.level) > MAX_TRAVEL_LEVELS
    if (!far) this.trailGo(step, slot)
    return { ok: true, life: info, split, far, goTo: step }
  }

  setAuto(on: boolean) {
    this.autoEnabled = on
    this.autoActive = false
    if (on) this.guided = false
    // Reanudar también levanta la espera que deja una interacción con el mouse.
    this.manualUntil = 0
    if (on) this.startAt = Math.min(this.startAt, performance.now())
    this.emit({ type: 'auto', enabled: on })
    this.updateRunning(performance.now())
  }

  /** Cambia la velocidad de la deriva sin cortar el tramo en curso. */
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

  /** Datos de diagnóstico (consola del navegador: `await __garden.debug()`). */
  debug() {
    const buildRatio = this.statFrames ? +(this.statBuilds / this.statFrames).toFixed(2) : 0
    this.statFrames = 0
    this.statBuilds = 0
    return {
      /** Fracción de cuadros que rearmaron la geometría desde la consulta anterior. */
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

  // ───────────────────────── Entrada ─────────────────────────
  // Coordenadas en px CSS relativas al lienzo (las calcula quien recibe el evento).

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
      // El arrastre mueve la cámara de inmediato, sin suavizado.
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

  // ───────────────────────── Tamaño ─────────────────────────

  resize(W: number, H: number, deviceDpr: number) {
    const oldS0 = this.view.s0
    this.view.W = Math.max(1, W)
    this.view.H = Math.max(1, H)
    this.view.s0 = Math.max(60, Math.min(this.view.W / 1.45, this.view.H / 1.05))
    this.deviceDpr = deviceDpr || 1
    this.applySizes()

    // Mantener el encuadre relativo al nuevo tamaño (también si el primer tamaño era nulo).
    const r = this.view.s0 / oldS0
    if (r !== 1) {
      for (const f of [this.main.cam, this.goal, this.prevCam, this.presentFrame, this.ghost.cam]) f.s *= r
      this.autoActive = false
    }
    this.ghostSnapCam = null
    this.dirty = true
  }

  /** Ajusta el tamaño en píxeles de cada lienzo (reasignarlo los borra: solo si cambió). */
  private applySizes() {
    const { W, H } = this.view
    this.dpr = Math.min(this.deviceDpr, QUALITY[this.qLevel].dpr)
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

  // ───────────────────────── Deriva ─────────────────────────

  private segmentDuration(A: Frame, B: Frame) {
    const zoomTime = Math.abs(Math.log(B.s / A.s)) / (LOG_SPEED * this.speed)
    const pan = (Math.hypot(B.cx - A.cx, B.cy - A.cy) * Math.min(A.s, B.s)) / this.view.s0
    return Math.max(zoomTime, (1.2 + pan * 2.6) / Math.sqrt(this.speed), 0.8)
  }

  /** Elige la próxima decisión; las centrales son más probables para que el viaje no se escape por los bordes. */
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
    // Si ya estamos encuadrando ese abanico, seguir directamente hacia un hijo.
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
      // Llegada a un sendero elegido: quedarse un momento antes de seguir derivando.
      // En un recorrido guiado, quedarse hasta que se pida el paso siguiente.
      this.goal = copyFrame(tr.B)
      this.startAt = this.guided ? Infinity : performance.now() + ARRIVAL_PAUSE_MS
      return
    }
    // Al llegar, si el redondeo dejó la raíz en otro abanico, fijar el presente exacto.
    if (this.main.level !== 0) {
      this.reset()
    } else {
      this.goal = copyFrame(this.presentFrame)
      this.startAt = performance.now() + START_DELAY_MS
    }
  }

  // ───────────────────────── Bucle ─────────────────────────

  private tick = (now: number) => {
    if (this.disposed) return
    this.raf = this.schedule(this.tick)
    const realMs = now - this.lastTime
    const dt = Math.min(0.05, Math.max(0, realMs / 1000))
    this.lastTime = now
    const time = now / 1000
    // La calidad se decide antes de dibujar: si cambia el tamaño de los lienzos
    // (y con eso se borran), se redibujan en este mismo cuadro.
    this.adaptQuality(realMs, this.lastWorkMs, dt)
    const work0 = performance.now()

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

    // Movimiento de la cámara en este cuadro, expresado en pantalla, para el paralaje.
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
      this.lastDrawn = copyFrame(this.main.cam)
      this.dirty = false
      // Los abanicos que no entraron en el presupuesto se agregan en el próximo armado.
      this.pendingFans = this.renderer.pending
      if (this.gl) {
        this.gl.stage.upload('main', this.gl.main)
        this.texts = this.gl.main.texts.slice()
        this.glDirty = true
        this.overlayDirty = true
      }
    }
    if (this.gl) this.composeGL(q, time)
    else {
      if (q.motes > 0) this.motes.render(this.dpr, time)
      this.setLayers(q.ghostInterval > 0, q.motes > 0)
    }

    // La calidad se ajusta según lo que cuesta un cuadro con armado: los
    // intermedios son casi gratis y bajarían el promedio engañosamente.
    if (built || !this.gl) this.lastWorkMs = performance.now() - work0
  }

  /**
   * Decide si hay que rearmar la geometría del jardín principal o si alcanza con
   * deslizar la que ya está en la GPU. En Canvas 2D siempre se rearma. Si no se
   * rearma, deja lista la transformación desde la cámara del último armado.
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
    // pantalla_nueva = k · pantalla_armada + t
    this.mainXform = [k, W / 2 - (W / 2) * k + sx, H / 2 - (H / 2) * k + sy]
    this.glDirty = true
    this.overlayDirty = true
    return false
  }

  /**
   * Modo WebGL: dibuja en la GPU el fantasma (deslizado) y el jardín principal, y
   * en la capa 2D de arriba las luciérnagas y los rótulos. Solo redibuja lo que
   * cambió.
   */
  private composeGL(q: Quality, time: number) {
    const gl = this.gl!
    const { W, H } = this.view
    if (this.glDirty) {
      gl.stage.clear(this.canvases.main.width, this.canvases.main.height)
      if (q.ghostInterval > 0 && this.ghostReady) gl.stage.draw('ghost', W, H, this.ghostXform, 1.8, 0.42)
      gl.stage.draw('main', W, H, this.mainXform, 1 / this.dpr, 1)
      this.glDirty = false
    }
    // Capa 2D: luciérnagas (se mueven siempre) y rótulos (cambian con el dibujo).
    if (q.motes > 0 || this.overlayDirty) {
      const c = this.ctx.motes
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.clearRect(0, 0, this.canvases.motes.width, this.canvases.motes.height)
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
      if (q.motes > 0) this.motes.draw(time)
      // Los rótulos acompañan a la geometría deslizada.
      const [k, tx, ty] = this.mainXform
      c.setTransform(this.dpr * k, 0, 0, this.dpr * k, this.dpr * tx, this.dpr * ty)
      drawTexts(c, this.texts)
      this.overlayDirty = false
    }
    // El lienzo del fantasma no se usa con WebGL: se oculta; la capa 2D queda (rótulos).
    this.setLayers(false, true)
  }

  private setLayers(ghost: boolean, motes: boolean) {
    if (ghost === this.layers.ghost && motes === this.layers.motes) return
    this.layers = { ghost, motes }
    if (!motes && !this.gl) this.motes.render(this.dpr, 0) // la deja vacía
    this.emit({ type: 'layers', ghost, motes })
  }

  /**
   * El jardín de fondo acompaña al principal a la mitad de velocidad (paralaje) y
   * se deja atraer suavemente por su abanico más cercano, para no quedar vacío.
   *
   * Para que cueste casi nada, no se dibuja en cada cuadro: se toma una
   * instantánea (algo más grande que la pantalla, a baja resolución) cada pocas
   * décimas de segundo, y en los cuadros intermedios solo se estampa esa imagen
   * desplazada y escalada según cómo se movió la cámara desde entonces.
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
      // Si la cámara se alejó demasiado de la instantánea, el margen ya no alcanza.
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
      // Si quedaron abanicos por generar, volver a tomarla pronto.
      this.ghostSnapAge = this.ghostRenderer.pending ? q.ghostInterval * 0.7 : 0
      this.ghostComposed = null
    }

    // Estampar la instantánea con la transformación que lleva de su cámara a la actual.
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
   * Control de calidad adaptativo: si los cuadros tardan más de lo debido durante
   * un rato, baja un nivel; si sobra margen durante varios segundos, sube uno.
   */
  private adaptQuality(realMs: number, workMs: number, dt: number) {
    if (realMs <= 0 || realMs > 250) return // pestaña en segundo plano o pausa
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

    // Bajar es rápido; subir es lento y nunca poco después de haber bajado: así
    // no oscila entre dos niveles (cada cambio rehace lienzos y sellos).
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
   * Zoom manual levemente orientado: al acercarse, el punto hacia el que se
   * amplía se corre un poco desde el cursor hacia el nodo más cercano donde el
   * fractal continúa. Así, sin quitarle el control a quien mira, el zoom tiende
   * a caer en una nueva decisión y no en el vacío entre dos senderos.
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
      // Cuanto más lejos está el nodo, menos tira: nunca un salto brusco.
      const w = ZOOM_STEER * Math.exp(-((dist / (0.55 * Math.min(W, H))) ** 2))
      zx = mx + (tx - mx) * w
      zy = my + (ty - my) * w
    }
    this.zoomAt(this.goal, zx, zy, factor)
    this.clampGoal()
  }

  /** Hacia atrás no hay límite: alejarse siempre revela una decisión anterior. */
  private clampGoal() {
    this.goal.s = Math.min(this.goal.s, this.view.s0 * 4e3)
  }
}
