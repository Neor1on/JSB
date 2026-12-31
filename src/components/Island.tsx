import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentType,
  type FormEvent,
  type SVGProps,
} from 'react'
import { flushSync } from 'react-dom'
import { SECTIONS, type SectionId } from '../content'
import { LANG_NAME, LANGS, useLang, type Lang } from '../i18n'
import { checkName, MAX_NAME_LEN, type NameError as NameErrorCode } from '../lifeDecisions'
import { STRINGS } from '../strings'
import { KeyboardPanel } from './KeyboardPanel'
import { LabyrinthLogo } from './LabyrinthLogo'
import { LogicPanel } from './LogicPanel'
import { NameBar, typesOnScreen } from './NameBar'
import type { EngineStatus } from '../engine/GardenCore'
import type { Theme } from '../theme'
import {
  BackIcon,
  BookIcon,
  CloseIcon,
  DiceIcon,
  FractalIcon,
  IdeaIcon,
  KeyboardIcon,
  LabyrinthIcon,
  LogicIcon,
  MoonIcon,
  PauseIcon,
  PlayIcon,
  PresentIcon,
  SearchIcon,
  SoundOffIcon,
  SoundOnIcon,
  SunIcon,
  TheoryIcon,
} from './icons'

type IslandState = 'compact' | 'menu' | SectionId

const ICONS: Record<SectionId, ComponentType<SVGProps<SVGSVGElement>>> = {
  idea: IdeaIcon,
  cuento: BookIcon,
  fractal: FractalIcon,
  teoria: TheoryIcon,
  logica: LogicIcon,
  borges: LabyrinthIcon,
  teclado: KeyboardIcon,
}

/*
 * The island's animation is CSS only: the island takes the measured size of the
 * pane it shows and transitions to it on a curve with a slight bounce; the new
 * pane fades in. No animation library needed.
 */

export type SpeedId = 'muy-lenta' | 'lenta' | 'media' | 'rapida'

export interface SpeedOption {
  id: SpeedId
  multiplier: number
}

interface Props {
  auto: boolean
  sound: boolean
  status: EngineStatus
  speeds: readonly SpeedOption[]
  speed: SpeedId
  onSpeed: (id: SpeedId) => void
  onToggleAuto: () => void
  onToggleSound: () => void
  onPresent: () => void
  onRandom: () => void
  onSearch: (text: string) => void
  onLang: (lang: Lang) => void
  theme: Theme
  /** `origin`: where the day / night circle starts (the switch). */
  onToggleTheme: (origin?: { x: number; y: number }) => void
}

