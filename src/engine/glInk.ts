/**
 * Drawing with WebGL2.
 *
 * `InkBatch` imitates the small part of the Canvas 2D API the renderer uses
 * (paths with Bézier curves, strokes, ellipses and text). It rasterises nothing
 * on the CPU: each Bézier curve is stored as is (four points, a width and a
 * colour) and the GPU walks it; blots and rings are stored as "capsules" (two
 * ends, a width and a colour).
 *
 * `GLStage` draws everything in two instanced calls per layer. For curves, the
 * vertex shader evaluates the Bézier at several points and builds a ribbon as
 * wide as the stroke. Each curve carries its number of segments according to
 * its on-screen length; its spare vertices fold onto the last point and the
 * GPU discards them without rasterising anything. That keeps the drawing order
 * (the red path stays on top) and wastes no segments on tiny curves.
 *
 * Text cannot be drawn this way: it is recorded and drawn afterwards on a light
 * 2D layer on top.
 */

/**
 * Floats per instance: x0, y0, x1, y1, half width, r, g, b, a.
 * A NEGATIVE half width asks for round ends (ink blots); positive, square ends
 * (segments of a stroke: they fit edge to edge and do not overlap, which with
 * transparency would leave "beads" at every joint).
 */
const STRIDE = 9

/** Floats per curve: x0, y0, x1, y1, x2, y2, x3, y3, half width, r, g, b, a, segments. */
const CSTRIDE = 14
/** Maximum segments of a curve (those of the longest). */
const MAX_STEPS = 32
/**
 * Segments by on-screen length: one every ~5 px, between 2 and 32. The paths
 * bend sharply near the node, so longer ones show their corners. More segments
 * add no vertices (each curve always runs all of them; the spare ones fold). On
 * sharper screens they are shorter still: the error grows with the square of
 * the length, hence the root.
 */
function stepsFor(len: number, dpr: number) {
  return Math.max(2, Math.min(MAX_STEPS, Math.ceil((len * Math.sqrt(Math.max(1, dpr))) / 5)))
}

/** A growable buffer of floats. */
class Buf {
  data: Float32Array
  count = 0
  constructor(
    readonly stride: number,
    initial: number,
  ) {
    this.data = new Float32Array(stride * initial)
  }
  /** Returns the offset where a new instance is written. */
  next(): number {
    if ((this.count + 1) * this.stride > this.data.length) {
      const grown = new Float32Array(this.data.length * 2)
      grown.set(this.data)
      this.data = grown
    }
    return this.count++ * this.stride
  }
}

/** A text recorded to be drawn later on the 2D layer. */
export interface TextOp {
  text: string
  x: number
  y: number
  font: string
  align: CanvasTextAlign
  baseline: CanvasTextBaseline
  color: string
  alpha: number
  /** Whether it came from strokeText (the paper-coloured halo). */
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
 * A batch of capsules that behaves like a minimal 2D context. The renderer
 * talks to it as to an ordinary canvas (strokeStyle, lineWidth, beginPath,
 * bezierCurveTo, stroke…).
 */
export class InkBatch {
  /** Capsules: ink blots and ring outlines. */
  caps = new Buf(STRIDE, 1024)
  /** Bézier curves, in the order they are stroked. */
  curves = new Buf(CSTRIDE, 4096)
  texts: TextOp[] = []

  /** Total instances (for diagnostics). */
  get count() {
    return this.caps.count + this.curves.count
  }

  // Canvas 2D style state.
  strokeStyle = '#000'
  fillStyle = '#000'
  lineWidth = 1
  globalAlpha = 1
  lineCap: CanvasLineCap = 'round'
  lineJoin: CanvasLineJoin = 'round'
  font = '14px serif'
  textAlign: CanvasTextAlign = 'start'
  textBaseline: CanvasTextBaseline = 'alphabetic'

  /** Device pixels per CSS px (so no line is drawn thinner than a pixel). */
  dpr = 1

  private path: number[] = [] // x0,y0,x1,y1,x2,y2,x3,y3 per curve; NaN marks moveTo
  private penX = 0
  private penY = 0
  private ellipses: number[] = [] // cx, cy, rx, ry, rot

  /** Empties the batch: called when a drawing starts being rebuilt. */
  reset() {
    this.caps.count = 0
    this.curves.count = 0
    this.texts.length = 0
  }

