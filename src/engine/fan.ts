import { hash32, rng } from './random'

/**
 * A "fan" is the unit of the fractal: the instant of a decision, where one
 * path opens into many simultaneous paths. It lives in local coordinates: the
 * entry node at (0, 0) and a total height of 1 (y ∈ [-0.5, 0.5]).
 *
 * Each path is an S-curve born at the node that arrives level at its height
 * (`xs`, `y`), followed by a soft wave up to (`x1`, `y1`), where it flows into
 * another identical fan, scaled to fit between its neighbours. To draw it as a
 * tapering brush it is stored split into four precomputed segments.
 */
export interface FanPath {
  index: number
  /** Order of appearance: low ranks are seen from afar, the rest when zooming in. */
  rank: number
  y: number
  xs: number
  x1: number
  y1: number
  childScale: number
  /** Four segments of [c1x, c1y, c2x, c2y, ex, ey]; each one starts where the previous ends. */
  seg: Float32Array
}

export interface Fan {
  seed: number
  n: number
  spacing: number
  paths: FanPath[]
  /** Text fragment attached to a path (index of the path and of the text). */
  fragment: { path: number; text: number } | null
}

const N_MIN = 16
const N_MAX = 24

// ───────── Memory ─────────
// Fans are generated when they come on screen and forgotten when no longer
// used: the Map keeps the order of use, so the first ones are the oldest.
// Since generation is deterministic, returning to a place already visited
// rebuilds exactly the same thing.

const cache = new Map<number, Fan>()
const CACHE_LIMIT = 1200
const CACHE_EVICT = 300

export function getFan(seed: number): Fan {
  let fan = cache.get(seed)
  if (fan) {
    cache.delete(seed)
  } else {
    fan = buildFan(seed)
    if (cache.size >= CACHE_LIMIT) evictOldest(CACHE_EVICT)
  }
  cache.set(seed, fan)
  return fan
}

function evictOldest(count: number) {
  let i = 0
  for (const key of cache.keys()) {
    if (i++ >= count) break
    cache.delete(key)
  }
}

/**
 * Generation with a per-frame budget: the renderer asks for fans with
 * `tryGetFan` and, if too many were generated this frame, new ones wait for the
 * next. So half a level is never created at once.
 */
let buildBudget = Infinity

export function beginFrame(maxNewFans: number) {
  buildBudget = maxNewFans
}

export function tryGetFan(seed: number): Fan | null {
  if (!cache.has(seed)) {
    if (buildBudget <= 0) return null
    buildBudget--
  }
  return getFan(seed)
}

export function cacheSize() {
  return cache.size
}

/**
 * Children derive from the parent's seed. The exception are the pasts
 * generated when zooming out: the fan that already existed is "hung" from a new
 * parent without changing its shape, recording here which child holds that path.
 */
const overrides = new Map<number, Map<number, number>>()

export function setChildOverride(parent: number, index: number, child: number) {
  let m = overrides.get(parent)
  if (!m) overrides.set(parent, (m = new Map()))
  m.set(index, child)
}

export function clearChildOverride(parent: number) {
  overrides.delete(parent)
}

export function childSeedOf(parent: number, index: number): number {
  return overrides.get(parent)?.get(index) ?? hash32(parent, index + 1)
}

function buildFan(seed: number): Fan {
  const r = rng(seed)
  const n = N_MIN + Math.floor(r() * (N_MAX - N_MIN + 1))
  const spacing = 1 / (n - 1)
  const paths: FanPath[] = []

  for (let i = 0; i < n; i++) {
    const y = -0.5 + i * spacing
    const xs = 0.13 + 0.3 * Math.abs(2 * y) + (r() - 0.5) * 0.04
    const x1 = 1.0 + (r() - 0.5) * 0.2
    const y1 = y + (r() - 0.5) * spacing * 0.26
    paths.push({
      index: i,
      rank: 0,
      y,
      xs,
      x1,
      y1,
      childScale: spacing * (0.64 + r() * 0.06),
      seg: segments(xs, y, x1, y1),
    })
  }

  assignRanks(paths)

  let fragment: Fan['fragment'] = null
  if (r() < 0.55) {
    const wanted = Math.floor(r() * 6)
    const p = paths.find((q) => q.rank === wanted) ?? paths[0]
    fragment = { path: p.index, text: Math.floor(r() * 1e6) }
  }

  return { seed, n, spacing, paths, fragment }
}

/** Splits a cubic at t = ½ (de Casteljau) and returns the controls of both halves. */
function split(
  x0: number, y0: number, x1: number, y1: number,
  x2: number, y2: number, x3: number, y3: number,
): number[] {
  const ax = (x0 + x1) / 2, ay = (y0 + y1) / 2
  const bx = (x1 + x2) / 2, by = (y1 + y2) / 2
  const cx = (x2 + x3) / 2, cy = (y2 + y3) / 2
  const dx = (ax + bx) / 2, dy = (ay + by) / 2
  const ex = (bx + cx) / 2, ey = (by + cy) / 2
  const mx = (dx + ex) / 2, my = (dy + ey) / 2
  return [ax, ay, dx, dy, mx, my, ex, ey, cx, cy, x3, y3]
}

/**
 * Four segments for the brush: the S-curve from the node and the wave up to the
 * next decision, each split in two halves. Each segment stores
 * [c1x, c1y, c2x, c2y, ex, ey]; it starts where the previous one ends.
 */
function segments(xs: number, y: number, x1: number, y1: number): Float32Array {
  const m = xs * 0.5
  const d = x1 - xs
  return new Float32Array([
    ...split(0, 0, m, 0, m, y, xs, y),
    ...split(xs, y, xs + d * 0.42, y, x1 - d * 0.42, y1, x1, y1),
  ])
}

/**
 * Farthest-point sampling: first the central path, then the one farthest from
 * all those already chosen. So, when zooming in, new paths appear spread among
 * the existing ones rather than bunched together. The order depends only on the
 * number of paths, so it is computed once per `n`.
 */
const rankOrders = new Map<number, Uint8Array>()

function rankOrder(n: number): Uint8Array {
  let order = rankOrders.get(n)
  if (order) return order
  order = new Uint8Array(n)
  const dist = new Float64Array(n).fill(Infinity)
  let pick = Math.floor((n - 1) / 2)
  for (let rank = 0; rank < n; rank++) {
    order[rank] = pick
    dist[pick] = -1
    let best = -1
    let bestD = -1
    for (let i = 0; i < n; i++) {
      if (dist[i] < 0) continue
      dist[i] = Math.min(dist[i], Math.abs(i - pick))
      // Stable tie-break: among equals, alternate up and down.
      const d = dist[i] + (i % 2) * 1e-3
      if (d > bestD) {
        bestD = d
        best = i
      }
    }
    pick = best
  }
  rankOrders.set(n, order)
  return order
}

function assignRanks(paths: FanPath[]) {
  rankOrder(paths.length).forEach((idx, rank) => (paths[idx].rank = rank))
}

/** Bounding box of the fan and its descendants, in local units. */
export const FAN_BOUNDS = { left: -0.01, right: 1.3, half: 0.56 }
