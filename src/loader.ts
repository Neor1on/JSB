/**
 * The opening. While everything loads, index.html shows an infinity sign made
 * of strands that part in the lobes and meet at the crossing; its main line
 * fills with ink as the page gets ready. When all is loaded, the paper appears
 * and that line uncurls until it lies exactly on the garden's first path; from
 * its end, the first decision, the garden grows.
 *
 * The figure is drawn by index.html (it has to be there before any script
 * loads); this module only reads it from the page.
 */

/** The garden's first path as the engine draws it, in screen px, left to right. */
export interface OpeningLine {
  points: [number, number][]
  width: number
  opacity: number
}

/** The loader stays at least this long (ms since navigation), so the figure can be read. */
const MIN_SHOWN_MS = 1700
/** If something never loads, the page opens anyway. */
const MAX_WAIT_MS = 9000
const UNCURL_MS = 1500
const GROW_MS = 1300
/** Points of the line while it uncurls. */
const N = 180

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms))
const frame = () => new Promise<number>((r) => requestAnimationFrame(r))
const smooth = (t: number) => t * t * (3 - 2 * t)

/** The fonts of the interface, so no text changes typeface once shown. */
export function loadFonts(): Promise<unknown> {
  const faces = [
    '400 16px "Cormorant Garamond"',
    'italic 400 16px "Cormorant Garamond"',
    '500 16px "Cormorant Garamond"',
    '400 16px "EB Garamond"',
    'italic 400 16px "EB Garamond"',
    '500 16px "EB Garamond"',
  ]
  return Promise.all(faces.map((f) => document.fonts.load(f)))
}

/** Waits for every task, inking the infinity's line as each one finishes. */
export async function loadAll(tasks: Promise<unknown>[]): Promise<void> {
  const ink = document.querySelector<SVGPathElement>('#ld-ink')
  const total = tasks.length + 1 // this script having arrived counts as one
  let done = 1
  const paint = () => {
    if (ink) ink.style.strokeDashoffset = String(1 - done / total)
  }
  paint()
  const all = tasks.map((t) =>
    t
      .catch(() => undefined) // a missing resource must not keep the page closed
      .then(() => {
        done++
        paint()
      }),
  )
  await Promise.race([Promise.all(all), wait(MAX_WAIT_MS)])
  await wait(Math.max(450, MIN_SHOWN_MS - performance.now())) // the line finishes inking
}

/** A line as its middle point, its length and its direction at each step. */
interface Bend {
  mx: number
  my: number
  length: number
  angles: Float64Array
}

function bendOf(at: (u: number) => { x: number; y: number }): Bend {
  const angles = new Float64Array(N)
  let length = 0
  let prev = at(0)
  for (let i = 0; i < N; i++) {
    const p = at((i + 1) / N)
    let a = Math.atan2(p.y - prev.y, p.x - prev.x)
    // Continuous angles: no jumps of a whole turn.
    if (i > 0) a += Math.round((angles[i - 1] - a) / (2 * Math.PI)) * 2 * Math.PI
    angles[i] = a
    length += Math.hypot(p.x - prev.x, p.y - prev.y)
    prev = p
  }
  const m = at(0.5)
  return { mx: m.x, my: m.y, length, angles }
}

/**
 * The line part-way between two bends. Interpolating directions (not points)
 * is what makes it uncurl like a thread instead of collapsing on itself.
 */
function between(a: Bend, b: Bend, e: number): [number, number][] {
  const step = (a.length + (b.length - a.length) * e) / N
  const pts: [number, number][] = [[0, 0]]
  let x = 0
  let y = 0
  for (let i = 0; i < N; i++) {
    const th = a.angles[i] + (b.angles[i] - a.angles[i]) * e
    x += Math.cos(th) * step
    y += Math.sin(th) * step
    pts.push([x, y])
  }
  const [cx, cy] = pts[N / 2]
  const dx = a.mx + (b.mx - a.mx) * e - cx
  const dy = a.my + (b.my - a.my) * e - cy
  return pts.map(([px, py]) => [px + dx, py + dy])
}

/** The point at fraction `u` of a polyline's length. */
function alongPolyline(points: [number, number][]) {
  const acc = [0]
  for (let i = 1; i < points.length; i++)
    acc.push(acc[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]))
  const total = acc[acc.length - 1]
  let j = 1
  return (u: number) => {
    const d = u * total
    if (d < acc[j - 1]) j = 1
    while (j < points.length - 1 && acc[j] < d) j++
    const k = (d - acc[j - 1]) / (acc[j] - acc[j - 1] || 1)
    const [ax, ay] = points[j - 1]
    const [bx, by] = points[j]
    return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k }
  }
}

/**
 * Plays the opening over the loaded page and removes the loader. `onGrow` runs
 * when the line is in place and the garden starts growing from its end.
 */
export async function playOpening(line: OpeningLine | null, layers: HTMLElement | null, onGrow: () => void) {
  const loader = document.getElementById('loader')
  const ink = document.querySelector<SVGPathElement>('#ld-ink')
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!loader || !ink || !line || line.points.length < 2 || still) {
    onGrow()
    if (loader) {
      await loader.animate({ opacity: [1, 0] }, { duration: still ? 200 : 500, fill: 'forwards' }).finished
      loader.remove()
    }
    return
  }

  // The figure, from its own units to screen px.
  const m = ink.getScreenCTM()!
  const len = ink.getTotalLength()
  const from = bendOf((u) => {
    const p = ink.getPointAtLength(u * len)
    return { x: m.a * p.x + m.e, y: m.d * p.y + m.f }
  })
  const to = bendOf(alongPolyline(line.points))

  // The same line on a canvas of its own, the size of the screen.
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  svg.setAttribute('class', 'ld-line')
  const path = document.createElementNS(ns, 'path')
  svg.append(path)
  loader.append(svg)
  const width0 = parseFloat(getComputedStyle(ink).strokeWidth) * m.a
  const draw = (e: number) => {
    path.setAttribute('d', 'M' + between(from, to, e).map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L'))
    path.style.strokeWidth = String(width0 + (line.width - width0) * e)
    path.style.strokeOpacity = String(1 + (line.opacity - 1) * e)
  }
  draw(0)
  // The other strands, the lights and the blank sheet go; the paper shows.
  loader.classList.add('is-open')

  const t0 = await frame()
  for (;;) {
    const t = Math.min(1, ((await frame()) - t0) / UNCURL_MS)
    draw(smooth(t))
    if (t >= 1) break
  }

  // From the line's end (the first decision) the garden grows.
  const [x, y] = line.points[line.points.length - 1]
  const R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  const grow = layers?.animate(
    {
      clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`],
      opacity: [0, 1, 1],
    },
    { duration: GROW_MS, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' },
  )
  onGrow()
  await grow?.finished.catch(() => undefined)
  loader.remove()
}
