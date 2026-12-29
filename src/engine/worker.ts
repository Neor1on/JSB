/// <reference lib="webworker" />
import { GardenCore } from './GardenCore'
import { CORE_METHODS, type FromWorker, type ToWorker } from './protocol'

/**
 * The engine's own thread. It receives the transferred canvases
 * (OffscreenCanvas), creates the core and draws here, without competing with
 * the interface for the main thread: even if a frame is late, the island, the
 * menus and the text stay fluid.
 */
declare const self: DedicatedWorkerGlobalScope

let core: GardenCore | null = null
const allowed = new Set<string>(CORE_METHODS)

const post = (msg: FromWorker) => self.postMessage(msg)

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const msg = e.data
  try {
    if (msg.type === 'init') {
      core = new GardenCore(msg.canvases, msg.lang, (event) => post({ type: 'event', event }), {
        ...msg.opts,
      })
      if (msg.fontUrl) void loadFonts(msg.fontUrl).then(() => core?.fontsReady())
      return
    }
    if (msg.type === 'call' && core && allowed.has(msg.method)) {
      const fn = (core as unknown as Record<string, (...a: unknown[]) => unknown>)[msg.method]
      const value = fn.apply(core, msg.args)
      if (msg.id !== undefined) {
        const id = msg.id
        // Some methods answer later (setTheme: once the new ink is drawn).
        if (value instanceof Promise) void value.then((v) => post({ type: 'reply', id, value: v }))
        else post({ type: 'reply', id, value })
      }
    }
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}

/**
 * Fonts loaded by the page do not exist inside the Worker: the "EB Garamond"
 * italic (the same local file the page uses) is registered here, so the canvas
 * labels use the same typeface as the interface.
 */
async function loadFonts(url: string) {
  const fonts = (self as unknown as { fonts?: FontFaceSet }).fonts
  if (!fonts || typeof FontFace === 'undefined') return
  try {
    const face = await new FontFace('EB Garamond', `url(${url})`, { style: 'italic', weight: '400' }).load()
    fonts.add(face)
  } catch {
    /* without the font, labels fall back to Georgia */
  }
}