  // ───── 2D context API the renderer uses ─────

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
    // A line thinner than a pixel is drawn one pixel wide and more transparent:
    // it keeps its visual "weight" without flickering.
    const minHw = 0.5 / this.dpr
    if (hw < minHw) {
      alpha *= hw / minHw
      hw = minHw
    }
    if (alpha <= 0.003) return
    const p = this.path
    for (let i = 0; i < p.length; i += 8) {
      const len =
        Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) +
        Math.hypot(p[i + 4] - p[i + 2], p[i + 5] - p[i + 3]) +
        Math.hypot(p[i + 6] - p[i + 4], p[i + 7] - p[i + 5])
      const buf = this.curves
      const o = buf.next()
      const d = buf.data
      for (let k = 0; k < 8; k++) d[o + k] = p[i + k]
      d[o + 8] = hw
      d[o + 9] = r
      d[o + 10] = g
      d[o + 11] = b
      d[o + 12] = alpha
      d[o + 13] = stepsFor(len, this.dpr)
    }
    // Outlines of circles and ellipses (the ring on the nodes of the marked path).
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
      // An ellipse is approximated by a capsule: length = difference of radii.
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
    // Stamps are not needed with WebGL: the renderer does not use them in this mode.
  }

  // ───── Internal ─────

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

  private push(x0: number, y0: number, x1: number, y1: number, hw: number, r: number, g: number, b: number, a: number) {
    const o = this.caps.next()
    const d = this.caps.data
    d[o] = x0
    d[o + 1] = y0
    d[o + 2] = x1
    d[o + 3] = y1
    d[o + 4] = hw
    d[o + 5] = r
    d[o + 6] = g
    d[o + 7] = b
    d[o + 8] = a
  }
}

/**
 * While day and night change, both inks are on screen: one inside the circle
 * and the other outside. Each colour of the old palette is turned into its
 * counterpart by the vertex shader (the lives' inks one to one, the rest along
 * the scale from far to near) and the fragment shader picks by position.
 */
export interface Sweep {
  /** Far, near, first life and second life: 4 × rgb (0…1), old and new. */
  from: Float32Array
  to: Float32Array
  /** Centre and radius of the circle (CSS px), and whether the new ink is inside. */
  x: number
  y: number
  r: number
  inside: boolean
  /** Layer opacity in the new palette. */
  alpha: number
}

const SWEEP_VERT = `
uniform bool u_sweep;
uniform vec3 u_from[4];
uniform vec3 u_to[4];
out vec3 v_other;
vec3 counterpart(vec3 c) {
  if (distance(c, u_from[2]) < 0.01) return u_to[2];
  if (distance(c, u_from[3]) < 0.01) return u_to[3];
  vec3 d = u_from[1] - u_from[0];
  return mix(u_to[0], u_to[1], clamp(dot(c - u_from[0], d) / dot(d, d), 0.0, 1.0));
}`

