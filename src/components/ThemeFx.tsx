import { forwardRef, useMemo, type CSSProperties } from 'react'
import { rng } from '../engine/random'

/** Where and how the day / night change spreads. Inside the circle it is always day. */
export interface ThemeFxState {
  /** Origin of the circle (the switch), in px. */
  x: number
  y: number
  /** Radius that covers the whole screen from the origin. */
  R: number
  /** true: day spreads out; false: daylight shrinks back (night). */
  dawn: boolean
  key: number
  /** The day paper: the new one (to day) or the old one (to night). */
  paper: string
}

/** Duration of the day / night circle, in ms. */
export const THEME_REVEAL_MS = 650

/** When the circle reaches a size (0…1), as a fraction of the time: the inverse of an ease-in-out cubic. */
const whenReached = (s: number) => (s < 0.5 ? Math.cbrt(s / 4) : 1 - Math.cbrt(2 * (1 - s)) / 2)

/** Side of the rim and rays images, in px: soft shapes, stretched by the GPU. */
const GLOW_PX = 512
/** The smallest circle drawn (fraction of the radius): a dot under the switch. */
const S_MIN = 0.01

/**
 * The details of the day / night change, drawn over the circle of light:
 * a rim of light on its edge, sun rays (day) or twinkling stars (night), and
 * sparks that fly out with the light (day) or are pulled back into the switch
 * (night). Only transform and opacity are animated, the big shapes are small
 * images stretched by the GPU, and everything exists only while the change
 * lasts. The animations wait (paused) until the parent adds `is-run`, so they
 * start together with the circle (see `runReveal`).
 */
