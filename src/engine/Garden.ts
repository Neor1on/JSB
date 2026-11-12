import { childSeedOf, clearChildOverride, getFan, setChildOverride } from './fan'
import { hash32, rng, smoothstep } from './random'
import type { DrawBase } from './renderer'

/** Cámara: centro (en coordenadas del abanico raíz) y escala en px CSS por unidad. */
export interface Frame {
  cx: number
  cy: number
  s: number
}

/** Referencia a un abanico en el sistema de coordenadas de la raíz actual. */
export interface FanRef {
  seed: number
  x: number
  y: number
  scale: number
}

interface Ancestor {
  seed: number
  index: number
}

export interface ViewInfo {
  W: number
  H: number
  /** Escala a la que un abanico de altura 1 llena cómodamente la pantalla. */
  s0: number
  /** Desplazamiento vertical del centro visual (px). */
  insetY: number
}

export type FrameMap = (f: Frame) => Frame
export type RefMap = (r: FanRef) => FanRef

/** Cuántos niveles por encima de la raíz se dibujan: mantienen visibles a los vecinos. */
export const ANCESTORS_DRAWN = 2
const ANCESTOR_LIMIT = 200
/** Tinta que conservan los senderos no elegidos de las decisiones ya cruzadas. */
const PAST_INK = 0.42

export const copyFrame = (f: Frame): Frame => ({ cx: f.cx, cy: f.cy, s: f.s })

/**
 * Un jardín infinito en ambas direcciones. La cámara vive siempre en el sistema de
 * coordenadas de un abanico cercano (la raíz) para no perder precisión: al
 * descender a un hijo, ese hijo pasa a ser la raíz; al alejarse, la raíz sube a su
 * padre. Si el padre no existe todavía, se inventa: siempre hubo una decisión antes.
 */
export class Garden {
  rootSeed: number
  ancestors: Ancestor[] = []
  /** Decisiones recorridas desde el presente (negativo: hacia el pasado). */
  level = 0
  /** Logaritmo natural del aumento total respecto del presente. */
  logZoom = 0
  cam: Frame = { cx: 0, cy: 0, s: 1 }

  constructor(
    private originSeed: number,
    public view: ViewInfo,
  ) {
    this.rootSeed = originSeed
    this.reset()
  }

  reset() {
    this.rootSeed = this.originSeed
    this.ancestors = []
    this.level = 0
    this.ensureAncestors(ANCESTORS_DRAWN)
  }

  /** Genera pasados hasta tener `k` ancestros. Es determinista: el mismo presente tiene siempre el mismo pasado. */
  private ensureAncestors(k: number) {
    while (this.ancestors.length < k) {
      const child = this.ancestors.length ? this.ancestors[0].seed : this.rootSeed
      const parent = hash32(child, 0x51a7)
      const n = getFan(parent).n
      const index = Math.floor(n * (0.28 + 0.44 * rng(parent ^ 0xbeef)()))
      setChildOverride(parent, index, child)
      this.ancestors.unshift({ seed: parent, index })
    }
  }

  framing(f: FanRef): Frame {
    const s = this.view.s0 / f.scale
    return { cx: f.x + 0.58 * f.scale, cy: f.y - this.view.insetY / s, s }
  }

  rootRef(): FanRef {
    return { seed: this.rootSeed, x: 0, y: 0, scale: 1 }
  }

  childRef(ref: FanRef, index: number): FanRef {
    const p = getFan(ref.seed).paths[index]
    return {
      seed: childSeedOf(ref.seed, index),
      x: ref.x + p.x1 * ref.scale,
      y: ref.y + p.y1 * ref.scale,
      scale: ref.scale * p.childScale,
    }
  }

  /** Centro visual de la cámara en coordenadas del mundo. */
  private visualCenter(c: Frame) {
    return { x: c.cx, y: c.cy + this.view.insetY / c.s }
  }

