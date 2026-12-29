import { childSeedOf, clearChildOverride, getFan, setChildOverride } from './fan'
import { hash32, rng, smoothstep } from './random'
import type { DrawBase } from './renderer'

/** Camera: centre (in root-fan coordinates) and scale in CSS px per unit. */
export interface Frame {
  cx: number
  cy: number
  s: number
}

/** Reference to a fan in the current root's coordinate system. */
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
  /** Scale at which a fan of height 1 comfortably fills the screen. */
  s0: number
  /** Vertical offset of the visual centre (px). */
  insetY: number
}

export type FrameMap = (f: Frame) => Frame
export type RefMap = (r: FanRef) => FanRef

/** How many levels above the root are drawn: they keep the neighbours visible. */
export const ANCESTORS_DRAWN = 2
const ANCESTOR_LIMIT = 200
/** Ink kept by the paths not taken at decisions already crossed. */
const PAST_INK = 0.42

export const copyFrame = (f: Frame): Frame => ({ cx: f.cx, cy: f.cy, s: f.s })

/**
 * A garden infinite in both directions. The camera always lives in the
 * coordinate system of a nearby fan (the root) so as not to lose precision: when
 * descending into a child, that child becomes the root; when zooming out, the
 * root climbs to its parent. If the parent does not exist yet, it is invented:
 * there was always a decision before.
 */
export class Garden {
  rootSeed: number
  ancestors: Ancestor[] = []
  /** Decisions travelled from the present (negative: towards the past). */
  level = 0
  /** Natural log of the total magnification relative to the present. */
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

  /** Generates pasts until there are `k` ancestors. Deterministic: the same present always has the same past. */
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

  /** Visual centre of the camera in world coordinates. */
  private visualCenter(c: Frame) {
    return { x: c.cx, y: c.cy + this.view.insetY / c.s }
  }

  /**
   * Changes root when the camera enters a child or leaves the current fan.
   * `onTransform` lets any other state be re-expressed in the new system
   * (camera target, drift segments…).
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
            // The very distant past is forgotten; returning to it rebuilds it.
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

      // Climb to the previous decision when zooming out… or when leaving by a side:
      // if the camera leaves the root's territory (by a sideways drag or a trip's
      // trajectory), the branch that contains it must be found again.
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
   * Has the point (in root coordinates) left the box with which the parent
   * decides to enter this root? It is the same box the descent uses, with a
   * small margin, so climbing and descending never alternate endlessly.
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

  /** Total magnification relative to the present (natural log), camera included. */
  totalLogZoom(): number {
    return this.logZoom + Math.log(this.cam.s / this.view.s0)
  }

  /** The fan the camera is looking at. */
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

  /** The highest fan drawn (two ancestors up), in root coordinates. */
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
   * Drawing starts two ancestors up: that keeps the neighbouring paths
   * visible. It also reports which path was chosen at each decision already
   * crossed: the others lose ink little by little, like a memory.
   */
  drawBase(): DrawBase {
    const top = this.topRef()
    const c = this.cam
    const n = this.ancestors.length
    const s0 = this.view.s0
    const chain: NonNullable<DrawBase['chain']> = []
    for (let k = 0; k < ANCESTORS_DRAWN && k < n; k++) {
      const anc = this.ancestors[n - 1 - k]
      // The decision just crossed fades as the camera moves away from it.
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
   * The point where the fractal continues closest to (wx, wy): the node of the
   * next decision, a little inside its fan. Used to gently steer manual zoom
   * towards where there is more garden.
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
   * Applies to this camera a motion expressed on screen: scale `ratio` around
   * the centre, then shift (dx, dy) in px.
   */
  applyScreenMotion(ratio: number, dx: number, dy: number) {
    const c = this.cam
    const s = c.s * ratio
    this.cam = { cx: c.cx - dx / s, cy: c.cy - dy / s, s }
  }
}
