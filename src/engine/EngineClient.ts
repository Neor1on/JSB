import labelFontUrl from '@fontsource/eb-garamond/files/eb-garamond-latin-400-italic.woff2?url'
import { GardenCore, type CoreEvent, type LifeSlot, type SearchResult } from './GardenCore'
import type { CoreMethod, FromWorker, ToWorker } from './protocol'

/**
 * Lo que la interfaz ve del motor, corra donde corra. En modo «worker» todo el
 * dibujo ocurre en un hilo aparte; en modo «local» (navegadores sin
 * OffscreenCanvas) el mismo núcleo corre en el hilo principal.
 */
export interface EngineHandle {
  readonly mode: 'worker' | 'local'
  reset(): void
  returnToPresent(): Promise<boolean>
  randomPath(): void
  searchPath(text: string): Promise<SearchResult>
  clearTrail(): void
  /** Lleva la cámara a la decisión `step` (1…total) del sendero marcado. */
  trailGo(step: number, slot?: LifeSlot): Promise<boolean>
  /** Marca en azul la vida de otro nombre. */
  crossWith(text: string): Promise<SearchResult>
  /** «¿Y si…?»: otra vida desde el paso `step`, tomando la opción `option`. */
  whatIf(from: LifeSlot, step: number, option: number): Promise<SearchResult>
  clearSecond(): void
  /** Cuánto tapa la interfaz abajo, en px (para encuadrar los pasos). */
  setOcclusion(bottom: number): void
  setAuto(on: boolean): void
  setSpeed(multiplier: number): void
  zoomBy(factor: number): void
  panBy(dx: number, dy: number): void
  /** Diagnóstico: `await __garden.debug()` en la consola. */
  debug(): Promise<unknown>
  dispose(): void
}

export interface EngineCanvasElements {
  ghost: HTMLCanvasElement
  main: HTMLCanvasElement
  motes: HTMLCanvasElement
}

interface Transport {
  call(method: CoreMethod, args: unknown[]): void
  request<T>(method: CoreMethod, args: unknown[]): Promise<T>
  dispose(): void
}

function supportsWorkerCanvas(c: HTMLCanvasElement): boolean {
  return (
    typeof Worker !== 'undefined' &&
    typeof c.transferControlToOffscreen === 'function' &&
    typeof OffscreenCanvasRenderingContext2D !== 'undefined'
  )
}

/** El archivo de la itálica de los rótulos, servido junto con la página. */
function fontUrl(): string {
  return new URL(labelFontUrl, location.href).href
}

