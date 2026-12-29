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
  /** The previous paper (background image and colour), shown during the change. */
  oldPaper: { image: string; color: string } | null
}

/** Duration of the day / night circle, in ms. */
export const THEME_REVEAL_MS = 650

/**
 * The details of the day / night change, drawn over the circle of light:
 * a rim of light on its edge, sun rays (day) or twinkling stars (night), and
 * sparks that fly out with the light (day) or are pulled back into the switch
 * (night). Only transform and opacity are animated, and everything exists only
 * while the change lasts. (The old paper beneath the garden, clipped by the
 * circle, lives in the stage: see App.tsx.) The animations wait (paused) until the parent adds
 * `is-run`, so they start together with the circle.
 */
export const ThemeFx = forwardRef<HTMLDivElement, { fx: ThemeFxState }>(function ThemeFx({ fx }, ref) {
  const { x, y, R, dawn, key } = fx
  const parts = useMemo(() => {
    const r = rng(key >>> 0)
    const sparks = Array.from({ length: 24 }, () => {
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
    const stars = Array.from({ length: 22 }, () => ({
      left: 3 + r() * 94,
      top: 3 + r() * 94,
      size: 1.2 + r() * 2.2,
      delay: 60 + r() * 520,
    }))
    return { sparks, stars }
  }, [key, R])

  // By day the rim sits just inside the growing circle; by night just outside
  // the shrinking one (a halo around the light going out).
  const S = R * (dawn ? 1 : 1.15)
  return (
    <div ref={ref} className={`theme-fx ${dawn ? 'is-dawn' : 'is-dusk'}`} aria-hidden="true">
      <div className="theme-ring" style={{ left: x - S, top: y - S, width: 2 * S, height: 2 * S }} />
      {dawn && <div className="theme-rays" style={{ left: x - R, top: y - R, width: 2 * R, height: 2 * R }} />}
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

/**
 * The edge of the circle as ink spreading on paper: a polygon whose outline
 * ripples and slowly changes shape. Precomputed once per change (keyframes for
 * a clip-path animation), with the easing baked in. With `hole`, the shape is
 * the whole screen minus the circle (an even-odd path).
 */
export function inkCircleFrames(
  x: number,
  y: number,
  R: number,
  grow: boolean,
  seed: number,
  hole?: { W: number; H: number },
): string[] {
  const N = 72
  const STEPS = 16
  const r = rng(seed >>> 0)
  const p1 = r() * 6.28
  const p2 = r() * 6.28
  const p3 = r() * 6.28
  // A slight overshoot of the final radius so the ripples never leave a corner uncovered.
  const Rf = R * 1.04
  const frames: string[] = []
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
    const s = grow ? e : 1 - e
    // Ripples are strongest halfway and vanish at the ends.
    const amp = 0.085 * Math.sin(Math.PI * s)
    const pts: string[] = []
    for (let j = 0; j < N; j++) {
      const th = (j / N) * Math.PI * 2
      const w =
        (Math.sin(3 * th + p1 + t * 2.4) + 0.6 * Math.sin(5 * th + p2 - t * 3.1) + 0.35 * Math.sin(9 * th + p3 + t * 4.3)) /
        1.95
      const rad = s * Rf * (1 + amp * w)
      pts.push(`${(x + Math.cos(th) * rad).toFixed(1)}px ${(y + Math.sin(th) * rad).toFixed(1)}px`)
    }
    if (hole) {
      const ring = pts.map((p) => p.replace(/px/g, '')).join(' L')
      frames.push(`path(evenodd, "M0 0 H${hole.W} V${hole.H} H0 Z M${ring} Z")`)
    } else {
      frames.push(`polygon(${pts.join(',')})`)
    }
  }
  return frames
}
