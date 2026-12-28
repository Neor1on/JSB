import { useCallback, useEffect, useRef, useState } from 'react'
import { GardenCanvas } from './components/GardenCanvas'
import { Island, type SpeedOption } from './components/Island'
import { ECHOES } from './content'
import { JourneyCard, type JourneyState } from './components/JourneyCard'
import type { EngineHandle } from './engine/EngineClient'
import type { CoreEvent, EngineStatus, LifeSlot, SearchResult } from './engine/GardenCore'
import type { Soundscape } from './engine/soundscape'
import { Backdrop, DUSK_STEPS } from './backdrop'
import { roman } from './paper'
import { STAGE_LABEL, stageOf } from './lifeTexts'

const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Todas un 40 % más rápidas que en la versión anterior. */
const SPEEDS: readonly SpeedOption[] = [
  { id: 'muy-lenta', label: 'Muy lenta', multiplier: 1.5 },
  { id: 'lenta', label: 'Lenta', multiplier: 1.75 },
  { id: 'media', label: 'Media', multiplier: 2.0 },
  { id: 'rapida', label: 'Rápida', multiplier: 3.5 },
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
  /** El sendero de un nombre, marcado en rojo en el jardín, y el paso que se está leyendo. */
  const [journey, setJourney] = useState<JourneyState | null>(null)
  const journeyRef = useRef(journey)
  journeyRef.current = journey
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
    setJourney(null)
  }, [])

  // Ir a otra decisión del recorrido (o a la misma de la otra vida).
  const goStep = useCallback((step: number, slot?: LifeSlot) => {
    const engine = engineRef.current
    if (!engine) return
    void engine.trailGo(step, slot).then((ok) => {
      if (ok) setJourney((j) => (j ? { ...j, step, active: slot ?? j.active } : j))
    })
  }, [])

  /**
   * Abre (o actualiza) la ficha con el resultado de marcar una vida. Si el
   * presente estaba muy lejos, el motor no viajó: se vuelve con un fundido y
   * se va al paso indicado.
   */
  const applyLife = useCallback((res: SearchResult, fresh: boolean): string | null => {
    if (!res.ok) return res.reason
    const { life, split, goTo } = res
    setJourney((j) => {
      const lives: JourneyState['lives'] = fresh || !j ? [null, null] : [...j.lives]
      lives[life.slot] = life
      return { lives, active: life.slot, step: goTo, split }
    })
    if (res.far) {
      setFading(true)
      window.setTimeout(() => {
        const e = engineRef.current
        if (!e) return
        e.reset()
        setFading(false)
        void e.trailGo(goTo, life.slot)
      }, 320)
    }
    return null
  }, [])

  // La ficha tapa la parte de abajo: el motor encuadra cada paso por encima.
  const hasJourney = journey !== null
  useEffect(() => {
    const engine = engineRef.current
    if (!engine) return
    const card = document.querySelector<HTMLElement>('.journey')
    if (!hasJourney || !card) {
      engine.setOcclusion(0)
      return
    }
    const measure = () => engine.setOcclusion(window.innerHeight - card.getBoundingClientRect().top)
    measure()
    // El primer viaje salió antes de que existiera la ficha: re-encuadrar.
    const j = journeyRef.current
    if (j) void engine.trailGo(j.step, j.active)
    const ro = new ResizeObserver(measure)
    ro.observe(card)
    return () => ro.disconnect()
  }, [hasJourney])

  const crossWith = useCallback(
    async (name: string) => {
      const engine = engineRef.current
      if (!engine) return null
      return applyLife(await engine.crossWith(name), false)
    },
    [applyLife],
  )

  const whatIf = useCallback(
    (step: number, option: number) => {
      const engine = engineRef.current
      const j = journeyRef.current
      if (!engine || !j) return
      void engine.whatIf(j.active, step, option).then((res) => applyLife(res, false))
    },
    [applyLife],
  )

  const clearSecond = useCallback(() => {
    engineRef.current?.clearSecond()
    const j = journeyRef.current
    setJourney((cur) => (cur ? { ...cur, lives: [cur.lives[0], null], active: 0, split: null } : cur))
    if (j) goStep(j.step, 0)
  }, [goStep])

  const randomPath = useCallback(() => {
    engineRef.current?.randomPath()
    setHint(false)
  }, [])

  // Buscar tu sendero: la cámara va a la primera decisión del nombre y la ficha
  // guía por las siguientes.
  const searchPath = useCallback(
    (text: string) => {
      const engine = engineRef.current
      if (!engine) return
      setHint(false)
      void engine.searchPath(text).then((res) => applyLife(res, true))
    },
    [applyLife],
  )

  const toggleSound = useCallback(() => {
    const current = soundRef.current
    if (current?.enabled) {
      current.disable()
      setSound(false)
      return
    }
    // El motor de sonido se descarga recién la primera vez que se activa.
    void (async () => {
      const sound = (soundRef.current ??= new (await import('./engine/soundscape')).Soundscape())
      sound.setMoving(movingRef.current)
      await sound.enable()
      setSound(true)
    })()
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
      // Con un recorrido abierto, las flechas laterales pasan de decisión.
      const j = journeyRef.current
      if (j && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        const next = j.step + (e.key === 'ArrowRight' ? 1 : -1)
        if (next >= 1 && next <= 6) goStep(next)
        e.preventDefault()
        return
      }
      if (j && e.key === 'Escape') {
        clearTrail()
        return
      }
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
  }, [toggleAuto, backToPresent, stepSpeed, goStep, clearTrail])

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
        {journey && status.trail && !status.trail.dest
          ? `Sendero de ${journey.lives[journey.active]!.name} · ${journey.lives[journey.active]!.journey[status.trail.step - 1].stageLabel}`
          : marginLeft(status.level)}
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

      {journey && (
        <JourneyCard
          state={journey}
          onGo={goStep}
          onWhatIf={whatIf}
          onCross={crossWith}
          onClearSecond={clearSecond}
          onClose={clearTrail}
        />
      )}

      <footer className="readout">
        <span className="readout-level" aria-live="polite">
          {levelText(status.level)}
        </span>
        <span className={`hint${hint && !journey ? '' : ' is-hidden'}`}>
          Rueda o pellizco para acercarse o alejarse · arrastrar para recorrer
        </span>
        <span className="readout-scale" title="Aumento respecto del presente">
          × 10<sup>{magnitudeExponent(status.magnitude)}</sup>
        </span>
      </footer>
    </div>
  )
}