export const ThemeFx = forwardRef<HTMLDivElement, { fx: ThemeFxState }>(function ThemeFx({ fx }, ref) {
  const { x, y, R, dawn, key } = fx
  const parts = useMemo(() => {
    const r = rng(key >>> 0)
    const sparks = Array.from({ length: 12 }, () => {
      const a = r() * Math.PI * 2
      const d = R * (0.22 + 0.6 * r())
      return {
        dx: Math.cos(a) * d,
        dy: Math.sin(a) * d,
        size: 2.5 + r() * 3.5,
        delay: r() * 140,
        dur: 480 + r() * 320,
      }
    })
    const stars = Array.from({ length: 12 }, () => ({
      left: 3 + r() * 94,
      top: 3 + r() * 94,
      size: 1.2 + r() * 2.2,
      delay: 60 + r() * 520,
    }))
    return { sparks, stars }
  }, [key, R])

  const box = { left: x - GLOW_PX / 2, top: y - GLOW_PX / 2, width: GLOW_PX, height: GLOW_PX }
  return (
    <div ref={ref} className={`theme-fx ${dawn ? 'is-dawn' : 'is-dusk'}`} aria-hidden="true">
      <div className="theme-ring" style={box} />
      {dawn && (
        <div
          ref={(el) => void el?.append(raysImage())}
          className="theme-rays"
          style={{ ...box, '--k': (2 * R) / GLOW_PX } as CSSProperties}
        />
      )}
      {!dawn &&
        parts.stars.map((s, i) => (
          <span
            key={i}
            className="theme-star"
            style={{
              left: `${s.left}%`,
              top: `${s.top}%`,
              width: s.size,
              height: s.size,
              animationDelay: `${s.delay}ms`,
            }}
          />
        ))}
      {parts.sparks.map((p, i) => (
        <span
          key={i}
          className="theme-spark"
          style={
            {
              left: x,
              top: y,
              width: p.size,
              height: p.size,
              '--dx': `${p.dx.toFixed(1)}px`,
              '--dy': `${p.dy.toFixed(1)}px`,
              animationDelay: `${p.delay}ms`,
              animationDuration: `${p.dur}ms`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  )
})

let rays: HTMLCanvasElement | null = null

/**
 * Sun rays: soft wedges that fade towards the edge. Drawn once, the first time
 * they are asked for (on the processor: it is a still picture), and reused.
 */
export function raysImage(): HTMLCanvasElement {
  if (rays) return rays
  rays = document.createElement('canvas')
  rays.width = rays.height = GLOW_PX
  const g = rays.getContext('2d', { willReadFrequently: true })
  if (!g) return rays
  const c = GLOW_PX / 2
  const rad = Math.PI / 180
  g.fillStyle = 'rgba(255, 238, 196, 0.06)'
  for (let a = 0; a < 360; a += 15) {
    // Four wedges, each narrower: brighter along the middle of the ray.
    for (const half of [4, 3, 2, 1]) {
      g.beginPath()
      g.moveTo(c, c)
      g.arc(c, c, c, (a - half) * rad, (a + half) * rad)
      g.fill()
    }
  }
  const fade = g.createRadialGradient(c, c, 0, c, c, c)
  fade.addColorStop(0.06, '#000')
  fade.addColorStop(0.45, 'rgba(0, 0, 0, 0.55)')
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = fade
  g.fillRect(0, 0, GLOW_PX, GLOW_PX)
  return rays
}

/** The paper inside a circle, beneath the garden. Moved by `runReveal`. */
export const ThemeDisc = forwardRef<HTMLDivElement, { fx: ThemeFxState }>(function ThemeDisc({ fx }, ref) {
  const { x, y, R, paper } = fx
  return (
    <div
      ref={ref}
      className="theme-disc"
      data-theme="day"
      aria-hidden="true"
      style={{ left: x - R, top: y - R, width: 2 * R, height: 2 * R }}
    >
      <div
        style={{
          left: R - x,
          top: R - y,
          width: innerWidth,
          height: innerHeight,
          transformOrigin: `${x}px ${y}px`,
          backgroundImage: paper,
          backgroundColor: 'var(--paper)',
        }}
      />
    </div>
  )
})

/**
 * Prepares the circle: the disc scales from the switch (or back into it) while its
 * paper scales the opposite way, so the paper stays still and only the round
 * edge moves. Everything is `transform`, so the GPU does it alone: the page
 * repaints nothing, not even if the main thread is busy.
 */
export function runReveal(
  fx: ThemeFxState,
  disc: HTMLElement,
  details: HTMLElement | null,
  dayUi: DayUi,
): Reveal {
  const { R, dawn } = fx
  // Sizes in geometric steps, close enough (8 %) that the two opposite scales,
  // interpolated on their own, cancel out to within 0.2 %.
  const N = 60
  const sizes = Array.from({ length: N + 1 }, (_, i) => S_MIN ** (1 - i / N))
  const steps = sizes.map((s, i) => ({ s, t: i === 0 ? 0 : whenReached(s) }))
  if (!dawn) steps.reverse().forEach((k) => (k.t = 1 - k.t))
  const timing: KeyframeAnimationOptions = { duration: THEME_REVEAL_MS, easing: 'linear', fill: 'both' }

  // The rim's light is brightest at 97 % (day) or 87 % (night) of its image:
  // stretched so that it falls on the edge.
  const rim = (2 * R) / GLOW_PX / (dawn ? 0.97 : 0.87)
  details?.querySelector('.theme-ring')?.animate(
    steps.map(({ s, t }) => ({ offset: t, transform: `scale(${rim * s})`, opacity: dawn ? 1 - 0.85 * s : 0.5 + 0.5 * s })),
    timing,
  )
  disc.firstElementChild?.animate(steps.map(({ s, t }) => ({ offset: t, transform: `scale(${1 / s})` })), timing)
  const circle = disc.animate(steps.map(({ s, t }) => ({ offset: t, transform: `scale(${s})` })), timing)
  const all = [disc, disc.firstElementChild, details?.querySelector('.theme-ring')].flatMap((el) => el?.getAnimations() ?? [])
  // Still at the first step, so the browser paints everything before it moves.
  all.forEach((a) => a.pause())
  return {
    finished: circle.finished,
    run(start) {
      all.forEach((a) => (a.startTime = start))
      dayUi.run(start)
      // The other details start together with the circle.
      details?.classList.add('is-run')
    },
  }
}

/** The circle, ready to run. */
export interface Reveal {
  /** Starts at a time of `performance.now()`: the one the engine (another thread) follows too. */
  run: (start: number) => void
  finished: Promise<unknown>
}

/** The panels and texts during the change. */
export interface DayUi {
  /** Starts with the circle, at a time of `performance.now()`. */
  run: (start: number) => void
  /** Leaves the page as it was, once it has its new theme. */
  clear: () => void
}

/**
 * Makes the panels and texts change as the edge of the circle reaches them. The
 * page itself is the night's while it lasts, whichever way the change goes, and
 * what is inside the circle is marked as day (`data-theme`):
 *  - the island and the loose texts are small: each changes once, when the edge
 *    crosses its middle;
 *  - the journey card is big enough to be seen half and half: a still copy by
 *    day lies over it, inside an arc that sweeps it.
 */
export function dayUiOf(app: HTMLElement, { x, y, R, dawn }: ThemeFxState): DayUi {
  const middle = (el: Element) => {
    const b = el.getBoundingClientRect()
    return { dx: b.left + b.width / 2 - x, dy: b.top + b.height / 2 - y, half: Math.hypot(b.width, b.height) / 2 }
  }
  const small = [...app.querySelectorAll<HTMLElement>('.margin, .readout > span, .echo, .island-wrap')].map((el) => {
    const { dx, dy } = middle(el)
    const t = whenReached(Math.min(1, Math.hypot(dx, dy) / R))
    if (!dawn) el.dataset.theme = 'day'
    return { el, at: (dawn ? t : 1 - t) * THEME_REVEAL_MS }
  })
  const card = app.querySelector<HTMLElement>('.journey')
  const cut = card && cutCard(app, card, { x, y, R, dawn }, middle(card))
  const timers: number[] = []
  return {
    run(start) {
      cut?.run(start)
      for (const { el, at } of small) {
        timers.push(
          window.setTimeout(() => {
            if (dawn) el.dataset.theme = 'day'
            else delete el.dataset.theme
          }, start + at - performance.now()),
        )
      }
    },
    clear() {
      timers.forEach((id) => window.clearTimeout(id))
      for (const { el } of small) delete el.dataset.theme
      cut?.box.remove()
    },
  }
}

/**
 * The copy of the card. The arc that cuts it is the circle as it is when it
 * crosses the middle of the card, and it only slides outwards: a few px off the
 * real circle at the corners, under the rim of light. Sliding, unlike scaling (or
 * an animated `clip-path`), paints the card once; the GPU does the rest.
 */
function cutCard(
  app: HTMLElement,
  card: HTMLElement,
  { x, y, R, dawn }: Pick<ThemeFxState, 'x' | 'y' | 'R' | 'dawn'>,
  { dx, dy, half }: { dx: number; dy: number; half: number },
) {
  const d = Math.hypot(dx, dy) || 1
  const r = Math.max(d, half)
  const copy = card.cloneNode(true) as HTMLElement
  const box = document.createElement('div')
  box.className = 'theme-ui'
  box.dataset.theme = 'day'
  box.inert = true
  box.setAttribute('aria-hidden', 'true')
  Object.assign(box.style, { left: `${x - r}px`, top: `${y - r}px`, width: `${2 * r}px`, height: `${2 * r}px` })
  // The page's own frame of reference, held still inside the arc.
  const page = document.createElement('div')
  Object.assign(page.style, {
    left: `${r - x}px`,
    top: `${r - y}px`,
    width: `${innerWidth}px`,
    height: `${innerHeight}px`,
  })
  page.append(copy)
  box.append(page)
  app.append(box)
  // What a copy does not carry: scroll and typed text.
  const still = [copy, ...copy.querySelectorAll<HTMLElement>('*')]
  ;[card, ...card.querySelectorAll<HTMLElement>('*')].forEach((from, i) => {
    const to = still[i]
    if (from.scrollTop || from.scrollLeft) to.scrollTo(from.scrollLeft, from.scrollTop)
    if (from instanceof HTMLInputElement) (to as HTMLInputElement).value = from.value
    to.removeAttribute('id')
  })
  // The edge at a distance e from the switch: an ease-in-out cubic in two halves.
  const slide = (sign: number) => {
    const to = (e: number) => `translate(${(sign * (e - r) * dx) / d}px, ${(sign * (e - r) * dy) / d}px)`
    return [
      { offset: 0, transform: to(dawn ? 0 : R), easing: 'cubic-bezier(0.3333, 0, 0.6667, 0)' },
      { offset: 0.5, transform: to(R / 2), easing: 'cubic-bezier(0.3333, 1, 0.6667, 1)' },
      { offset: 1, transform: to(dawn ? R : 0) },
    ]
  }
  const timing: KeyframeAnimationOptions = { duration: THEME_REVEAL_MS, fill: 'both' }
  const moves = [box.animate(slide(1), timing), page.animate(slide(-1), timing)]
  moves.forEach((a) => a.pause())
  return { box, run: (start: number) => moves.forEach((a) => (a.startTime = start)) }
}
