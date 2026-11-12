import { useCallback, useEffect, useRef, useState } from 'react'
import { GardenCanvas } from './components/GardenCanvas'
import { Island, type SpeedOption } from './components/Island'
import { ECHOES, queryKind } from './content'
import type { EngineHandle } from './engine/EngineClient'
import type { CoreEvent, EngineStatus } from './engine/GardenCore'
import { Soundscape } from './engine/soundscape'
import { Backdrop, DUSK_STEPS } from './backdrop'
import { roman } from './paper'
import { STAGE_LABEL, stageOf } from './lifeTexts'

const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Todas un 40 % más rápidas que en la versión anterior. */
const SPEEDS: readonly SpeedOption[] = [
  { id: 'muy-lenta', label: 'Muy lenta', multiplier: 0.5 },
  { id: 'lenta', label: 'Lenta', multiplier: 0.85 },
  { id: 'media', label: 'Media', multiplier: 1.4 },
  { id: 'rapida', label: 'Rápida', multiplier: 2.5 },
]
const SPEED_KEY = 'jardin.velocidad'

/** La preferencia de velocidad se recuerda en este navegador (si se puede). */
function loadSpeed(): string {
  try {
    const v = localStorage.getItem(SPEED_KEY)
    if (v && SPEEDS.some((o) => o.id === v)) return v
  } catch {
    /* almacenamiento no disponible */
  }
  return 'media'
}

/** Cada cuántas decisiones aparece un eco en pantalla. */
const ECHO_EVERY = 3

function marginLeft(level: number) {
  const stage = STAGE_LABEL[stageOf(level)]
  if (level === 0) return `Presente · ${stage}`
  return level > 0 ? `Decisión ${roman(level)} · ${stage}` : `${roman(level)} antes del presente · ${stage}`
}

function folio(seed: number) {
  const h = (seed >>> 0).toString(16).padStart(8, '0')
  return `Folio ${h.slice(0, 4)}·${h.slice(4)}`
}

function levelText(level: number) {
  if (level === 0) return 'Presente'
  const n = Math.abs(level)
  const word = n === 1 ? 'decisión' : 'decisiones'
  return level > 0 ? `${n} ${word} adelante` : `${n} ${word} atrás`
}

function magnitudeExponent(m: number) {
  return Math.abs(m) < 0.05 ? '0' : m.toFixed(1).replace('-', '−').replace('.', ',')
}

