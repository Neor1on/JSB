import type { CoreEvent } from './GardenCore'

/**
 * Mensajes entre la interfaz (hilo principal) y el motor (Web Worker).
 * La interfaz solo envía comandos y eventos de entrada; el motor responde con
 * eventos y, para los comandos que devuelven algo, con una respuesta por `id`.
 */

/** Métodos del núcleo que se pueden invocar desde la interfaz. */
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

export interface InitMessage {
  type: 'init'
  canvases: { ghost: OffscreenCanvas; main: OffscreenCanvas; motes: OffscreenCanvas }
  fragments: readonly string[]
  opts: { autoEnabled: boolean; cores: number; W: number; H: number; dpr: number; forceTimer?: boolean }
  /** Hoja de estilos de Google Fonts, para cargar la tipografía de los rótulos dentro del Worker. */
  fontUrl?: string
}

export interface CallMessage {
  type: 'call'
  method: CoreMethod
  args: unknown[]
  /** Presente solo si se espera una respuesta. */
  id?: number
}

export type ToWorker = InitMessage | CallMessage

export type FromWorker =
  | { type: 'event'; event: CoreEvent }
  | { type: 'reply'; id: number; value: unknown }
  | { type: 'error'; message: string }
