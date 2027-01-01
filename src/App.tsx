import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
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
import { loadAll, loadFonts, playOpening } from './loader'
import { dayUiOf, raysImage, runReveal, THEME_REVEAL_MS, ThemeDisc, ThemeFx, type ThemeFxState } from './components/ThemeFx'
import { applyThemeToDocument, initialTheme, saveTheme, type Theme } from './theme'

/** When the journey card is a column at the left (the same query as in styles.css). */
const CARD_AT_SIDE = '(min-width: 720px) and (min-aspect-ratio: 6/5)'

/** Time for the engine to hear that the circle starts (ms). */
const THEME_LEAD_MS = 16

/** Waits for some frames to be painted (300 ms at most: a hidden page paints none). */
const nextFrames = (n: number) =>
  new Promise<void>((resolve) => {
    window.setTimeout(resolve, 300)
    const step = (left: number) => requestAnimationFrame(() => (left > 1 ? step(left - 1) : resolve()))
    step(n)
  })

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

/** Centre of an element on screen (where the day / night circle starts). */
function centreOf(el: Element | null): { x: number; y: number } {
  if (!el) return { x: innerWidth / 2, y: 40 }
  const r = el.getBoundingClientRect()
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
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
  /** The page's opening: loading, the garden growing (the interface comes in), and done. */
  const [opening, setOpening] = useState<'loading' | 'arriving' | 'done'>('loading')
  /** Day or night. */
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const themeRef = useRef(theme)
  const switchingTheme = useRef(false)
  /** The last status received during a day / night change. */
  const heldStatus = useRef<EngineStatus | null>(null)
  /** The details of the day / night circle (rim, rays or stars, sparks). */
  const [fx, setFx] = useState<ThemeFxState | null>(null)
  const fxRef = useRef<HTMLDivElement>(null)
  const discRef = useRef<HTMLDivElement>(null)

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
        // During a day / night change the readouts wait: their copies are still.
        if (switchingTheme.current) heldStatus.current = st
        else setStatus(st)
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
    if (opening === 'loading') return
    const t = window.setTimeout(() => setHint(false), 9000)
    return () => window.clearTimeout(t)
  }, [opening])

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

  useEffect(() => applyThemeToDocument(themeRef.current), [])

  // Switching day and night, from the switch outwards. Inside the circle it is
  // always day and outside always night, for everything on screen:
  //  - the paper: a disc beneath the garden (ThemeDisc);
  //  - the garden's ink and labels: the engine follows the same circle;
  //  - panels and texts: marked as day one by one as the edge reaches them
  //    (dayUiOf), on a page that is the night's while it lasts. So to day the
  //    page changes when the circle ends, and to night when it starts.
  const toggleTheme = useCallback((origin?: { x: number; y: number }) => {
    if (switchingTheme.current) return
    switchingTheme.current = true
    const next: Theme = themeRef.current === 'night' ? 'day' : 'night'
    saveTheme(next)
    // The switch answers at once.
    themeRef.current = next
    setTheme(next)
    const commit = () => {
      // At once: the buttons' own colour transitions would lag behind.
      const root = document.documentElement
      root.classList.add('is-retheming')
      applyThemeToDocument(next)
      requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('is-retheming')))
    }
    const prepared = backdropRef.current?.prepare(next) ?? Promise.resolve({ image: '', show: () => undefined })
    void prepared.then((paper) => {
      const app = stageRef.current?.parentElement
      if (prefersReducedMotion || !app) {
        void engineRef.current?.setTheme(next)
        commit()
        paper.show()
        switchingTheme.current = false
        return
      }
      const o = origin ?? centreOf(document.querySelector('.island'))
      const R = Math.hypot(Math.max(o.x, innerWidth - o.x), Math.max(o.y, innerHeight - o.y)) + 2
      const toDay = next === 'day'
      const key = Date.now()
      const dayPaper = toDay ? paper.image : (stageRef.current?.style.backgroundImage ?? '')
      const change: ThemeFxState = { x: o.x, y: o.y, R, dawn: toDay, key, paper: dayPaper }
      const dayUi = dayUiOf(app, change)
      flushSync(() => setFx(change))
      if (!toDay) {
        commit()
        paper.show()
      }
      const finish = () => {
        if (toDay) {
          commit()
          paper.show()
        } else if (discRef.current) discRef.current.style.visibility = 'hidden'
        dayUi.clear()
        switchingTheme.current = false
        if (heldStatus.current) setStatus(heldStatus.current)
        heldStatus.current = null
        // The stars and the island's glow outlast the circle a little.
        window.setTimeout(() => setFx((f) => (f?.key === key ? null : f)), 700)
      }
      const disc = discRef.current
      if (!disc) {
        void engineRef.current?.setTheme(next)
        finish()
        return
      }
      const reveal = runReveal(change, disc, fxRef.current, dayUi)
      void reveal.finished.catch(() => undefined).then(finish)
      // It starts once all this is painted: a slow machine waits a little more
      // instead of skipping the beginning of the circle.
      void nextFrames(2).then(() => {
        const start = performance.now() + THEME_LEAD_MS
        engineRef.current?.sweepTheme({
          theme: next,
          x: o.x,
          y: o.y,
          R,
          start: performance.timeOrigin + start,
          ms: THEME_REVEAL_MS,
        })
        reveal.run(start)
      })
    })
  }, [])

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
    // If only one of the two lives gets to the meeting at this step, go to that one.
    const j = journeyRef.current
    const m = j?.meetings.find((x) => x.step === step)
    const to = slot ?? (m && m.at[j!.active] !== step ? (j!.active === 0 ? 1 : 0) : undefined)
    void engine.trailGo(step, to).then((ok) => {
      if (ok) setJourney((j) => (j ? { ...j, step, active: to ?? j.active } : j))
    })
  }, [])

  /**
   * Opens (or updates) the card with the result of marking a life. If the
   * present was too far away, the engine did not travel: it comes back with a
   * fade and goes to the given step.
   */
  const applyLife = useCallback((res: SearchResult): LifeError | null => {
    if (!res.ok) return res.reason
    const { lives, active, split, meetings, goTo } = res
    setJourney({ lives, active, step: goTo, split, meetings })
    if (res.far) {
      setFading(true)
      window.setTimeout(() => {
        const e = engineRef.current
        if (!e) return
        e.reset()
        setFading(false)
        void e.trailGo(goTo, active)
      }, 320)
    }
    return null
  }, [])

  // The card covers the bottom or, on wide screens, a column at the left: the
  // engine frames each step in the rest.
  const hasJourney = journey !== null
  const hasSecond = Boolean(journey?.lives[1])
  useEffect(() => {
    const engine = engineRef.current
    if (!engine) return
    const card = document.querySelector<HTMLElement>('.journey')
    if (!hasJourney || !card) {
      engine.setOcclusion(0)
      return
    }
    const wide = window.matchMedia(CARD_AT_SIDE)
    const measure = () => {
      const r = card.getBoundingClientRect()
      if (wide.matches) engine.setOcclusion(0, r.right)
      else engine.setOcclusion(window.innerHeight - r.top)
    }
    measure()
    // The trip left before the card existed (or grew with the second life): frame again.
    const j = journeyRef.current
    if (j) void engine.trailGo(j.step, j.active)
    const ro = new ResizeObserver(measure)
    ro.observe(card)
    // The card moved to the other place (window resized, screen turned).
    const moved = () => {
      measure()
      const now = journeyRef.current
      if (now) void engine.trailGo(now.step, now.active)
    }
    wide.addEventListener('change', moved)
    return () => {
      ro.disconnect()
      wide.removeEventListener('change', moved)
    }
  }, [hasJourney, hasSecond])

  const crossWith = useCallback(
    async (name: string) => {
      const engine = engineRef.current
      if (!engine) return null
      return applyLife(await engine.crossWith(name))
    },
    [applyLife],
  )

  const whatIf = useCallback(
    (step: number, option: number) => {
      const engine = engineRef.current
      const j = journeyRef.current
      if (!engine || !j) return
      void engine.whatIf(j.active, step, option).then((res) => applyLife(res))
    },
    [applyLife],
  )

  const clearSecond = useCallback(() => {
    engineRef.current?.clearSecond()
    const j = journeyRef.current
    setJourney((cur) => (cur ? { ...cur, lives: [cur.lives[0], null], active: 0, split: null, meetings: [] } : cur))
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
      void engine.searchPath(text).then((res) => applyLife(res))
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
      // AltGr reports Ctrl + Alt, and some layouts need it to type [ and ].
      if (e.metaKey || ((e.ctrlKey || e.altKey) && !e.getModifierState('AltGraph'))) return
      const el = e.target instanceof Element ? e.target : null
      if (el?.closest('.island') || ['BUTTON', 'INPUT', 'TEXTAREA'].includes(el?.tagName ?? '')) return
      const engine = engineRef.current
      // Not during the opening: the line has to land where the garden is.
      if (!engine || document.getElementById('loader')) return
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
        case 'n':
        case 'N':
          toggleTheme()
          break
        default:
          return
      }
      e.preventDefault()
      setHint(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleAuto, backToPresent, stepSpeed, goStep, clearTrail, toggleTheme])

  // Cyclic dusk: the paper warms up and cools down again every ~14 orders of
  // magnitude of zoom. A cycle, because the journey never ends. It moves in
  // steps because each change recomposes the flattened backdrop.
  const duskStep = Math.round(((1 - Math.cos((status.magnitude * 2 * Math.PI) / 14)) / 2) * DUSK_STEPS)

  // Flattened backdrop: created once, recomposed when the size or the dusk changes.
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    const bd = new Backdrop(el, themeRef.current)
    backdropRef.current = bd
    const ro = new ResizeObserver(() => bd.update(el.clientWidth, el.clientHeight, duskStepRef.current))
    ro.observe(el)
    return () => {
      ro.disconnect()
      bd.dispose()
      backdropRef.current = null
    }
  }, [])
  // The opening: once everything is loaded, the loading screen's infinity
  // uncurls into the garden's first path (see loader.ts). This effect goes
  // after the one that creates the backdrop.
  useEffect(() => {
    let cancelled = false
    const engine = engineRef.current
    void (async () => {
      await loadAll([
        loadFonts(),
        backdropRef.current?.ready() ?? Promise.resolve(),
        engine?.settled() ?? Promise.resolve(),
      ])
      raysImage() // drawn now so the first daybreak does not wait for it
      if (cancelled) return
      const line = await Promise.race([
        engine?.openingLine() ?? null,
        new Promise<null>((r) => window.setTimeout(() => r(null), 1000)),
      ])
      if (cancelled) return
      await playOpening(line, stageRef.current?.querySelector<HTMLElement>('.layers') ?? null, () =>
        flushSync(() => setOpening('arriving')),
      )
      setOpening('done')
      engine?.begin()
    })()
    return () => {
      cancelled = true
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
    <div className={`app${opening === 'done' ? '' : ` is-${opening}`}${fx ? (fx.dawn ? ' fx-dawn' : ' fx-dusk') : ''}`}>
      <div ref={stageRef} className={`stage${fading ? ' is-fading' : ''}`}>
        {fx && <ThemeDisc ref={discRef} key={fx.key} fx={fx} />}
        <GardenCanvas
          lang={lang}
          theme={themeRef.current}
          label={t.canvasLabel}
          onEvent={onEngineEvent}
          autoEnabled={!prefersReducedMotion}
          onReady={(e) => {
            engineRef.current = e
            const opt = SPEEDS.find((o) => o.id === speed)
            if (e && opt) e.setSpeed(opt.multiplier)
            if (e) e.setLang(langRef.current)
            if (e) e.setTheme(themeRef.current)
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
        theme={theme}
        onToggleTheme={toggleTheme}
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

      {fx && <ThemeFx ref={fxRef} key={fx.key} fx={fx} />}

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
