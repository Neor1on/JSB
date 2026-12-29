import { useCallback, useEffect, useRef, useState } from 'react'
import { GardenCanvas } from './components/GardenCanvas'
import { Island, type SpeedId, type SpeedOption } from './components/Island'
import { ECHOES } from './content'
import { JourneyCard, type JourneyState } from './components/JourneyCard'
import type { EngineHandle } from './engine/EngineClient'
import type { CoreEvent, EngineStatus, LifeSlot, SearchResult } from './engine/GardenCore'
import type { LifeError } from './strings'
import type { Soundscape } from './engine/soundscape'
import { Backdrop, DUSK_STEPS } from './backdrop'
import { initialLang, LangContext, saveLang, type Lang } from './i18n'
import { stepText } from './lifeDecisions'
import { STAGE_LABEL, stageOf } from './lifeTexts'
import { STRINGS } from './strings'

const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Drift speeds (labels live in strings.ts). */
const SPEEDS: readonly SpeedOption[] = [
  { id: 'muy-lenta', multiplier: 1.5 },
  { id: 'lenta', multiplier: 1.75 },
  { id: 'media', multiplier: 2.0 },
  { id: 'rapida', multiplier: 3.5 },
]
const SPEED_KEY = 'jardin.velocidad'

/** The speed preference is remembered in this browser (when possible). */
function loadSpeed(): SpeedId {
  try {
    const v = localStorage.getItem(SPEED_KEY)
    const opt = SPEEDS.find((o) => o.id === v)
    if (opt) return opt.id
  } catch {
    /* storage unavailable */
  }
  return 'media'
}

/** How many decisions between two echoes on screen. */
const ECHO_EVERY = 3

