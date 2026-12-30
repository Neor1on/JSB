import type { Lang } from '../i18n'
import type { CoreEvent } from './GardenCore'
import type { Theme } from './palette'

/**
 * Messages between the interface (main thread) and the engine (Web Worker).
 * The interface only sends commands and input events; the engine answers with
 * events and, for commands that return something, with a reply by `id`.
 */

/** Core methods the interface may call. */
export const CORE_METHODS = [
  'reset',
  'returnToPresent',
  'randomPath',
  'searchPath',
  'clearTrail',
  'trailGo',
  'crossWith',
  'whatIf',
  'clearSecond',
  'setOcclusion',
  'setLang',
  'setTheme',
  'sweepTheme',
  'settled',
  'openingLine',
  'begin',
  'setAuto',
  'setSpeed',
  'zoomBy',
  'panBy',
  'debug',
  'wheel',
  'pointerDown',
  'pointerMove',
  'pointerUp',
  'resize',
  'fontsReady',
] as const

export type CoreMethod = (typeof CORE_METHODS)[number]

/** Start-up options of the engine core. */
export interface EngineOpts {
  autoEnabled: boolean
  cores: number
  W: number
  H: number
  dpr: number
  /** Phone or tablet: drawn at a higher resolution (see `HANDHELD_DPR`). */
  handheld?: boolean
  forceTimer?: boolean
  /** Waits for `begin` before drifting (the page's opening is still playing). */
  hold?: boolean
  /** Day or night, from the first frame. */
  theme?: Theme
}

export interface InitMessage {
  type: 'init'
  canvases: { ghost: OffscreenCanvas; main: OffscreenCanvas; motes: OffscreenCanvas }
  lang: Lang
  opts: EngineOpts
  /** URL of the label font file, to load it inside the Worker. */
  fontUrl?: string
}

export interface CallMessage {
  type: 'call'
  method: CoreMethod
  args: unknown[]
  /** Present only when a reply is expected. */
  id?: number
}

export type ToWorker = InitMessage | CallMessage

export type FromWorker =
  | { type: 'event'; event: CoreEvent }
  | { type: 'reply'; id: number; value: unknown }
  | { type: 'error'; message: string }