export default function App() {
  const engineRef = useRef<EngineHandle | null>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<Backdrop | null>(null)
  const soundRef = useRef<Soundscape | null>(null)
  const levelRef = useRef(0)
  const movingRef = useRef(true)
  /** Si la deriva avanza de verdad: se apaga también cuando el mouse la frena. */
  const [running, setRunning] = useState(!prefersReducedMotion)
  const runningRef = useRef(running)
  runningRef.current = running
  const [sound, setSound] = useState(false)
  const [status, setStatus] = useState<EngineStatus>({
    level: 0,
    magnitude: 0,
    seed: 0,
    branches: 0,
    trail: null,
  })
  const [speed, setSpeed] = useState(loadSpeed)
  const [echo, setEcho] = useState<{ text: string; key: number } | null>(null)
  /** El sendero buscado que está marcado en rojo en el jardín. */
  const [trail, setTrail] = useState<{ text: string; address: number[] } | null>(null)
  const [hint, setHint] = useState(true)
  const [fading, setFading] = useState(false)

  // Eventos que llegan del motor (desde el Worker o desde el hilo principal).
  const onEngineEvent = useCallback((e: CoreEvent) => {
    switch (e.type) {
      case 'status': {
        const st = e.status
        // El tono infinito sigue al zoom; cada decisión cruzada deja una nota en los ecos.
        const sound = soundRef.current
        sound?.update(st.magnitude * Math.LN10)
        if (st.level !== levelRef.current) {
          sound?.note(st.level - levelRef.current)
          levelRef.current = st.level
          // Cada tantas decisiones, un eco breve en el centro de la página.
          if (st.level !== 0 && st.level % ECHO_EVERY === 0) {
            const i = Math.abs(Math.floor(st.level / ECHO_EVERY) + (st.seed % 7)) % ECHOES.length
            setEcho({ text: ECHOES[i], key: Date.now() })
          }
        }
        setStatus(st)
        break
      }
      case 'running':
        setRunning(e.running)
        break
      case 'motion':
        // Cámara quieta: la música entra en su capa de pausa; al moverse, vuelve a fluir.
        movingRef.current = e.moving
        soundRef.current?.setMoving(e.moving)
        break
      case 'interact':
        setHint(false)
        break
    }
  }, [])

  useEffect(() => {
    const t = window.setTimeout(() => setHint(false), 9000)
    return () => window.clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!echo) return
    const t = window.setTimeout(() => setEcho(null), 6200)
    return () => window.clearTimeout(t)
  }, [echo])

  const changeSpeed = useCallback((id: string) => {
    const opt = SPEEDS.find((o) => o.id === id)
    if (!opt) return
    setSpeed(id)
    engineRef.current?.setSpeed(opt.multiplier)
    try {
      localStorage.setItem(SPEED_KEY, id)
    } catch {
      /* almacenamiento no disponible */
    }
  }, [])

  const stepSpeed = useCallback(
    (dir: number) => {
      const i = SPEEDS.findIndex((o) => o.id === speed)
      const next = SPEEDS[Math.min(SPEEDS.length - 1, Math.max(0, i + dir))]
      changeSpeed(next.id)
    },
    [speed, changeSpeed],
  )

  // Pausar si avanza; si está quieta (pausada o frenada con el mouse), reanudar ya.
  const toggleAuto = useCallback(() => {
    engineRef.current?.setAuto(!runningRef.current)
  }, [])

  const clearTrail = useCallback(() => {
    engineRef.current?.clearTrail()
    setTrail(null)
  }, [])

  const randomPath = useCallback(() => {
    engineRef.current?.randomPath()
    setHint(false)
  }, [])

  // Buscar tu sendero: si el presente está muy lejos, primero se vuelve con un fundido.
  const searchPath = useCallback((text: string) => {
    const engine = engineRef.current
    if (!engine) return
    const announce = (address: number[]) => {
      setTrail({ text, address })
      setEcho({ text: `«${text}» · sendero ${address.join('·')}`, key: Date.now() })
    }
    void engine.searchPath(text).then((res) => {
      if (!res.far) {
        announce(res.address)
        return
      }
      setFading(true)
      window.setTimeout(() => {
        const e = engineRef.current
        if (!e) return
        e.reset()
        setFading(false)
        void e.searchPath(text).then((r) => announce(r.address))
      }, 320)
    })
  }, [])

  const toggleSound = useCallback(() => {
    const sound = (soundRef.current ??= new Soundscape())
    sound.setMoving(movingRef.current)
    if (sound.enabled) {
      sound.disable()
      setSound(false)
    } else {
      void sound.enable().then(() => setSound(true))
    }
  }, [])

  // Volver al presente desandando el camino; si está muy lejos, con un fundido.
  const backToPresent = useCallback(() => {
    const engine = engineRef.current
    if (!engine) return
    const fade = () => {
      setFading(true)
      window.setTimeout(() => {
        engineRef.current?.reset()
        setFading(false)
      }, 320)
    }
    if (prefersReducedMotion) return fade()
    void engine.returnToPresent().then((traveled) => {
      if (!traveled) fade()
    })
  }, [])

  // Atajos de teclado.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el?.closest('.island') || ['BUTTON', 'INPUT', 'TEXTAREA'].includes(el?.tagName ?? '')) return
      const engine = engineRef.current
      if (!engine) return
      const step = 60
      switch (e.key) {
        case ' ':
          toggleAuto()
          break
        case '+':
        case '=':
          engine.zoomBy(1.6)
          break
        case '-':
        case '_':
          engine.zoomBy(1 / 1.6)
          break
        case 'ArrowLeft':
          engine.panBy(step, 0)
          break
        case 'ArrowRight':
          engine.panBy(-step, 0)
          break
        case 'ArrowUp':
          engine.panBy(0, step)
          break
        case 'ArrowDown':
          engine.panBy(0, -step)
          break
        case '0':
        case 'Home':
          backToPresent()
          break
        case '[':
          stepSpeed(-1)
          break
        case ']':
          stepSpeed(1)
          break
        default:
          return
      }
      e.preventDefault()
      setHint(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleAuto, backToPresent, stepSpeed])

  // Atardecer cíclico: el papel se entibia y vuelve a enfriarse cada ~14 órdenes
  // de magnitud de zoom. Un ciclo, porque el viaje no termina nunca. Va en
  // escalones porque cada cambio recompone el fondo aplanado.
  const duskStep = Math.round(((1 - Math.cos((status.magnitude * 2 * Math.PI) / 14)) / 2) * DUSK_STEPS)

  // Fondo aplanado: se crea una vez y se recompone al cambiar el tamaño o el atardecer.
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const bd = new Backdrop(el)
    backdropRef.current = bd
    const ro = new ResizeObserver(() => bd.update(el.clientWidth, el.clientHeight, duskStepRef.current))
    ro.observe(el)
    return () => {
      ro.disconnect()
      bd.dispose()
      backdropRef.current = null
    }
  }, [])
  const duskStepRef = useRef(duskStep)
  duskStepRef.current = duskStep
  useEffect(() => {
    const el = stageRef.current
    if (el) backdropRef.current?.update(el.clientWidth, el.clientHeight, duskStep)
  }, [duskStep])

  return (
    <div className="app">
      <div ref={stageRef} className={`stage${fading ? ' is-fading' : ''}`}>
        <GardenCanvas
          onEvent={onEngineEvent}
          autoEnabled={!prefersReducedMotion}
          onReady={(e) => {
            engineRef.current = e
            const opt = SPEEDS.find((o) => o.id === speed)
            if (e && opt) e.setSpeed(opt.multiplier)
          }}
        />
      </div>

      <aside className="margin margin-left" aria-hidden="true">
        {marginLeft(status.level)}
      </aside>
      <aside className="margin margin-right" aria-hidden="true">
        {folio(status.seed)}
      </aside>

      {echo && (
        <p key={echo.key} className="echo" role="status">
          {echo.text}
        </p>
      )}

      <Island
        auto={running}
        sound={sound}
        status={status}
        speeds={SPEEDS}
        speed={speed}
        onSpeed={changeSpeed}
        onToggleAuto={toggleAuto}
        onToggleSound={toggleSound}
        onPresent={backToPresent}
        onRandom={randomPath}
        onSearch={searchPath}
      />

      {trail && (
        <div className="trail-tag" role="status">
          <button
            type="button"
            className="trail-go"
            onClick={() => searchPath(trail.text)}
            title="Volver a recorrer este sendero"
          >
            <span className="trail-dot" aria-hidden="true" />
            <span className="trail-kind">
              Sendero {queryKind(trail.text) === 'fecha' ? 'de la fecha' : queryKind(trail.text) === 'pregunta' ? 'de la pregunta' : 'de'}
            </span>
            <span className="trail-name">«{trail.text}»</span>
            <span className="trail-address">{trail.address.join('·')}</span>
          </button>
          <button type="button" className="trail-clear" onClick={clearTrail} aria-label="Borrar la marca del sendero">
            ×
          </button>
        </div>
      )}

      <footer className="readout">
        <span className="readout-level" aria-live="polite">
          {levelText(status.level)}
        </span>
        <span className={`hint${hint && !trail ? '' : ' is-hidden'}`}>
          Rueda o pellizco para acercarse o alejarse · arrastrar para recorrer
        </span>
        <span className="readout-scale" title="Aumento respecto del presente">
          × 10<sup>{magnitudeExponent(status.magnitude)}</sup>
        </span>
      </footer>
    </div>
  )
}
