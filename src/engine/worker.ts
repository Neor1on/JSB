/// <reference lib="webworker" />
import { GardenCore } from './GardenCore'
import { CORE_METHODS, type FromWorker, type ToWorker } from './protocol'

/**
 * Hilo aparte del motor. Recibe los lienzos ya transferidos (OffscreenCanvas),
 * crea el núcleo y dibuja aquí, sin competir con la interfaz por el hilo
 * principal: aunque un cuadro tarde, la isla, los menús y el texto siguen fluidos.
 */
declare const self: DedicatedWorkerGlobalScope

let core: GardenCore | null = null
const allowed = new Set<string>(CORE_METHODS)

const post = (msg: FromWorker) => self.postMessage(msg)

self.onmessage = (e: MessageEvent<ToWorker>) => {
  const msg = e.data
  try {
    if (msg.type === 'init') {
      core = new GardenCore(msg.canvases, msg.fragments, (event) => post({ type: 'event', event }), {
        ...msg.opts,
      })
      if (msg.fontCss) void loadFonts(msg.fontCss).then(() => core?.fontsReady())
      return
    }
    if (msg.type === 'call' && core && allowed.has(msg.method)) {
      const fn = (core as unknown as Record<string, (...a: unknown[]) => unknown>)[msg.method]
      const value = fn.apply(core, msg.args)
      if (msg.id !== undefined) post({ type: 'reply', id: msg.id, value })
    }
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) })
  }
}

/**
 * Las tipografías cargadas en la página no existen dentro del Worker: se leen
 * las caras de «EB Garamond» itálica de la hoja de Google Fonts y se registran
 * aquí, para que los rótulos del lienzo usen la misma letra que la interfaz.
 */
async function loadFonts(cssUrl: string) {
  const fonts = (self as unknown as { fonts?: FontFaceSet }).fonts
  if (!fonts || typeof FontFace === 'undefined') return
  try {
    const css = await (await fetch(cssUrl)).text()
    const blocks = css.match(/@font-face\s*{[^}]*}/g) ?? []
    const loads: Promise<void>[] = []
    for (const block of blocks) {
      if (!/font-family:\s*'EB Garamond'/.test(block) || !/font-style:\s*italic/.test(block)) continue
      if (!/font-weight:\s*400/.test(block)) continue
      const url = block.match(/url\(([^)]+)\)/)?.[1]
      if (!url) continue
      const range = block.match(/unicode-range:\s*([^;]+);/)?.[1]
      const face = new FontFace('EB Garamond', `url(${url})`, {
        style: 'italic',
        weight: '400',
        ...(range ? { unicodeRange: range } : {}),
      })
      loads.push(
        face.load().then((f) => {
          fonts.add(f)
        }),
      )
    }
    await Promise.allSettled(loads)
  } catch {
    /* sin la tipografía, los rótulos usan Georgia */
  }
}