  /**
   * Cambia de raíz cuando la cámara entra en un hijo o se aleja del abanico actual.
   * `onTransform` permite re-expresar en el nuevo sistema cualquier otro estado
   * (objetivo de la cámara, tramos de la deriva…).
   */
  reanchor(onTransform?: (f: FrameMap, r: RefMap) => void): boolean {
    const s0 = this.view.s0
    let changed = false
    for (let guard = 0; guard < 10; guard++) {
      const c = this.cam
      const v = this.visualCenter(c)
      const fan = getFan(this.rootSeed)
      let moved = false

      for (const p of fan.paths) {
        const cs = p.childScale
        if (c.s * cs < s0 * 0.4) continue
        if (
          v.x >= p.x1 - 0.1 * cs &&
          v.x <= p.x1 + 1.5 * cs &&
          Math.abs(v.y - p.y1) <= fan.spacing * 0.5
        ) {
          const { x1, y1 } = p
          this.ancestors.push({ seed: this.rootSeed, index: p.index })
          if (this.ancestors.length > ANCESTOR_LIMIT) {
            // El pasado muy lejano se olvida; si se vuelve a él, se reconstruye.
            for (const a of this.ancestors.splice(0, 50)) clearChildOverride(a.seed)
          }
          this.rootSeed = childSeedOf(this.rootSeed, p.index)
          this.level++
          this.logZoom -= Math.log(cs)
          this.apply(
            (f) => ({ cx: (f.cx - x1) / cs, cy: (f.cy - y1) / cs, s: f.s * cs }),
            (r) => ({ seed: r.seed, x: (r.x - x1) / cs, y: (r.y - y1) / cs, scale: r.scale / cs }),
            onTransform,
          )
          moved = true
          break
        }
      }

      // Subir a la decisión anterior al alejarse… o al salir por un costado: si la
      // cámara deja el territorio de la raíz (por un arrastre lateral o la
      // trayectoria de un viaje), hay que volver a buscar la rama que la contiene.
      if (!moved && (c.s < s0 * 0.16 || this.outsideRoot(v))) {
        this.ensureAncestors(ANCESTORS_DRAWN + 1)
        const anc = this.ancestors.pop()!
        const p = getFan(anc.seed).paths[anc.index]
        const { x1, y1, childScale: cs } = p
        this.rootSeed = anc.seed
        this.level--
        this.logZoom += Math.log(cs)
        this.apply(
          (f) => ({ cx: x1 + f.cx * cs, cy: y1 + f.cy * cs, s: f.s / cs }),
          (r) => ({ seed: r.seed, x: x1 + r.x * cs, y: y1 + r.y * cs, scale: r.scale * cs }),
          onTransform,
        )
        this.ensureAncestors(ANCESTORS_DRAWN)
        moved = true
      }

      if (!moved) break
      changed = true
    }
    return changed
  }

  /**
   * ¿El punto (en coordenadas de la raíz) quedó fuera de la caja con la que el
   * padre decide entrar en esta raíz? Es la misma caja que usa el descenso, con un
   * pequeño margen, para que subir y bajar nunca se alternen sin fin.
   */
  private outsideRoot(v: { x: number; y: number }): boolean {
    const n = this.ancestors.length
    if (n === 0) return false
    const anc = this.ancestors[n - 1]
    const parent = getFan(anc.seed)
    const p = parent.paths[anc.index]
    const halfY = (parent.spacing * 0.5) / p.childScale
    const m = 0.03
    return Math.abs(v.y) > halfY + m || v.x < -0.1 - m || v.x > 1.5 + m
  }

  private apply(f: FrameMap, r: RefMap, onTransform?: (f: FrameMap, r: RefMap) => void) {
    this.cam = f(this.cam)
    onTransform?.(f, r)
  }

  /** Aumento total respecto del presente (en log natural), incluida la cámara. */
  totalLogZoom(): number {
    return this.logZoom + Math.log(this.cam.s / this.view.s0)
  }

