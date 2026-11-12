/**
 * Dibujo con WebGL2.
 *
 * `InkBatch` imita la pequeña parte de la API de Canvas 2D que usa el render
 * (trayectos con curvas de Bézier, trazos, elipses y texto), pero en lugar de
 * rasterizar cada curva en la CPU, la convierte en segmentos rectos y guarda
 * cada segmento como una «cápsula» (dos extremos, un grosor y un color).
 *
 * `GLStage` dibuja miles de cápsulas en UNA llamada instanciada: la GPU arma un
 * rectángulo por segmento y el fragment shader recorta una cápsula con bordes
 * suavizados (extremos redondeados, así las uniones entre segmentos no se ven).
 *
 * El texto no se puede dibujar así: se registra y se dibuja después en una capa
 * 2D liviana, encima.
 */

/**
 * Floats por instancia: x0, y0, x1, y1, medio grosor, r, g, b, a.
 * Un medio grosor NEGATIVO pide extremos redondos (manchas de tinta); positivo,
 * extremos rectos (segmentos de un trazo: así calzan borde con borde y no se
 * superponen, que con transparencia dejaría «cuentas» en cada unión).
 */
const STRIDE = 9

/** Un texto registrado para dibujar luego en la capa 2D. */
export interface TextOp {
  text: string
  x: number
  y: number
  font: string
  align: CanvasTextAlign
  baseline: CanvasTextBaseline
  color: string
  alpha: number
  /** Si se pidió con strokeText (el halo color papel). */
  stroke: boolean
  lineWidth: number
}

const colorCache = new Map<string, [number, number, number]>()

function parseColor(c: string): [number, number, number] {
  let v = colorCache.get(c)
  if (v) return v
  const m = c.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/)
  if (m) v = [+m[1] / 255, +m[2] / 255, +m[3] / 255]
  else if (c[0] === '#' && c.length >= 7) {
    v = [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255]
  } else v = [0, 0, 0]
  colorCache.set(c, v)
  return v
}

/**
 * Lote de cápsulas que se comporta como un contexto 2D mínimo. El render le
 * habla igual que a un lienzo común (strokeStyle, lineWidth, beginPath,
 * bezierCurveTo, stroke…).
 */
export class InkBatch {
  data = new Float32Array(STRIDE * 4096)
  count = 0
  texts: TextOp[] = []

  // Estado al estilo Canvas 2D.
  strokeStyle = '#000'
  fillStyle = '#000'
  lineWidth = 1
  globalAlpha = 1
  lineCap: CanvasLineCap = 'round'
  lineJoin: CanvasLineJoin = 'round'
  font = '14px serif'
  textAlign: CanvasTextAlign = 'start'
  textBaseline: CanvasTextBaseline = 'alphabetic'

  /** Píxeles de dispositivo por px CSS (para no dibujar líneas más finas que un píxel). */
  dpr = 1

  private path: number[] = [] // x0,y0,x1,y1,x2,y2,x3,y3 por curva; NaN marca moveTo
  private penX = 0
  private penY = 0
  private ellipses: number[] = [] // cx, cy, rx, ry, rot

  /** Vacía el lote: se llama al empezar a reconstruir un dibujo. */
  reset() {
    this.count = 0
    this.texts.length = 0
  }

  // ───── API de contexto 2D que usa el render ─────

  setTransform(a: number) {
    this.dpr = a || 1
  }
  clearRect() {}
  beginPath() {
    this.path.length = 0
    this.ellipses.length = 0
  }
  moveTo(x: number, y: number) {
    this.penX = x
    this.penY = y
  }
  bezierCurveTo(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) {
    this.path.push(this.penX, this.penY, x1, y1, x2, y2, x3, y3)
    this.penX = x3
    this.penY = y3
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, rot: number) {
    this.ellipses.push(cx, cy, rx, ry, rot)
  }
  arc(cx: number, cy: number, r: number) {
    this.ellipses.push(cx, cy, r, r, 0)
  }

