import type { Fan, FanPath } from './fan'
import { smoothstep } from './random'
import type { Ctx2D } from './renderer'

/**
 * The other life, at every decision after the two part. It reads from left to
 * right, like the garden: the previous decision of the other life (the guest)
 * comes forward from the background and turns from sepia to that life's ink, and
 * the branch it took leads to where that life is now. Where the lives meet,
 * that is the decision on screen (the host), and both go on along the same
 * branch, drawn as wherever two lives share one: a fillet on each side. Where
 * they are apart, it is a small decision of its own.
 *
 * Everything is placed relative to the host's fan, so it moves and scales with
 * the garden. It is about forty curves, redrawn only while it is arriving or
 * the camera moves.
 */

/** Length of the arrival, in seconds. */
export const MEETING_S = 3
/** Progress at which a life that does not touch this decision has arrived. */
export const APART_T = 0.5
/** Framing with the other life beside: a little farther, with room on the left. */
export const MEETING_ZOOM = 0.85
export const MEETING_CENTRE = 0.2

type Rgb = readonly [number, number, number]

export interface MeetingScene {
  /** The host's fan and the branch both would take. */
  host: Fan
  index: number
  /** The guest's previous decision and the branch it took there. */
  guest: Fan
  guestIndex: number
  /** The guest's own decision at this stage and its branch (drawn if they are apart). */
  own: Fan
  ownIndex: number
  /** Screen position (px) of the host's node, and its height. */
  ox: number
  oy: number
  S: number
  /** Progress of the arrival, 0…1. */
  t: number
  /** Whether the lives meet here: both take the same branch. */
  meets: boolean
  /** Whose life it is, what they chose before and what they choose now. */
  label: string
  before: string
  now: string
  /** Written under the branch they share. */
  both: string
  /** Left edge (px) of the part of the screen the card does not cover. */
  minX: number
  /** Colours: the background garden's ink, the guest's life and the paper. */
  sepia: Rgb
  ink: string
  halo: string
}

/** Where the guest's fan rests, and where it comes from (host heights from its node). */
const REST = { x: -0.74, y: 0.28, size: 0.46 }
/** Height of the decision the other life has for itself. */
const OWN_SIZE = 0.2
const FAR = { x: -0.52, y: 0.46, size: 0.2 }
/** Stroke widths of a branch, from the node to the tip (as in the renderer). */
const TAPER = [1.75, 1.35, 1, 0.68]
/** Width of a life's branch, and of the fillet beneath the other life's. */
const LIFE_WIDTH = 1.95
const FILLET = 2.1

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Strokes the stretch 0…t of a cubic (de Casteljau). */
function partial(c: Ctx2D, p: readonly number[], t: number) {
  if (t <= 0) return
  const [x0, y0, x1, y1, x2, y2, x3, y3] = p
  const ax = lerp(x0, x1, t), ay = lerp(y0, y1, t)
  const bx = lerp(x1, x2, t), by = lerp(y1, y2, t)
  const cx = lerp(x2, x3, t), cy = lerp(y2, y3, t)
  const dx = lerp(ax, bx, t), dy = lerp(ay, by, t)
  const ex = lerp(bx, cx, t), ey = lerp(by, cy, t)
  c.moveTo(x0, y0)
  c.bezierCurveTo(ax, ay, dx, dy, lerp(dx, ex, t), lerp(dy, ey, t))
}

/** Strokes a branch up to `t` (0…1 of its four segments), each with its width. */
function branch(c: Ctx2D, p: FanPath, ox: number, oy: number, S: number, width: number, t = 1) {
  for (let s = 0; s < 4; s++) {
    const g = p.seg
    const i = s * 6
    const x0 = s ? g[i - 2] : 0
    const y0 = s ? g[i - 1] : 0
    const pts = [x0, y0, g[i], g[i + 1], g[i + 2], g[i + 3], g[i + 4], g[i + 5]].map((v, k) => (k % 2 ? oy : ox) + v * S)
    c.lineWidth = width * TAPER[s]
    c.beginPath()
    partial(c, pts, Math.min(1, t * 4 - s))
    c.stroke()
  }
}

function toRgb(css: string): Rgb {
  const m = css.match(/\d+/g)!
  return [+m[0], +m[1], +m[2]]
}

