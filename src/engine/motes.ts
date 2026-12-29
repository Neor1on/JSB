/**
 * Fireflies: specks of warm light floating in front of and behind the garden.
 * They react to camera motion with parallax according to their depth, so when
 * zooming in they flow outwards and give a sense of travel.
 */
import { makeCanvas, type Ctx2D } from './renderer'

interface Mote {
  x: number
  y: number
  /** Depth 0.2 (far) … 1 (near): how much the camera affects them. */
  z: number
  size: number
  phase: number
  speed: number
}


export class Motes {
  private motes: Mote[] = []
  private sprite: ReturnType<typeof makeCanvas>
  private W = 1
  private H = 1

  constructor(private ctx: Ctx2D) {
    this.sprite = makeSprite()
  }

  private count = 40
  /** Brightness: on the night paper the fireflies glow more. */
  glow = 1
  private cleared = false

  resize(W: number, H: number) {
    this.W = W
    this.H = H
    this.setCount(this.count)
  }

  /** Number of fireflies: set by the quality control. */
  setCount(n: number) {
    this.count = n
    while (this.motes.length > n) this.motes.pop()
    while (this.motes.length < n) {
      this.motes.push(this.spawn(Math.random() * 2 - 1, Math.random() * 2 - 1))
    }
  }

  private spawn(nx: number, ny: number): Mote {
    const z = 0.2 + Math.random() * 0.8
    return {
      x: (nx * this.W) / 2,
      y: (ny * this.H) / 2,
      z,
      size: 2.2 + z * (1.5 + 3.5 * Math.random()),
      phase: Math.random() * Math.PI * 2,
      speed: 0.4 + Math.random() * 0.8,
    }
  }

  /** `ratio`: camera magnification this frame; (dx, dy): shift in px. */
  update(dt: number, time: number, ratio: number, dx: number, dy: number) {
    const hw = this.W / 2
    const hh = this.H / 2
    for (let i = 0; i < this.motes.length; i++) {
      const m = this.motes[i]
      const r = Math.pow(ratio, m.z * 0.8)
      m.x = m.x * r + dx * m.z * 0.8
      m.y = m.y * r + dy * m.z * 0.8
      // Their own slow drift, as in the air of an evening.
      m.x += Math.sin(time * 0.21 * m.speed + m.phase) * 6 * dt
      m.y += Math.cos(time * 0.17 * m.speed + m.phase * 1.3) * 5 * dt - 1.2 * dt

      const out = Math.abs(m.x) > hw + 40 || Math.abs(m.y) > hh + 40
      if (out) {
        if (ratio > 1.0005) {
          // Zooming in: they are reborn near the centre and flow outwards.
          this.motes[i] = this.spawn((Math.random() * 2 - 1) * 0.35, (Math.random() * 2 - 1) * 0.35)
        } else if (ratio < 0.9995) {
          // Zooming out: they come in from the edges.
          const edge = Math.random() < 0.5
          const s = Math.random() < 0.5 ? -1 : 1
          this.motes[i] = edge
            ? this.spawn(s * 1.05, Math.random() * 2 - 1)
            : this.spawn(Math.random() * 2 - 1, s * 1.05)
        } else {
          this.motes[i] = this.spawn(Math.random() * 2 - 1, Math.random() * 2 - 1)
        }
      }
    }
  }

  render(dpr: number, time: number) {
    const { ctx } = this
    if (this.motes.length === 0) {
      // Without fireflies there is no need to clear the canvas every frame.
      if (!this.cleared) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
        this.cleared = true
      }
      return
    }
    this.cleared = false
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, this.W, this.H)
    this.draw(time)
  }

  /** Draws the fireflies without clearing first (when they share a layer with other drawings). */
  draw(time: number) {
    const { ctx } = this
    const cx = this.W / 2
    const cy = this.H / 2
    for (const m of this.motes) {
      const twinkle = 0.5 + 0.5 * Math.sin(time * 1.3 * m.speed + m.phase)
      ctx.globalAlpha = Math.min(1, (0.12 + 0.45 * twinkle * twinkle) * (0.3 + 0.5 * m.z) * this.glow)
      const s = m.size
      ctx.drawImage(this.sprite, cx + m.x - s, cy + m.y - s, s * 2, s * 2)
    }
    ctx.globalAlpha = 1
  }
}

function makeSprite() {
  const c = makeCanvas(64, 64)
  const g = c.getContext('2d') as Ctx2D
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255, 226, 168, 1)')
  grad.addColorStop(0.14, 'rgba(232, 182, 104, 0.75)')
  grad.addColorStop(0.42, 'rgba(214, 158, 84, 0.14)')
  grad.addColorStop(1, 'rgba(214, 158, 84, 0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return c
}