  stroke() {
    const [r, g, b] = parseColor(this.strokeStyle)
    let hw = this.lineWidth / 2
    let alpha = this.globalAlpha
    // Una línea más fina que un píxel se dibuja de un píxel y más transparente:
    // así conserva su «peso» visual sin parpadear.
    const minHw = 0.5 / this.dpr
    if (hw < minHw) {
      alpha *= hw / minHw
      hw = minHw
    }
    if (alpha <= 0.003) return
    const p = this.path
    for (let i = 0; i < p.length; i += 8) {
      this.tessellate(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5], p[i + 6], p[i + 7], hw, r, g, b, alpha)
    }
    // Contornos de círculos y elipses (el anillo de los nodos del sendero buscado).
    const e = this.ellipses
    for (let i = 0; i < e.length; i += 5) {
      const [cx, cy, rx, ry, rot] = [e[i], e[i + 1], e[i + 2], e[i + 3], e[i + 4]]
      const n = Math.max(12, Math.min(48, Math.ceil((Math.PI * (rx + ry)) / 4)))
      const cr = Math.cos(rot)
      const sr = Math.sin(rot)
      let px = cx + rx * cr
      let py = cy + rx * sr
      for (let k = 1; k <= n; k++) {
        const t = (k / n) * Math.PI * 2
        const ex = rx * Math.cos(t)
        const ey = ry * Math.sin(t)
        const qx = cx + ex * cr - ey * sr
        const qy = cy + ex * sr + ey * cr
        this.push(px, py, qx, qy, hw, r, g, b, alpha)
        px = qx
        py = qy
      }
    }
  }

  fill() {
    const [r, g, b] = parseColor(this.fillStyle)
    const a = this.globalAlpha
    const e = this.ellipses
    for (let i = 0; i < e.length; i += 5) {
      const cx = e[i]
      const cy = e[i + 1]
      const rx = e[i + 2]
      const ry = e[i + 3]
      const rot = e[i + 4]
      // Una elipse se aproxima con una cápsula: largo = diferencia de radios.
      const big = Math.max(rx, ry)
      const small = Math.min(rx, ry)
      const ang = rx >= ry ? rot : rot + Math.PI / 2
      const h = big - small
      const dx = Math.cos(ang) * h
      const dy = Math.sin(ang) * h
      this.push(cx - dx, cy - dy, cx + dx, cy + dy, -small, r, g, b, a)
    }
  }

  fillText(text: string, x: number, y: number) {
    this.texts.push(this.textOp(text, x, y, false))
  }
  strokeText(text: string, x: number, y: number) {
    this.texts.push(this.textOp(text, x, y, true))
  }
  drawImage() {
    // Los sellos no hacen falta con WebGL: el render no los usa en este modo.
  }

  // ───── Interno ─────

  private textOp(text: string, x: number, y: number, stroke: boolean): TextOp {
    return {
      text,
      x,
      y,
      font: this.font,
      align: this.textAlign,
      baseline: this.textBaseline,
      color: stroke ? this.strokeStyle : this.fillStyle,
      alpha: this.globalAlpha,
      stroke,
      lineWidth: this.lineWidth,
    }
  }

  /** Convierte una cúbica en segmentos: más cuanto más larga es en pantalla. */
  private tessellate(
    x0: number, y0: number, x1: number, y1: number,
    x2: number, y2: number, x3: number, y3: number,
    hw: number, r: number, g: number, b: number, a: number,
  ) {
    const len = Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2)
    const n = Math.max(1, Math.min(40, Math.ceil(len / 14)))
    let px = x0
    let py = y0
    for (let i = 1; i <= n; i++) {
      const t = i / n
      const u = 1 - t
      const w0 = u * u * u
      const w1 = 3 * u * u * t
      const w2 = 3 * u * t * t
      const w3 = t * t * t
      const qx = w0 * x0 + w1 * x1 + w2 * x2 + w3 * x3
      const qy = w0 * y0 + w1 * y1 + w2 * y2 + w3 * y3
      this.push(px, py, qx, qy, hw, r, g, b, a)
      px = qx
      py = qy
    }
  }

  private push(x0: number, y0: number, x1: number, y1: number, hw: number, r: number, g: number, b: number, a: number) {
    if (this.count * STRIDE + STRIDE > this.data.length) {
      const next = new Float32Array(this.data.length * 2)
      next.set(this.data)
      this.data = next
    }
    const o = this.count * STRIDE
    const d = this.data
    d[o] = x0
    d[o + 1] = y0
    d[o + 2] = x1
    d[o + 3] = y1
    d[o + 4] = hw
    d[o + 5] = r
    d[o + 6] = g
    d[o + 7] = b
    d[o + 8] = a
    this.count++
  }
}

const VERT = `#version 300 es
in vec2 a_corner;
in vec2 a_p0;
in vec2 a_p1;
in float a_hw;
in vec4 a_color;
uniform vec2 u_res;
uniform vec3 u_xform;
uniform float u_soft;
out vec2 v_local;
out float v_len;
out float v_hw;
out float v_caps;
out vec4 v_color;
void main() {
  vec2 p0 = a_p0 * u_xform.x + u_xform.yz;
  vec2 p1 = a_p1 * u_xform.x + u_xform.yz;
  float caps = a_hw < 0.0 ? 1.0 : 0.0;
  float hw = abs(a_hw) * u_xform.x;
  vec2 d = p1 - p0;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float pad = hw + u_soft;
  // Con extremos rectos, el rectángulo no se estira a lo largo: los segmentos
  // vecinos comparten exactamente el borde.
  float ext = pad * caps;
  float along = mix(-ext, len + ext, a_corner.x);
  float side = a_corner.y * pad;
  vec2 pos = p0 + dir * along + nrm * side;
  v_local = vec2(along, side);
  v_len = len;
  v_hw = hw;
  v_caps = caps;
  v_color = a_color;
  vec2 clip = pos / u_res * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`

