import { rng } from './engine/random'

/**
 * Papel envejecido: manchas de óxido («foxing») concentradas hacia los bordes.
 * Se generan una sola vez y se componen dentro del fondo estático (ver
 * backdrop.ts), así que no cuestan nada por cuadro.
 */
export function makeFoxingCanvas(seed = 1709): HTMLCanvasElement | null {
  const W = 1200
  const H = 800
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')
  if (!g) return null
  const r = rng(seed)

  for (let i = 0; i < 46; i++) {
    // Solo cerca de los bordes, más densas en las esquinas: el centro queda limpio.
    let x = r() * W
    let y = r() * H
    const side = Math.floor(r() * 4)
    const depth = (r() ** 2.6) * 0.1
    if (side === 0) x = depth * W
    if (side === 1) x = W - depth * W
    if (side === 2) y = depth * H
    if (side === 3) y = H - depth * H
    const rad = 1.5 + (r() ** 3.5) * 11
    const a = 0.08 + r() * 0.14
    const grad = g.createRadialGradient(x, y, 0, x, y, rad)
    // Centro más claro y borde más oscuro, en tono óxido, como las manchas reales.
    grad.addColorStop(0, `rgba(176, 118, 56, ${a * 0.45})`)
    grad.addColorStop(0.75, `rgba(150, 96, 42, ${a})`)
    grad.addColorStop(1, 'rgba(150, 96, 42, 0)')
    g.fillStyle = grad
    g.beginPath()
    g.ellipse(x, y, rad, rad * (0.7 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2)
    g.fill()
  }

  // Un aro tenue, como el de una taza apoyada hace mucho.
  const cx = W * (0.78 + r() * 0.1)
  const cy = H * (0.12 + r() * 0.1)
  g.strokeStyle = 'rgba(140, 94, 44, 0.06)'
  g.lineWidth = 5
  g.beginPath()
  g.arc(cx, cy, 70, 0.3, Math.PI * 1.85)
  g.stroke()

  return c
}

/** Números romanos para las notas al margen. */
export function roman(n: number): string {
  const table: Array<[number, string]> = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ]
  let out = ''
  let v = Math.floor(Math.abs(n))
  for (const [k, s] of table) {
    while (v >= k) {
      out += s
      v -= k
    }
  }
  return out
}
