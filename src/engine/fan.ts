import { hash32, rng } from './random'

/**
 * Un "abanico" es la unidad del fractal: el instante de una decisión, en el que
 * un sendero se abre en muchos senderos simultáneos. Vive en coordenadas locales:
 * el nodo de entrada en (0, 0) y una altura total de 1 (y ∈ [-0.5, 0.5]).
 *
 * Cada sendero es una curva en S que nace del nodo y llega horizontal a su altura
 * (`xs`, `y`), seguida de una ondulación suave hasta (`x1`, `y1`), donde desemboca
 * en otro abanico idéntico, escalado para caber entre sus vecinos. Para dibujarlo
 * como un pincel que se afina se guarda partido en cuatro tramos precalculados.
 */
export interface FanPath {
  index: number
  /** Orden de aparición: los de rango bajo se ven de lejos, los demás al acercarse. */
  rank: number
  y: number
  xs: number
  x1: number
  y1: number
  childScale: number
  /** Cuatro tramos de [c1x, c1y, c2x, c2y, ex, ey]; el inicio de cada uno es el fin del anterior. */
  seg: Float32Array
}

export interface Fan {
  seed: number
  n: number
  spacing: number
  paths: FanPath[]
  /** Fragmento de texto asociado a un sendero (índice del sendero y del texto). */
  fragment: { path: number; text: number } | null
}

const N_MIN = 16
const N_MAX = 24

// ───────── Memoria ─────────
// Los abanicos se generan al entrar en pantalla y se olvidan cuando dejan de
// usarse: el Map conserva el orden de uso, así que los primeros son los más
// viejos. Como la generación es determinista, volver a un lugar ya visitado
// reconstruye exactamente lo mismo.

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
 * Generación con presupuesto por cuadro: el render pide abanicos con `tryGetFan`
 * y, si ya se generaron demasiados en este cuadro, los nuevos esperan al
 * siguiente. Así nunca se crea medio nivel de golpe.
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
 * Los hijos se derivan de la semilla del padre. La excepción son los pasados
 * generados al alejarse: el abanico que ya existía se "cuelga" de un padre nuevo
 * sin cambiar su forma, registrando aquí qué hijo ocupa ese sendero.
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

/** Parte una cúbica en t = ½ (de Casteljau) y devuelve los controles de ambas mitades. */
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
 * Cuatro tramos para el pincel: la curva en S desde el nodo y la ondulación hasta
 * la próxima decisión, cada una partida en dos mitades. Cada tramo guarda
 * [c1x, c1y, c2x, c2y, ex, ey]; su inicio es el fin del anterior.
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
 * Muestreo del punto más lejano: primero el sendero central, después el que esté
 * más lejos de todos los ya elegidos. Así, al acercarse, los nuevos senderos
 * aparecen repartidos entre los existentes y no amontonados. El orden depende
 * solo de la cantidad de senderos, así que se calcula una vez por cada `n`.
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
      // Desempate estable: entre iguales, alternar hacia arriba y abajo.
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

/** Bounding box del abanico con sus descendientes, en unidades locales. */
export const FAN_BOUNDS = { left: -0.01, right: 1.3, half: 0.56 }