  /** El abanico que la cámara está mirando. */
  focusFan(): FanRef {
    let ref = this.rootRef()
    const c = this.cam
    const v = this.visualCenter(c)
    for (let i = 0; i < 6; i++) {
      if (this.framing(ref).s >= c.s * 0.85) return ref
      const fan = getFan(ref.seed)
      let best = 0
      let bestD = Infinity
      for (const p of fan.paths) {
        const d = Math.abs(v.y - (ref.y + p.y1 * ref.scale))
        if (d < bestD) {
          bestD = d
          best = p.index
        }
      }
      ref = this.childRef(ref, best)
    }
    return ref
  }

  /** El abanico más alto que se dibuja (dos ancestros arriba), en coordenadas de la raíz. */
  private topRef(): FanRef {
    let bx = 0
    let by = 0
    let bs = 1
    let seed = this.rootSeed
    const n = this.ancestors.length
    for (let k = 0; k < ANCESTORS_DRAWN && k < n; k++) {
      const anc = this.ancestors[n - 1 - k]
      const p = getFan(anc.seed).paths[anc.index]
      const ps = bs / p.childScale
      bx -= p.x1 * ps
      by -= p.y1 * ps
      bs = ps
      seed = anc.seed
    }
    return { seed, x: bx, y: by, scale: bs }
  }

  /**
   * Para dibujar se parte de dos ancestros arriba: así los senderos vecinos siguen
   * visibles. También se informa qué sendero se eligió en cada decisión ya
   * cruzada: los demás pierden tinta poco a poco, como un recuerdo.
   */
  drawBase(): DrawBase {
    const top = this.topRef()
    const c = this.cam
    const n = this.ancestors.length
    const s0 = this.view.s0
    const chain: NonNullable<DrawBase['chain']> = []
    for (let k = 0; k < ANCESTORS_DRAWN && k < n; k++) {
      const anc = this.ancestors[n - 1 - k]
      // La decisión recién cruzada se destiñe a medida que la cámara se aleja de ella.
      const fade = k === 0 ? 1 - (1 - PAST_INK) * smoothstep(0.4 * s0, 3 * s0, c.s) : PAST_INK
      chain.push({ seed: anc.seed, index: anc.index, fade })
    }
    return {
      seed: top.seed,
      ox: (top.x - c.cx) * c.s + this.view.W / 2,
      oy: (top.y - c.cy) * c.s + this.view.H / 2,
      S: top.scale * c.s,
      chain,
      level: this.level - Math.min(ANCESTORS_DRAWN, n),
    }
  }

  /**
   * El punto donde el fractal continúa más cerca de (wx, wy): el nodo de la
   * próxima decisión, un poco hacia adentro de su abanico. Se usa para orientar
   * levemente el zoom manual hacia donde hay más jardín.
   */
  continuationNear(wx: number, wy: number): { x: number; y: number } {
    let ref = this.topRef()
    const minPx = this.view.s0 * 0.5
    for (let i = 0; i < 8; i++) {
      const fan = getFan(ref.seed)
      let best = 0
      let bestD = Infinity
      for (const p of fan.paths) {
        const d = Math.abs(wy - (ref.y + p.y1 * ref.scale))
        if (d < bestD) {
          bestD = d
          best = p.index
        }
      }
      const child = this.childRef(ref, best)
      const inside = wx >= child.x - 0.05 * child.scale
      if (inside && child.scale * this.cam.s >= minPx) {
        ref = child
        continue
      }
      return { x: child.x + 0.45 * child.scale, y: child.y }
    }
    return { x: ref.x + 0.45 * ref.scale, y: ref.y }
  }

  /**
   * Aplica a esta cámara un movimiento expresado en pantalla: escala `ratio`
   * alrededor del centro y luego desplazamiento (dx, dy) en px.
   */
  applyScreenMotion(ratio: number, dx: number, dy: number) {
    const c = this.cam
    const s = c.s * ratio
    this.cam = { cx: c.cx - dx / s, cy: c.cy - dy / s, s }
  }
}