/** Draws the other life. `W`: screen width, to keep the labels in view. */
export function drawMeeting(c: Ctx2D, m: MeetingScene, W: number) {
  const { S, ox, oy, t } = m
  // Too far or too close it would be a smudge or an endless line.
  const alpha = smoothstep(50, 130, S) * (1 - smoothstep(2200, 3600, S))
  if (alpha <= 0.01 || t <= 0) return

  const near = smoothstep(0, 0.5, t)
  const gx = ox + lerp(FAR.x, REST.x, near) * S
  const gy = oy + lerp(FAR.y, REST.y, near) * S
  const gs = lerp(FAR.size, REST.size, near) * S
  const ink = toRgb(m.ink)
  const tone = `rgb(${m.sepia.map((v, k) => Math.round(lerp(v, ink[k], near))).join(', ')})`
  const shown = alpha * smoothstep(0, 0.12, t)
  c.lineCap = 'round'

  // The other life's branch, bending until it touches the decision.
  const p = m.guest.paths[m.guestIndex]
  const width = lerp(1.1, LIFE_WIDTH, near)
  c.strokeStyle = tone
  c.globalAlpha = shown * lerp(0.45, 0.95, near)
  branch(c, p, gx, gy, gs, width)
  const tx = gx + p.x1 * gs
  const ty = gy + p.y1 * gs
  if (m.meets) {
    const bend = (ox - tx) * 0.55
    c.lineWidth = width * TAPER[3]
    c.beginPath()
    partial(c, [tx, ty, tx + bend, ty, ox - bend, oy, ox, oy], smoothstep(0.42, 0.68, t))
    c.stroke()
  } else {
    // It leads to a decision of its own.
    const open = smoothstep(0.32, 0.5, t)
    const size = OWN_SIZE * S * open
    if (open > 0) {
      branch(c, m.own.paths[m.ownIndex], tx, ty, size, width)
      c.globalAlpha = shown * 0.4
      for (const q of m.own.paths) if (q.index !== m.ownIndex) branch(c, q, tx, ty, size, 0.7)
      c.globalAlpha = shown * 0.95
      c.lineWidth = 1.4
      c.beginPath()
      c.arc(tx, ty, 5, 0, Math.PI * 2)
      c.stroke()
    }
  }

  // Both along the same branch.
  const along = m.meets ? smoothstep(0.66, 1, t) : 0
  if (along > 0) branch(c, m.host.paths[m.index], ox, oy, S, LIFE_WIDTH * FILLET, along)

  // The decision they share: a ring that stays and another that spreads once.
  const touch = m.meets ? smoothstep(0.64, 0.7, t) : 0
  if (touch > 0) {
    const r = 2.6 + Math.min(5, S * 0.008) + 6.5
    c.lineWidth = 1.4
    c.globalAlpha = alpha * touch * 0.95
    c.beginPath()
    c.arc(ox, oy, r, 0, Math.PI * 2)
    c.stroke()
    const wave = smoothstep(0.66, 0.95, t)
    if (wave < 1) {
      c.globalAlpha = alpha * touch * (1 - wave) * 0.7
      c.beginPath()
      c.arc(ox, oy, r + wave * 34, 0, Math.PI * 2)
      c.stroke()
    }
  }

  // The rest of its fan: the paths that life did not take.
  c.strokeStyle = tone
  c.globalAlpha = shown * 0.34
  for (const q of m.guest.paths) if (q.index !== p.index) branch(c, q, gx, gy, gs, 0.8)

  const la = alpha * smoothstep(0.3, 0.5, t) * smoothstep(140, 220, S)
  if (la > 0.02) {
    // In Canvas 2D the curves go beneath the garden, but the name goes on top.
    c.globalCompositeOperation = 'source-over'
    c.font = 'italic 13.5px "EB Garamond", Georgia, serif'
    c.textAlign = 'left'
    c.textBaseline = 'bottom'
    c.lineJoin = 'round'
    c.lineWidth = 5
    c.strokeStyle = m.halo
    c.fillStyle = m.ink
    const write = (text: string, x: number, y: number, a = 1) => {
      if (a <= 0.02) return
      // A rough width is enough to keep it off the edges (a batch cannot measure).
      const w = text.length * 6
      const back = c.textAlign === 'right' ? w : c.textAlign === 'center' ? w / 2 : 0
      const at = Math.max(m.minX + 10 + back, Math.min(W - 10 - (w - back), x))
      c.globalAlpha = la * a * 0.9
      c.strokeText(text, at, y)
      c.globalAlpha = la * a
      c.fillText(text, at, y)
    }
    // The name above the fan. Where they meet, how that life got here and, under
    // the branch both take, that they do. Apart, what it chooses meanwhile.
    write(m.label, gx + 0.1 * gs, gy - 0.5 * gs - 6)
    if (m.meets) {
      write(m.before, gx + p.xs * gs, gy + p.y * gs - 5)
      const q = m.host.paths[m.index]
      c.textAlign = 'center'
      write(m.both, ox + ((q.xs + q.x1) / 2) * S, oy + ((q.y + q.y1) / 2) * S + 21, smoothstep(0.85, 1, t))
    } else {
      c.textAlign = 'right'
      write(m.now, ox - 0.05 * S, ty + (OWN_SIZE / 2) * S + 20)
    }
  }
  c.globalAlpha = 1
}