export function createEngine(
  canvases: EngineCanvasElements,
  fragments: readonly string[],
  onEvent: (e: CoreEvent) => void,
  opts: { autoEnabled: boolean },
): EngineHandle {
  const rect = canvases.main.getBoundingClientRect()
  const init = {
    autoEnabled: opts.autoEnabled,
    cores: navigator.hardwareConcurrency || 4,
    W: rect.width,
    H: rect.height,
    dpr: window.devicePixelRatio || 1,
    // Solo en desarrollo: `?timer` en la URL hace que el motor no dependa de
    // requestAnimationFrame (útil para probar con la pestaña oculta).
    forceTimer: import.meta.env.DEV && new URLSearchParams(location.search).has('timer'),
  }

  // Ocultar las capas vacías para que el navegador no las componga.
  const handleEvent = (e: CoreEvent) => {
    if (e.type === 'layers') {
      canvases.ghost.style.display = e.ghost ? '' : 'none'
      canvases.motes.style.display = e.motes ? '' : 'none'
    }
    onEvent(e)
  }

  const useWorker = supportsWorkerCanvas(canvases.main)
  const transport = useWorker
    ? workerTransport(canvases, fragments, handleEvent, init)
    : localTransport(canvases, fragments, handleEvent, init)

  // ───────── Entrada: los eventos del DOM se traducen a coordenadas del lienzo ─────────
  const el = canvases.main
  const local = (e: { clientX: number; clientY: number }) => {
    const r = el.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  const onWheel = (e: WheelEvent) => {
    e.preventDefault()
    transport.call('wheel', [...local(e), e.deltaY, e.deltaMode, e.ctrlKey])
  }
  const onDown = (e: PointerEvent) => {
    el.setPointerCapture(e.pointerId)
    transport.call('pointerDown', [e.pointerId, ...local(e)])
  }
  const onMove = (e: PointerEvent) => {
    if (!el.hasPointerCapture(e.pointerId)) return
    transport.call('pointerMove', [e.pointerId, ...local(e)])
  }
  const onUp = (e: PointerEvent) => transport.call('pointerUp', [e.pointerId])
  el.addEventListener('wheel', onWheel, { passive: false })
  el.addEventListener('pointerdown', onDown)
  el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerup', onUp)
  el.addEventListener('pointercancel', onUp)

  const resizeObs = new ResizeObserver(() => {
    const r = el.getBoundingClientRect()
    transport.call('resize', [r.width, r.height, window.devicePixelRatio || 1])
  })
  resizeObs.observe(el)

  return {
    mode: useWorker ? 'worker' : 'local',
    reset: () => transport.call('reset', []),
    returnToPresent: () => transport.request<boolean>('returnToPresent', []),
    randomPath: () => transport.call('randomPath', []),
    searchPath: (text) => transport.request<SearchResult>('searchPath', [text]),
    clearTrail: () => transport.call('clearTrail', []),
    trailGo: (step, slot) => transport.request<boolean>('trailGo', slot === undefined ? [step] : [step, slot]),
    crossWith: (text) => transport.request<SearchResult>('crossWith', [text]),
    whatIf: (from, step, option) => transport.request<SearchResult>('whatIf', [from, step, option]),
    clearSecond: () => transport.call('clearSecond', []),
    setOcclusion: (bottom) => transport.call('setOcclusion', [bottom]),
    setAuto: (on) => transport.call('setAuto', [on]),
    setSpeed: (m) => transport.call('setSpeed', [m]),
    zoomBy: (f) => transport.call('zoomBy', [f]),
    panBy: (dx, dy) => transport.call('panBy', [dx, dy]),
    debug: () => transport.request('debug', []),
    dispose: () => {
      resizeObs.disconnect()
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      transport.dispose()
    },
  }
}

/** El motor en un Web Worker: los lienzos se transfieren y se dibuja allá. */
function workerTransport(
  canvases: EngineCanvasElements,
  fragments: readonly string[],
  onEvent: (e: CoreEvent) => void,
  opts: { autoEnabled: boolean; cores: number; W: number; H: number; dpr: number; forceTimer?: boolean },
): Transport {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  const pending = new Map<number, (v: unknown) => void>()
  let nextId = 1

  worker.onmessage = (e: MessageEvent<FromWorker>) => {
    const msg = e.data
    if (msg.type === 'event') onEvent(msg.event)
    else if (msg.type === 'reply') {
      pending.get(msg.id)?.(msg.value)
      pending.delete(msg.id)
    } else if (msg.type === 'error') console.error('[jardín] motor:', msg.message)
  }

  const offscreen = {
    ghost: canvases.ghost.transferControlToOffscreen(),
    main: canvases.main.transferControlToOffscreen(),
    motes: canvases.motes.transferControlToOffscreen(),
  }
  const init: ToWorker = { type: 'init', canvases: offscreen, fragments, opts, fontUrl: fontUrl() }
  worker.postMessage(init, [offscreen.ghost, offscreen.main, offscreen.motes])

  return {
    call: (method, args) => worker.postMessage({ type: 'call', method, args } satisfies ToWorker),
    request: <T>(method: CoreMethod, args: unknown[]) =>
      new Promise<T>((resolve) => {
        const id = nextId++
        pending.set(id, resolve as (v: unknown) => void)
        worker.postMessage({ type: 'call', method, args, id } satisfies ToWorker)
      }),
    dispose: () => worker.terminate(),
  }
}

/** Respaldo: el mismo núcleo en el hilo principal (navegadores sin OffscreenCanvas). */
function localTransport(
  canvases: EngineCanvasElements,
  fragments: readonly string[],
  onEvent: (e: CoreEvent) => void,
  opts: { autoEnabled: boolean; cores: number; W: number; H: number; dpr: number; forceTimer?: boolean },
): Transport {
  const core = new GardenCore(canvases, fragments, onEvent, opts)
  document.fonts?.ready.then(() => core.fontsReady())
  const invoke = (method: CoreMethod, args: unknown[]) =>
    (core as unknown as Record<string, (...a: unknown[]) => unknown>)[method].apply(core, args)
  return {
    call: (method, args) => void invoke(method, args),
    request: <T>(method: CoreMethod, args: unknown[]) => Promise.resolve(invoke(method, args) as T),
    dispose: () => core.dispose(),
  }
}
