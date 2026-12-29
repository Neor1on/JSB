import { forwardRef, useMemo, type CSSProperties } from 'react'
import { rng } from '../engine/random'

/** Where and how the day / night change spreads. */
export interface ThemeFxState {
  /** Origin of the circle (the switch), in px. */
  x: number
  y: number
  /** Radius that covers the whole screen from the origin. */
  R: number
  /** true: day spreads out; false: daylight shrinks back (night). */
  dawn: boolean
  key: number
  /** The paper inside the circle: the new one (to day) or the old one (to night). */
  paper: { image: string; color: string }
}

/** Duration of the day / night circle, in ms. */
export const THEME_REVEAL_MS = 650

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
        <canvas
          ref={drawRays}
          className="theme-rays"
          width={GLOW_PX}
          height={GLOW_PX}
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

/** Sun rays, drawn once: soft wedges that fade towards the edge. */
function drawRays(canvas: HTMLCanvasElement | null) {
  const g = canvas?.getContext('2d')
  if (!g) return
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
}

/** The paper inside a circle, beneath the garden. Moved by `runReveal`. */
export const ThemeDisc = forwardRef<HTMLDivElement, { fx: ThemeFxState }>(function ThemeDisc({ fx }, ref) {
  const { x, y, R, paper } = fx
  return (
    <div
      ref={ref}
      className="theme-disc"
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
          backgroundImage: paper.image,
          backgroundColor: paper.color,
        }}
      />
    </div>
  )
})

/**
 * Runs the circle: the disc scales from the switch (or back into it) while its
 * paper scales the opposite way, so the paper stays still and only the round
 * edge moves. Everything is `transform`, so the GPU does it alone: the page
 * repaints nothing, not even if the main thread is busy.
 */
export function runReveal(fx: ThemeFxState, disc: HTMLElement, details: HTMLElement | null): Animation {
  const { R, dawn } = fx
  // Sizes in geometric steps, close enough (8 %) that the two opposite scales,
  // interpolated on their own, cancel out to within 0.2 %.
  const N = 60
  const sizes = Array.from({ length: N + 1 }, (_, i) => S_MIN ** (1 - i / N))
  // When each size is reached: the inverse of an ease-in-out cubic.
  const at = (s: number) => (s < 0.5 ? Math.cbrt(s / 4) : 1 - Math.cbrt(2 * (1 - s)) / 2)
  const steps = sizes.map((s, i) => ({ s, t: i === 0 ? 0 : at(s) }))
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
  // The other details start together with the circle.
  details?.classList.add('is-run')
  return disc.animate(steps.map(({ s, t }) => ({ offset: t, transform: `scale(${s})` })), timing)
}