const SWEEP_FRAG = `
uniform bool u_sweep;
uniform vec4 u_circle; // centre and radius in device px; w = 1 if the new ink is inside
uniform float u_alpha2;
in vec3 v_other;
vec4 ink(vec4 c, float cover, float alpha) {
  vec3 rgb = c.rgb;
  if (u_sweep) {
    float k = clamp(u_circle.z - distance(gl_FragCoord.xy, u_circle.xy) + 0.5, 0.0, 1.0);
    if (u_circle.w < 0.5) k = 1.0 - k;
    rgb = mix(rgb, v_other, k);
    alpha = mix(alpha, u_alpha2, k);
  }
  float a = c.a * cover * alpha;
  return vec4(rgb * a, a);
}`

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
${SWEEP_VERT}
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
  // With square ends, the rectangle is not stretched lengthwise: neighbouring
  // segments share exactly the same edge.
  float ext = pad * caps;
  float along = mix(-ext, len + ext, a_corner.x);
  float side = a_corner.y * pad;
  vec2 pos = p0 + dir * along + nrm * side;
  v_local = vec2(along, side);
  v_len = len;
  v_hw = hw;
  v_caps = caps;
  v_color = a_color;
  v_other = u_sweep ? counterpart(a_color.rgb) : a_color.rgb;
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
${SWEEP_FRAG}
out vec4 o;
void main() {
  // Distance to the segment: with round ends, a capsule; with square ends,
  // only the lateral distance counts.
  float dx = max(max(-v_local.x, v_local.x - v_len), 0.0) * v_caps;
  float dist = length(vec2(dx, v_local.y));
  float cover = clamp((v_hw - dist) / u_soft + 0.5, 0.0, 1.0);
  o = ink(v_color, cover, u_alpha);
}`

/**
 * Curve vertex shader: each instance is a cubic Bézier. gl_VertexID picks the
 * point (t) and the side of the ribbon; the normal comes from the derivative.
 * Ends are square: consecutive curves share the point and the tangent, so the
 * ribbon continues seamlessly.
 */
const CURVE_VERT = `#version 300 es
in vec4 a_a;
in vec4 a_b;
in float a_hw;
in vec4 a_color;
in float a_steps;
uniform vec2 u_res;
uniform vec3 u_xform;
uniform float u_soft;
out float v_side;
out float v_hw;
out vec4 v_color;
${SWEEP_VERT}
void main() {
  // Spare vertices (segment > a_steps) all land at t = 1: triangles with no
  // area, which the GPU discards.
  float t = min(float(gl_VertexID / 2) / a_steps, 1.0);
  float side = (gl_VertexID % 2 == 0) ? -1.0 : 1.0;
  vec2 p0 = a_a.xy * u_xform.x + u_xform.yz;
  vec2 p1 = a_a.zw * u_xform.x + u_xform.yz;
  vec2 p2 = a_b.xy * u_xform.x + u_xform.yz;
  vec2 p3 = a_b.zw * u_xform.x + u_xform.yz;
  float u = 1.0 - t;
  vec2 pos = u * u * u * p0 + 3.0 * u * u * t * p1 + 3.0 * u * t * t * p2 + t * t * t * p3;
  vec2 d = 3.0 * u * u * (p1 - p0) + 6.0 * u * t * (p2 - p1) + 3.0 * t * t * (p3 - p2);
  if (dot(d, d) < 1e-8) d = p3 - p0;
  if (dot(d, d) < 1e-8) d = vec2(1.0, 0.0);
  vec2 nrm = normalize(vec2(-d.y, d.x));
  float hw = a_hw * u_xform.x;
  float pad = hw + u_soft;
  pos += nrm * side * pad;
  v_side = side * pad;
  v_hw = hw;
  v_color = a_color;
  v_other = u_sweep ? counterpart(a_color.rgb) : a_color.rgb;
  vec2 clip = pos / u_res * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`

const CURVE_FRAG = `#version 300 es
precision highp float;
in float v_side;
in float v_hw;
in vec4 v_color;
uniform float u_soft;
uniform float u_alpha;
${SWEEP_FRAG}
out vec4 o;
void main() {
  float cover = clamp((v_hw - abs(v_side)) / u_soft + 0.5, 0.0, 1.0);
  o = ink(v_color, cover, u_alpha);
}`

interface Part {
  vao: WebGLVertexArrayObject
  buf: WebGLBuffer
  count: number
}

/** A layer: its curves and its capsules. */
interface Layer {
  caps: Part
  curves: Part
}

/**
 * Can WebGL2 be used? It is tested on a throwaway canvas: if WebGL were
 * requested from the real canvas and then failed, that canvas would no longer
 * accept the 2D fallback.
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

const UNIFORMS = ['u_res', 'u_xform', 'u_soft', 'u_alpha', 'u_sweep', 'u_from', 'u_to', 'u_circle', 'u_alpha2']

/** The WebGL canvas: uploads batches and draws them. */
export class GLStage {
  private prog: WebGLProgram
  private curveProg: WebGLProgram
  private quad: WebGLBuffer
  private loc: Record<string, WebGLUniformLocation | null> = {}
  private cloc: Record<string, WebGLUniformLocation | null> = {}
  private layers = new Map<string, Layer>()

  constructor(private gl: WebGL2RenderingContext) {
    this.prog = link(gl, VERT, FRAG)
    this.curveProg = link(gl, CURVE_VERT, CURVE_FRAG)
    for (const u of UNIFORMS) {
      this.loc[u] = gl.getUniformLocation(this.prog, u)
      this.cloc[u] = gl.getUniformLocation(this.curveProg, u)
    }
    this.quad = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    // Four corners of a rectangle: x = 0…1 lengthwise, y = −1…1 across.
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA) // premultiplied alpha
  }

  /** Uploads (or replaces) a layer's content. */
  upload(name: string, batch: InkBatch) {
    const gl = this.gl
    let layer = this.layers.get(name)
    if (!layer) {
      layer = { caps: this.capsPart(), curves: this.curvePart() }
      this.layers.set(name, layer)
    }
    const put = (part: Part, buf: Buf) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, part.buf)
      gl.bufferData(gl.ARRAY_BUFFER, buf.data.subarray(0, buf.count * buf.stride), gl.DYNAMIC_DRAW)
      part.count = buf.count
    }
    put(layer.caps, batch.caps)
    put(layer.curves, batch.curves)
  }

  private capsPart(): Part {
    const gl = this.gl
    const vao = gl.createVertexArray()!
    const buf = gl.createBuffer()!
    gl.bindVertexArray(vao)
    const aCorner = gl.getAttribLocation(this.prog, 'a_corner')
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad)
    gl.enableVertexAttribArray(aCorner)
    gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    const attr = instanced(gl, this.prog, STRIDE)
    attr('a_p0', 2, 0)
    attr('a_p1', 2, 2)
    attr('a_hw', 1, 4)
    attr('a_color', 4, 5)
    gl.bindVertexArray(null)
    return { vao, buf, count: 0 }
  }

  private curvePart(): Part {
    const gl = this.gl
    const vao = gl.createVertexArray()!
    const buf = gl.createBuffer()!
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    const attr = instanced(gl, this.curveProg, CSTRIDE)
    attr('a_a', 4, 0)
    attr('a_b', 4, 4)
    attr('a_hw', 1, 8)
    attr('a_color', 4, 9)
    attr('a_steps', 1, 13)
    gl.bindVertexArray(null)
    return { vao, buf, count: 0 }
  }

  /** Clears the whole canvas. */
  clear(pixelW: number, pixelH: number) {
    const gl = this.gl
    gl.viewport(0, 0, pixelW, pixelH)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
  }

  /**
   * Draws a layer. `xform` = [scale, tx, ty] maps its coordinates to the
   * screen (to slide the ghost without rebuilding it). `soft` is the width of
   * the antialiased edge in CSS px: ~1 device px for crisp lines, more for the
   * blurred ghost.
   */
  draw(name: string, W: number, H: number, xform: [number, number, number], soft: number, alpha: number, sweep?: Sweep) {
    const layer = this.layers.get(name)
    if (!layer) return
    const gl = this.gl
    // Curves first (the paths), then the capsules (blots and rings).
    gl.useProgram(this.curveProg)
    gl.uniform2f(this.cloc.u_res, W, H)
    gl.uniform3f(this.cloc.u_xform, xform[0], xform[1], xform[2])
    gl.uniform1f(this.cloc.u_soft, soft)
    gl.uniform1f(this.cloc.u_alpha, alpha)
    this.sweepUniforms(this.cloc, W, sweep)
    if (layer.curves.count > 0) {
      gl.bindVertexArray(layer.curves.vao)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (MAX_STEPS + 1), layer.curves.count)
    }
    if (layer.caps.count > 0) {
      gl.useProgram(this.prog)
      gl.uniform2f(this.loc.u_res, W, H)
      gl.uniform3f(this.loc.u_xform, xform[0], xform[1], xform[2])
      gl.uniform1f(this.loc.u_soft, soft)
      gl.uniform1f(this.loc.u_alpha, alpha)
      this.sweepUniforms(this.loc, W, sweep)
      gl.bindVertexArray(layer.caps.vao)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, layer.caps.count)
    }
    gl.bindVertexArray(null)
  }

  private sweepUniforms(loc: Record<string, WebGLUniformLocation | null>, W: number, s?: Sweep) {
    const gl = this.gl
    gl.uniform1i(loc.u_sweep, s ? 1 : 0)
    if (!s) return
    const k = gl.drawingBufferWidth / W
    gl.uniform3fv(loc.u_from, s.from)
    gl.uniform3fv(loc.u_to, s.to)
    gl.uniform4f(loc.u_circle, s.x * k, gl.drawingBufferHeight - s.y * k, s.r * k, s.inside ? 1 : 0)
    gl.uniform1f(loc.u_alpha2, s.alpha)
  }
}

/** Declares per-instance attributes of an interleaved buffer. */
function instanced(gl: WebGL2RenderingContext, prog: WebGLProgram, stride: number) {
  return (name: string, size: number, offset: number) => {
    const l = gl.getAttribLocation(prog, name)
    if (l < 0) return
    gl.enableVertexAttribArray(l)
    gl.vertexAttribPointer(l, size, gl.FLOAT, false, stride * 4, offset * 4)
    gl.vertexAttribDivisor(l, 1)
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

/**
 * Draws on a 2D context the texts recorded by a batch. `recolor` turns a
 * text's colour into another one (the other theme's, while day and night change).
 */
export function drawTexts(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  texts: TextOp[],
  recolor: (c: string, t: TextOp) => string = (c) => c,
) {
  for (const t of texts) {
    ctx.font = t.font
    ctx.textAlign = t.align
    ctx.textBaseline = t.baseline
    ctx.globalAlpha = t.alpha
    if (t.stroke) {
      ctx.lineJoin = 'round'
      ctx.lineWidth = t.lineWidth
      ctx.strokeStyle = recolor(t.color, t)
      ctx.strokeText(t.text, t.x, t.y)
    } else {
      ctx.fillStyle = recolor(t.color, t)
      ctx.fillText(t.text, t.x, t.y)
    }
  }
  ctx.globalAlpha = 1
}
