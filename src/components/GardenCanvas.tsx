import { useEffect, useRef } from 'react'
import { createEngine, type EngineHandle } from '../engine/EngineClient'
import type { CoreEvent } from '../engine/GardenCore'
import type { Lang } from '../i18n'
import type { Theme } from '../engine/palette'

interface Props {
  /** Initial language (later changes go through the engine's API). */
  lang: Lang
  /** Initial theme, so the first frame is already drawn in the right ink. */
  theme: Theme
  /** Accessible description of the drawing. */
  label: string
  onEvent: (e: CoreEvent) => void
  autoEnabled: boolean
  onReady: (engine: EngineHandle | null) => void
}

/**
 * Three layers: the background garden (at low resolution), the main garden and
 * the fireflies. The canvases are created on each mount because, once handed
 * to the Worker (transferControlToOffscreen), they cannot be handed over again.
 */
export function GardenCanvas({ lang, theme, label, onEvent, autoEnabled, onReady }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent
  const mainRef = useRef<HTMLCanvasElement | null>(null)
  useEffect(() => {
    mainRef.current?.setAttribute('aria-label', label)
  }, [label])

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const make = (cls: string, label?: string) => {
      const c = document.createElement('canvas')
      c.className = `layer ${cls}`
      if (label) {
        c.setAttribute('role', 'img')
        c.setAttribute('aria-label', label)
      } else {
        c.setAttribute('aria-hidden', 'true')
      }
      host.appendChild(c)
      return c
    }
    const ghost = make('layer-ghost')
    const main = make('layer-main', label)
    mainRef.current = main
    const motes = make('layer-motes')

    const engine = createEngine({ ghost, main, motes }, lang, (e) => onEventRef.current(e), {
      autoEnabled,
      theme,
      hold: true,
    })
    onReady(engine)
    if (import.meta.env.DEV) (window as unknown as { __garden: EngineHandle }).__garden = engine
    return () => {
      engine.dispose()
      onReady(null)
      ghost.remove()
      main.remove()
      motes.remove()
    }
    // The engine is created once per mount; changes go through its API.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={hostRef} className="layers" />
}