function folio(seed: number) {
  const h = (seed >>> 0).toString(16).padStart(8, '0')
  return `${h.slice(0, 4)}·${h.slice(4)}`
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
  /** Whether the drift is really moving: also off while the mouse holds it. */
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
  const [echo, setEcho] = useState<{ index: number; key: number } | null>(null)
  const [lang, setLang] = useState<Lang>(initialLang)
  const langRef = useRef(lang)
  langRef.current = lang
  const t = STRINGS[lang]
  /** The marked lives (red and blue) and the step being read. */
  const [journey, setJourney] = useState<JourneyState | null>(null)
  const journeyRef = useRef(journey)
  journeyRef.current = journey
  const [hint, setHint] = useState(true)
  const [fading, setFading] = useState(false)

  // Events from the engine (from the Worker or the main thread).
  const onEngineEvent = useCallback((e: CoreEvent) => {
    switch (e.type) {
      case 'status': {
        const st = e.status
        // The endless tone follows the zoom; each decision crossed leaves a note in the echoes.
        const sound = soundRef.current
        sound?.update(st.magnitude * Math.LN10)
        if (st.level !== levelRef.current) {
          sound?.note(st.level - levelRef.current)
          levelRef.current = st.level
          // Every few decisions, a short echo in the middle of the page.
          if (st.level !== 0 && st.level % ECHO_EVERY === 0) {
            const i = Math.abs(Math.floor(st.level / ECHO_EVERY) + (st.seed % 7)) % ECHOES.es.length
            setEcho({ index: i, key: Date.now() })
          }
        }
        setStatus(st)
        break
      }
      case 'running':
        setRunning(e.running)
        break
      case 'motion':
        // Camera still: the music enters its pause layer; moving, it flows again.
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

  const changeSpeed = useCallback((id: SpeedId) => {
    const opt = SPEEDS.find((o) => o.id === id)
    if (!opt) return
    setSpeed(id)
    engineRef.current?.setSpeed(opt.multiplier)
    try {
      localStorage.setItem(SPEED_KEY, id)
    } catch {
      /* storage unavailable */
    }
  }, [])

  // Switching language: interface, sections, drawn texts and the page itself.
  const changeLang = useCallback((l: Lang) => {
    setLang(l)
    saveLang(l)
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = STRINGS[lang].title
    document.querySelector('meta[name="description"]')?.setAttribute('content', STRINGS[lang].description)
    engineRef.current?.setLang(lang)
  }, [lang])

  const stepSpeed = useCallback(
    (dir: number) => {
      const i = SPEEDS.findIndex((o) => o.id === speed)
      const next = SPEEDS[Math.min(SPEEDS.length - 1, Math.max(0, i + dir))]
      changeSpeed(next.id)
    },
    [speed, changeSpeed],
  )

  // Pause if moving; if still (paused or held by the mouse), resume now.
  const toggleAuto = useCallback(() => {
    engineRef.current?.setAuto(!runningRef.current)
  }, [])

  const clearTrail = useCallback(() => {
    engineRef.current?.clearTrail()
    setJourney(null)
  }, [])

  // Go to another decision of the journey (or the same one of the other life).
  const goStep = useCallback((step: number, slot?: LifeSlot) => {
    const engine = engineRef.current
    if (!engine) return
    void engine.trailGo(step, slot).then((ok) => {
      if (ok) setJourney((j) => (j ? { ...j, step, active: slot ?? j.active } : j))
    })
  }, [])

  /**
   * Opens (or updates) the card with the result of marking a life. If the
   * present was too far away, the engine did not travel: it comes back with a
   * fade and goes to the given step.
   */
  const applyLife = useCallback((res: SearchResult, fresh: boolean): LifeError | null => {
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

  // The card covers the bottom: the engine frames each step above it.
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
    // The first trip left before the card existed: frame again.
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

  // Find your path: the camera goes to the name's first decision and the card
  // guides through the next ones.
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
    // The sound engine is downloaded only the first time it is switched on.
    void (async () => {
      const sound = (soundRef.current ??= new (await import('./engine/soundscape')).Soundscape())
      sound.setMoving(movingRef.current)
      await sound.enable()
      setSound(true)
    })()
  }, [])

  // Back to the present by retracing the way; if too far, with a fade.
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

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const el = e.target as HTMLElement | null
      if (el?.closest('.island') || ['BUTTON', 'INPUT', 'TEXTAREA'].includes(el?.tagName ?? '')) return
      const engine = engineRef.current
      if (!engine) return
      // With a journey open, the side arrows change decision.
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

  // Cyclic dusk: the paper warms up and cools down again every ~14 orders of
  // magnitude of zoom. A cycle, because the journey never ends. It moves in
  // steps because each change recomposes the flattened backdrop.
  const duskStep = Math.round(((1 - Math.cos((status.magnitude * 2 * Math.PI) / 14)) / 2) * DUSK_STEPS)

  // Flattened backdrop: created once, recomposed when the size or the dusk changes.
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

  const active = journey ? journey.lives[journey.active] : null
  return (
    <LangContext.Provider value={lang}>
    <div className="app">
      <div ref={stageRef} className={`stage${fading ? ' is-fading' : ''}`}>
        <GardenCanvas
          lang={lang}
          label={t.canvasLabel}
          onEvent={onEngineEvent}
          autoEnabled={!prefersReducedMotion}
          onReady={(e) => {
            engineRef.current = e
            const opt = SPEEDS.find((o) => o.id === speed)
            if (e && opt) e.setSpeed(opt.multiplier)
            if (e) e.setLang(langRef.current)
          }}
        />
      </div>

      <aside className="margin margin-left" aria-hidden="true">
        {active && status.trail && !status.trail.dest
          ? t.marginTrail(active.name, stepText(active.journey[status.trail.step - 1], lang).stageLabel)
          : t.marginLevel(status.level, STAGE_LABEL[lang][stageOf(status.level)])}
      </aside>
      <aside className="margin margin-right" aria-hidden="true">
        {t.folio} {folio(status.seed)}
      </aside>

      {echo && (
        <p key={echo.key} className="echo" role="status">
          {ECHOES[lang][echo.index]}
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
        onLang={changeLang}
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
          {t.levelText(status.level)}
        </span>
        <span className={`hint${hint && !journey ? '' : ' is-hidden'}`}>
          {t.hint}
        </span>
        <span className="readout-scale" title={t.scaleTitle}>
          × 10<sup>{magnitudeExponent(status.magnitude)}</sup>
        </span>
      </footer>
    </div>
    </LangContext.Provider>
  )
}