const FRAG = `#version 300 es
precision highp float;
in vec2 v_local;
in float v_len;
in float v_hw;
in float v_caps;
in vec4 v_color;
uniform float u_soft;
uniform float u_alpha;
out vec4 o;
void main() {
  // Distancia al segmento: con extremos redondos, una cápsula; con extremos
  // rectos, solo cuenta la distancia lateral.
  float dx = max(max(-v_local.x, v_local.x - v_len), 0.0) * v_caps;
  float dist = length(vec2(dx, v_local.y));
  float cover = clamp((v_hw - dist) / u_soft + 0.5, 0.0, 1.0);
  float a = v_color.a * cover * u_alpha;
  o = vec4(v_color.rgb * a, a);
}`

interface Layer {
  vao: WebGLVertexArrayObject
  buf: WebGLBuffer
  count: number
}

/**
 * ¿Se puede dibujar con WebGL2? Se prueba en un lienzo descartable: si se le
 * pidiera WebGL al lienzo real y después fallara, ese lienzo ya no admitiría el
 * respaldo en 2D.
 */
export function webglWorks(): boolean {
  try {
    const probe =
      typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(4, 4) : document.createElement('canvas')
    const gl = probe.getContext('webgl2') as WebGL2RenderingContext | null
    if (!gl) return false
    new GLStage(gl)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

/** El lienzo WebGL: sube lotes de cápsulas y los dibuja. */
export class GLStage {
  private prog: WebGLProgram
  private quad: WebGLBuffer
  private loc: Record<string, WebGLUniformLocation | null> = {}
  private layers = new Map<string, Layer>()

  constructor(private gl: WebGL2RenderingContext) {
    this.prog = link(gl, VERT, FRAG)
    for (const u of ['u_res', 'u_xform', 'u_soft', 'u_alpha']) this.loc[u] = gl.getUniformLocation(this.prog, u)
    this.quad = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    // Cuatro esquinas de un rectángulo: x = 0…1 a lo largo, y = −1…1 a lo ancho.
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA) // alfa premultiplicado
  }

  /** Sube (o reemplaza) el contenido de una capa. */
  upload(name: string, batch: InkBatch) {
    const gl = this.gl
    let layer = this.layers.get(name)
    if (!layer) {
      const vao = gl.createVertexArray()!
      const buf = gl.createBuffer()!
      gl.bindVertexArray(vao)
      const aCorner = gl.getAttribLocation(this.prog, 'a_corner')
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
      gl.enableVertexAttribArray(aCorner)
      gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 0, 0)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      const bytes = STRIDE * 4
      const attr = (name: string, size: number, offset: number) => {
        const l = gl.getAttribLocation(this.prog, name)
        gl.enableVertexAttribArray(l)
        gl.vertexAttribPointer(l, size, gl.FLOAT, false, bytes, offset * 4)
        gl.vertexAttribDivisor(l, 1)
      }
      attr('a_p0', 2, 0)
      attr('a_p1', 2, 2)
      attr('a_hw', 1, 4)
      attr('a_color', 4, 5)
      gl.bindVertexArray(null)
      layer = { vao, buf, count: 0 }
      this.layers.set(name, layer)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, layer.buf)
    gl.bufferData(gl.ARRAY_BUFFER, batch.data.subarray(0, batch.count * STRIDE), gl.DYNAMIC_DRAW)
    layer.count = batch.count
  }

  /** Limpia el lienzo entero. */
  clear(pixelW: number, pixelH: number) {
    const gl = this.gl
    gl.viewport(0, 0, pixelW, pixelH)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  /**
   * Dibuja una capa. `xform` = [escala, tx, ty] lleva sus coordenadas a la
   * pantalla (para deslizar el fantasma sin reconstruirlo). `soft` es el ancho
   * del borde suavizado en px CSS: ~1 px de dispositivo para líneas nítidas,
   * más para el fantasma desenfocado.
   */
  draw(name: string, W: number, H: number, xform: [number, number, number], soft: number, alpha: number) {
    const layer = this.layers.get(name)
    if (!layer || layer.count === 0) return
    const gl = this.gl
    gl.useProgram(this.prog)
    gl.uniform2f(this.loc.u_res, W, H)
    gl.uniform3f(this.loc.u_xform, xform[0], xform[1], xform[2])
    gl.uniform1f(this.loc.u_soft, soft)
    gl.uniform1f(this.loc.u_alpha, alpha)
    gl.bindVertexArray(layer.vao)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, layer.count)
    gl.bindVertexArray(null)
  }
}

function link(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram {
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type)!
    gl.shaderSource(sh, src)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) ?? 'shader')
    return sh
  }
  const p = gl.createProgram()!
  gl.attachShader(p, compile(gl.VERTEX_SHADER, vs))
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs))
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'program')
  return p
}

/** Dibuja en un contexto 2D los textos registrados por un lote. */
export function drawTexts(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, texts: TextOp[]) {
  for (const t of texts) {
    ctx.font = t.font
    ctx.textAlign = t.align
    ctx.textBaseline = t.baseline
    ctx.globalAlpha = t.alpha
    if (t.stroke) {
      ctx.lineJoin = 'round'
      ctx.lineWidth = t.lineWidth
      ctx.strokeStyle = t.color
      ctx.strokeText(t.text, t.x, t.y)
    } else {
      ctx.fillStyle = t.color
      ctx.fillText(t.text, t.x, t.y)
    }
  }
  ctx.globalAlpha = 1
}