export function Island({
  auto,
  sound,
  status,
  speeds,
  speed,
  onSpeed,
  onToggleAuto,
  onToggleSound,
  onPresent,
  onRandom,
  onSearch,
  onLang,
  theme,
  onToggleTheme,
}: Props) {
  const lang = useLang()
  const t = STRINGS[lang]
  const sections = SECTIONS[lang]
  const [state, setState] = useState<IslandState>('compact')
  const [query, setQuery] = useState('')
  const [queryError, setQueryError] = useState<NameErrorCode | null>(null)
  /** The name is being written in the bar over the on-screen keyboard. */
  const [typing, setTyping] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const leaveTimer = useRef<number>(0)
  const isReader = state !== 'compact' && state !== 'menu'
  const kind = isReader ? 'reader' : state
  const section = isReader ? sections.find((s) => s.id === state)! : null

  const collapse = useCallback(() => setState('compact'), [])

  // Measure the visible pane so the island transitions to its size.
  const paneRef = useRef<HTMLElement | null>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const sized = useRef(false)
  useLayoutEffect(() => {
    const el = paneRef.current
    if (!el) return
    const measure = () => setSize({ w: el.offsetWidth, h: el.offsetHeight })
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [state])
  // The first measurement is not animated.
  useEffect(() => {
    if (size) sized.current = true
  }, [size])
  const setPane = (el: HTMLElement | null) => {
    paneRef.current = el
  }

  // Close with Escape or by tapping outside the island.
  useEffect(() => {
    if (state === 'compact' || typing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') collapse()
    }
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) collapse()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [state, typing, collapse])

  // Hovering opens the menu; leaving returns to the pill.
  const onEnter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(leaveTimer.current)
    setState((s) => (s === 'compact' ? 'menu' : s))
  }
  const onLeave = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    // While a search is being typed, the island stays open when the mouse leaves.
    if (document.activeElement instanceof HTMLInputElement && ref.current?.contains(document.activeElement)) return
    window.clearTimeout(leaveTimer.current)
    leaveTimer.current = window.setTimeout(() => {
      setState((s) => (s === 'menu' ? 'compact' : s))
    }, 260)
  }

  /** Follows the path of a name; returns the reason if it is not valid. */
  const search = (text: string): NameErrorCode | null => {
    const check = checkName(text)
    if (!check.ok) return check.reason
    setQuery(check.name)
    onSearch(check.name)
    collapse()
    return null
  }
  const submitSearch = (e: FormEvent) => {
    e.preventDefault()
    setQueryError(search(query))
  }

  const level = status.level
  const statusLabel = level === 0 ? t.present : level > 0 ? `+${level}` : `−${-level}`

  return (
    <div className="island-wrap">
      <div
        ref={ref}
        className={`island island--${kind}${sized.current ? ' is-animated' : ''}`}
        style={size ? { width: size.w, height: size.h } : undefined}
        onPointerEnter={onEnter}
        onPointerLeave={onLeave}
      >
          {state === 'compact' && (
            <button
              key="compact"
              ref={setPane}
              type="button"
              className="island-pane island-compact"
              aria-label={t.island.open}
              aria-expanded={false}
              onClick={() => setState('menu')}
            >
              <LabyrinthLogo className="logo" />
              <span className="sep" />
              {/* The pill shows the readings; the keyboard help is only in the menu. */}
              {sections.filter((s) => s.id !== 'teclado').map((s) => {
                const Icon = ICONS[s.id]
                return <Icon key={s.id} />
              })}
              <span className={`live${auto ? ' is-on' : ''}`} aria-hidden="true" />
            </button>
          )}

          {state === 'menu' && (
            <div key="menu" ref={setPane} className="island-pane island-menu">
              <div className="menu-head">
                <LabyrinthLogo className="logo" />
                <span className="menu-title">{t.title}</span>
                <span className="menu-status">{statusLabel}</span>
                <button
                  type="button"
                  role="switch"
                  className={`theme-switch${theme === 'night' ? ' is-night' : ''}`}
                  aria-checked={theme === 'night'}
                  aria-label={t.island.nightMode}
                  title={t.island.nightMode}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect()
                    onToggleTheme({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
                  }}
                >
                  <span className="theme-knob" aria-hidden="true" />
                  <SunIcon className="theme-sun" />
                  <MoonIcon className="theme-moon" />
                </button>
                {/* Touch only: with a mouse, leaving the menu already closes it. */}
                <button type="button" className="icon-btn menu-close" onClick={collapse} aria-label={t.island.close}>
                  <CloseIcon />
                </button>
              </div>
              <ul className="menu-grid" aria-label={t.island.sections}>
                {sections.map((s) => {
                  const Icon = ICONS[s.id]
                  return (
                    <li key={s.id} className={s.id === 'teclado' ? 'needs-keyboard' : undefined}>
                      <button type="button" className="tile" onClick={() => setState(s.id)}>
                        <Icon width={20} height={20} />
                        <span className="tile-text">
                          <span className="tile-label">{s.label}</span>
                          <span className="tile-sub">{s.subtitle}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
                <li>
                  <button
                    type="button"
                    className="tile tile-action"
                    onClick={() => {
                      onRandom()
                      collapse()
                    }}
                  >
                    <DiceIcon width={20} height={20} />
                    <span className="tile-text">
                      <span className="tile-label">{t.island.random}</span>
                      <span className="tile-sub">{t.island.randomSub}</span>
                    </span>
                  </button>
                </li>
              </ul>
              {typesOnScreen() ? (
                <button type="button" className="menu-search menu-search-open" onClick={() => flushSync(() => setTyping(true))}>
                  <SearchIcon width={17} height={17} aria-hidden="true" />
                  <span className={query ? 'is-filled' : undefined}>{query || t.island.searchPlaceholder}</span>
                </button>
              ) : (
                <form className="menu-search" onSubmit={submitSearch} role="search">
                  <SearchIcon width={17} height={17} aria-hidden="true" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value)
                      setQueryError(null)
                    }}
                    placeholder={t.island.searchPlaceholder}
                    aria-label={t.island.searchLabel}
                    aria-invalid={queryError ? true : undefined}
                    aria-describedby={queryError ? 'search-error' : undefined}
                    maxLength={MAX_NAME_LEN}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button type="submit" disabled={!query.trim()}>
                    {t.island.go}
                  </button>
                </form>
              )}
              {queryError && (
                <p id="search-error" className="menu-search-error" role="alert">
                  {t.errors[queryError]}
                </p>
              )}
              <div className="menu-speed" role="radiogroup" aria-label={t.island.speedGroup}>
                <span className="menu-speed-label">{t.island.speedLabel}</span>
                <div className="segmented">
                  {speeds.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      role="radio"
                      aria-checked={speed === o.id}
                      className={speed === o.id ? 'is-on' : undefined}
                      onClick={() => onSpeed(o.id)}
                    >
                      {t.speeds[o.id]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="menu-speed menu-lang" role="radiogroup" aria-label={t.island.langLabel}>
                <span className="menu-speed-label">{t.island.langLabel}</span>
                <div className="segmented">
                  {LANGS.map((l) => (
                    <button
                      key={l}
                      type="button"
                      role="radio"
                      lang={l}
                      aria-checked={lang === l}
                      className={lang === l ? 'is-on' : undefined}
                      onClick={() => onLang(l)}
                    >
                      {LANG_NAME[l]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="menu-controls">
                <button type="button" onClick={onToggleAuto} aria-pressed={auto}>
                  {auto ? <PauseIcon /> : <PlayIcon />}
                  <span>{auto ? t.island.pause : t.island.resume}</span>
                </button>
                <button type="button" onClick={onToggleSound} aria-pressed={sound}>
                  {sound ? <SoundOnIcon /> : <SoundOffIcon />}
                  <span>{sound ? t.island.sound : t.island.silence}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPresent()
                    collapse()
                  }}
                >
                  <PresentIcon />
                  <span>{t.island.toPresent}</span>
                </button>
              </div>
            </div>
          )}

          {section && (
            <article
              key={section.id}
              ref={setPane}
              className="island-pane island-reader"
              role="dialog"
              aria-labelledby="reader-title"
            >
              <header className="reader-head">
                <button type="button" className="icon-btn" onClick={() => setState('menu')} aria-label={t.island.backToMenu}>
                  <BackIcon />
                </button>
                <h2 id="reader-title">{section.title}</h2>
                <button type="button" className="icon-btn" onClick={collapse} aria-label={t.island.close}>
                  <CloseIcon />
                </button>
              </header>
              <div className="reader-body">
                {section.blocks.map((b, i) => (
                  <section key={i}>
                    {b.heading && <h3>{b.heading}</h3>}
                    <p>{b.text}</p>
                    {b.formulas && (
                      <dl className="formulas">
                        {b.formulas.map((fm) => (
                          <div key={fm.f}>
                            <dt>
                              <code>{fm.f}</code>
                            </dt>
                            <dd>{fm.reading}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                  </section>
                ))}
                {section.id === 'teclado' && <KeyboardPanel />}
                {section.id === 'logica' && <LogicPanel status={status} running={auto} />}
              </div>
            </article>
          )}
      </div>
      {typing && (
        <NameBar
          label={t.island.searchLabel}
          placeholder={t.island.searchPlaceholder}
          action={t.island.go}
          cancel={t.journey.cancel}
          initial={query}
          onSubmit={(name) => {
            const reason = search(name)
            return reason && t.errors[reason]
          }}
          onClose={() => setTyping(false)}
        />
      )}
    </div>
  )
}
