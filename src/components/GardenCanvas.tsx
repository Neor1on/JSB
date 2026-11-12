import { useEffect, useRef } from 'react'
import { createEngine, type EngineHandle } from '../engine/EngineClient'
import type { CoreEvent } from '../engine/GardenCore'
import { FRAGMENTS } from '../content'

interface Props {
  onEvent: (e: CoreEvent) => void
  autoEnabled: boolean
  onReady: (engine: EngineHandle | null) => void
}

/**
 * Tres capas: el jardín de fondo (a baja resolución), el jardín principal y las
 * luciérnagas. Los lienzos se crean en cada montaje porque, una vez cedidos al
 * Worker (transferControlToOffscreen), no se pueden volver a ceder.
 */
export function GardenCanvas({ onEvent, autoEnabled, onReady }: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const onEventRef = useRef(onEvent)
  onEventRef.current = onEvent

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
    const main = make(
      'layer-main',
      'Fractal de decisiones: cada punto se abre en muchos senderos curvos y cada sendero vuelve a abrirse, sin principio ni final.',
    )
    const motes = make('layer-motes')

    const engine = createEngine({ ghost, main, motes }, FRAGMENTS, (e) => onEventRef.current(e), {
      autoEnabled,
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
    // El motor se crea una sola vez por montaje; los cambios pasan por su API.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return <div ref={hostRef} className="layers" />
}
