import type { OpeningLine } from '../loader'
import labelFontUrl from '@fontsource/eb-garamond/files/eb-garamond-latin-400-italic.woff2?url'
import { GardenCore, type CoreEvent, type LifeSlot, type SearchResult, type ThemeSweep } from './GardenCore'
import type { Lang } from '../i18n'
import type { Theme } from './palette'
import type { CoreMethod, EngineOpts, FromWorker, ToWorker } from './protocol'

/**
 * What the interface sees of the engine, wherever it runs. In "worker" mode all
 * drawing happens on a separate thread; in "local" mode (browsers without
 * OffscreenCanvas) the same core runs on the main thread.
 */
export interface EngineHandle {
  readonly mode: 'worker' | 'local'
  reset(): void
  returnToPresent(): Promise<boolean>
  randomPath(): void
  searchPath(text: string): Promise<SearchResult>
  clearTrail(): void
  /** Takes the camera to decision `step` (1…total) of the marked path. */
  trailGo(step: number, slot?: LifeSlot): Promise<boolean>
  /** Marks another name's life in blue. */
  crossWith(text: string): Promise<SearchResult>
  /** "What if…?": another life from step `step`, taking option `option`. */
  whatIf(from: LifeSlot, step: number, option: number): Promise<SearchResult>
  clearSecond(): void
  /** How much the interface covers at the bottom, in px (to frame the steps). */
  setOcclusion(bottom: number, left?: number): void
  /** Language of the texts drawn in the garden. */
  setLang(lang: Lang): void
  /** Day or night. Resolves once a frame in the new ink is on screen. */
  setTheme(theme: Theme): Promise<void>
  /** Changes the ink with the day / night circle (see `ThemeSweep`). */
  sweepTheme(sweep: ThemeSweep): void
  /** Resolves once the garden is fully drawn on screen. */
  settled(): Promise<void>
  /** The path that leads to the present, as drawn on screen (for the opening). */
  openingLine(): Promise<OpeningLine>
  /** The opening is over: the drift may start. */
  begin(): void
  setAuto(on: boolean): void
  setSpeed(multiplier: number): void
  zoomBy(factor: number): void
  panBy(dx: number, dy: number): void
  /** Diagnostics: `await __garden.debug()` in the console. */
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

/** The label italic font file, served with the page. */
function fontUrl(): string {
  return new URL(labelFontUrl, location.href).href
}

export function createEngine(
  canvases: EngineCanvasElements,
  lang: Lang,
  onEvent: (e: CoreEvent) => void,
  opts: { autoEnabled: boolean; theme?: Theme; hold?: boolean },
): EngineHandle {
  const rect = canvases.main.getBoundingClientRect()
  const init: EngineOpts = {
    autoEnabled: opts.autoEnabled,
    theme: opts.theme,
    hold: opts.hold,
    cores: navigator.hardwareConcurrency || 4,
    W: rect.width,
    H: rect.height,
    dpr: window.devicePixelRatio || 1,
    handheld: window.matchMedia('(pointer: coarse)').matches,
    // Development only: `?timer` in the URL makes the engine independent of
    // requestAnimationFrame (useful for testing with the tab hidden).
    forceTimer: import.meta.env.DEV && new URLSearchParams(location.search).has('timer'),
  }

  // Hide empty layers so the browser does not composite them.
  const handleEvent = (e: CoreEvent) => {
    if (e.type === 'layers') {
      canvases.ghost.style.display = e.ghost ? '' : 'none'
      canvases.motes.style.display = e.motes ? '' : 'none'
    }
    onEvent(e)
  }

  const useWorker = supportsWorkerCanvas(canvases.main)
  const transport = useWorker
    ? workerTransport(canvases, lang, handleEvent, init)
    : localTransport(canvases, lang, handleEvent, init)

  // ───────── Input: DOM events are translated into canvas coordinates ─────────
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
    setOcclusion: (bottom, left = 0) => transport.call('setOcclusion', [bottom, left]),
    setLang: (l) => transport.call('setLang', [l]),
    sweepTheme: (sweep) => transport.call('sweepTheme', [sweep]),
    setTheme: (th) => transport.request<void>('setTheme', [th]),
    settled: () => transport.request<void>('settled', []),
    openingLine: () => transport.request<OpeningLine>('openingLine', []),
    begin: () => transport.call('begin', []),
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

/** The engine in a Web Worker: the canvases are transferred and drawing happens there. */
function workerTransport(
  canvases: EngineCanvasElements,
  lang: Lang,
  onEvent: (e: CoreEvent) => void,
  opts: EngineOpts,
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
    } else if (msg.type === 'error') console.error('[garden] engine:', msg.message)
  }

  const offscreen = {
    ghost: canvases.ghost.transferControlToOffscreen(),
    main: canvases.main.transferControlToOffscreen(),
    motes: canvases.motes.transferControlToOffscreen(),
  }
  const init: ToWorker = { type: 'init', canvases: offscreen, lang, opts, fontUrl: fontUrl() }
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

/** Fallback: the same core on the main thread (browsers without OffscreenCanvas). */
function localTransport(
  canvases: EngineCanvasElements,
  lang: Lang,
  onEvent: (e: CoreEvent) => void,
  opts: EngineOpts,
): Transport {
  const core = new GardenCore(canvases, lang, onEvent, opts)
  document.fonts?.ready.then(() => core.fontsReady())
  const invoke = (method: CoreMethod, args: unknown[]) =>
    (core as unknown as Record<string, (...a: unknown[]) => unknown>)[method].apply(core, args)
  return {
    call: (method, args) => void invoke(method, args),
    request: <T>(method: CoreMethod, args: unknown[]) => Promise.resolve(invoke(method, args) as T),
    dispose: () => core.dispose(),
  }
}
