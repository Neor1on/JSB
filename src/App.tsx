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
import { ThemeFx, THEME_REVEAL_MS, inkCircleFrames, type ThemeFxState } from './components/ThemeFx'
import { applyThemeToDocument, initialTheme, saveTheme, type Theme } from './theme'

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

/** The day / night circle needs clip-path shapes; otherwise a quick flash is used. */
const supportsReveal = typeof CSS !== 'undefined' && CSS.supports('clip-path', 'path(evenodd, "M0 0 H1 V1 Z")')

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
  /** Day or night, and the veil that covers the page while it changes. */
  const [theme, setTheme] = useState<Theme>(initialTheme)
  const themeRef = useRef(theme)
  /** The flash over the living garden while the theme changes: sunlight or darkness. */
  const [veil, setVeil] = useState<{ sky: 'dusk' | 'dawn'; key: number } | null>(null)
  const switchingTheme = useRef(false)
  /** The details of the day / night circle (rim, rays or stars, sparks). */
  const [fx, setFx] = useState<ThemeFxState | null>(null)
  const fxRef = useRef<HTMLDivElement>(null)
  const oldPaperRef = useRef<HTMLDivElement>(null)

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

  // Switching day and night, from the switch outwards. The new paper is
  // prepared out of sight; then the browser takes a picture of the page as it
  // is (View Transitions), everything changes underneath in one instant (paper,
  // the engine's inks, the CSS) and:
  //  - to day: the new, lit garden appears inside a circle of light that grows
  //    from the switch until it covers the screen;
  //  - to night: the old daylight shrinks back into the switch, like a lamp
  //    going out, and leaves the night behind it.
  // Inside the circle the garden keeps running. Without View Transitions, a
  // quick flash of sunlight (or darkness) does the change instead.
  const toggleTheme = useCallback((origin?: { x: number; y: number }) => {
    if (switchingTheme.current) return
    switchingTheme.current = true
    const next: Theme = themeRef.current === 'night' ? 'day' : 'night'
    saveTheme(next)
    const commitAll = (showPaper: () => void, engineDone = false) => {
      themeRef.current = next
      setTheme(next)
      applyThemeToDocument(next)
      if (!engineDone) engineRef.current?.setTheme(next)
      showPaper()
    }
    const done = () => {
      switchingTheme.current = false
    }
    const prepared = backdropRef.current?.prepare(next) ?? Promise.resolve(() => undefined)
    void prepared.then((showPaper) => {
      if (prefersReducedMotion) {
        commitAll(showPaper)
        done()
        return
      }
      if (!supportsReveal) {
        // Fallback: the flash peaks at ~150 ms (styles.css): change everything there.
        const key = Date.now()
        setVeil({ sky: next === 'night' ? 'dusk' : 'dawn', key })
        window.setTimeout(() => commitAll(showPaper), 150)
        window.setTimeout(() => {
          setVeil((v) => (v?.key === key ? null : v))
          done()
        }, 1000)
        return
      }
      const o = origin ?? centreOf(document.querySelector('.island'))
      const R = Math.hypot(Math.max(o.x, innerWidth - o.x), Math.max(o.y, innerHeight - o.y))
      const toDay = next === 'day'
      const key = Date.now()
      // The old paper, kept for the length of the change (the URL lives on for 2 s).
      const stage = stageRef.current
      const oldPaper = stage
        ? { image: stage.style.backgroundImage, color: getComputedStyle(stage).backgroundColor }
        : null
      // The engine (another thread) gets the new ink first. The circle starts
      // only once a frame in the new ink is on screen: on a slow machine that
      // first frame can take a while, and otherwise the circle would run over a
      // garden still in the old ink. (At most 800 ms, in case no frame comes.)
      const inked = engineRef.current?.setTheme(next) ?? Promise.resolve()
      const timeout = new Promise<void>((r) => window.setTimeout(r, 800))
      void Promise.race([inked, timeout]).then(() => requestAnimationFrame(() => {
        flushSync(() => {
          commitAll(showPaper, true)
          setFx({ x: o.x, y: o.y, R, dawn: toDay, key, oldPaper })
        })
        // The garden is live everywhere, already in the new ink. Only the old
        // paper lingers beneath it, clipped by the circle: outside the growing
        // one (to day) or inside the shrinking one (to night). A plain image
        // layer: nothing is re-coloured or read back.
        const frames = inkCircleFrames(o.x, o.y, R, toDay, key, toDay ? { W: innerWidth, H: innerHeight } : undefined)
        const anim = oldPaperRef.current?.animate(
          { clipPath: frames },
          { duration: THEME_REVEAL_MS, easing: 'linear', fill: 'forwards' },
        )
        // The details start together with the circle.
        fxRef.current?.classList.add('is-run')
        const finish = () => {
          done()
          // The stars and the island's glow outlast the circle a little.
          window.setTimeout(() => setFx((f) => (f?.key === key ? null : f)), 700)
        }
        if (anim) void anim.finished.catch(() => undefined).then(finish)
        else finish()
      }))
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
        {fx?.oldPaper && (
          <div
            ref={oldPaperRef}
            key={fx.key}
            className="theme-oldpaper"
            aria-hidden="true"
            style={{ backgroundImage: fx.oldPaper.image, backgroundColor: fx.oldPaper.color }}
          />
        )}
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

      {veil && <div key={veil.key} className={`theme-flash is-${veil.sky}`} aria-hidden="true" />}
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
