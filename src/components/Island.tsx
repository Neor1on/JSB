import { useCallback, useEffect, useRef, useState, type ComponentType, type FormEvent, type SVGProps } from 'react'
import { AnimatePresence, motion, type Transition } from 'motion/react'
import { SECTIONS, type SectionId } from '../content'
import { LabyrinthLogo } from './LabyrinthLogo'
import { LogicPanel } from './LogicPanel'
import type { EngineStatus } from '../engine/GardenCore'
import {
  BackIcon,
  BookIcon,
  CloseIcon,
  DiceIcon,
  FractalIcon,
  IdeaIcon,
  LabyrinthIcon,
  LogicIcon,
  PauseIcon,
  PlayIcon,
  PresentIcon,
  SearchIcon,
  SoundOffIcon,
  SoundOnIcon,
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
}

/** Resorte con un rebote apenas perceptible, como la isla dinámica. */
const SPRING: Transition = { type: 'spring', stiffness: 420, damping: 34, mass: 0.9 }

const FADE = {
  initial: { opacity: 0, filter: 'blur(6px)', scale: 0.97 },
  animate: { opacity: 1, filter: 'blur(0px)', scale: 1, transition: { duration: 0.28, delay: 0.06 } },
  exit: { opacity: 0, filter: 'blur(4px)', scale: 0.98, transition: { duration: 0.14 } },
}

const RADIUS: Record<'compact' | 'menu' | 'reader', number> = { compact: 22, menu: 30, reader: 30 }

export interface SpeedOption {
  id: string
  label: string
  multiplier: number
}

interface Props {
  auto: boolean
  sound: boolean
  status: EngineStatus
  speeds: readonly SpeedOption[]
  speed: string
  onSpeed: (id: string) => void
  onToggleAuto: () => void
  onToggleSound: () => void
  onPresent: () => void
  onRandom: () => void
  onSearch: (text: string) => void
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
}: Props) {
  const [state, setState] = useState<IslandState>('compact')
  const [query, setQuery] = useState('')
  const ref = useRef<HTMLDivElement>(null)
  const leaveTimer = useRef<number>(0)
  const isReader = state !== 'compact' && state !== 'menu'
  const kind = isReader ? 'reader' : state
  const section = isReader ? SECTIONS.find((s) => s.id === state)! : null

  const collapse = useCallback(() => setState('compact'), [])

  // Cerrar con Escape o tocando fuera de la isla.
  useEffect(() => {
    if (state === 'compact') return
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
  }, [state, collapse])

  // Al pasar el mouse se despliega el menú; al salir vuelve a la píldora.
  const onEnter = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    window.clearTimeout(leaveTimer.current)
    setState((s) => (s === 'compact' ? 'menu' : s))
  }
  const onLeave = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    // Mientras se escribe una búsqueda, la isla no se cierra al salir el mouse.
    if (document.activeElement instanceof HTMLInputElement && ref.current?.contains(document.activeElement)) return
    window.clearTimeout(leaveTimer.current)
    leaveTimer.current = window.setTimeout(() => {
      setState((s) => (s === 'menu' ? 'compact' : s))
    }, 260)
  }

  const submitSearch = (e: FormEvent) => {
    e.preventDefault()
    const text = query.trim()
    if (!text) return
    onSearch(text)
    collapse()
  }

  const level = status.level
  const statusLabel = level === 0 ? 'Presente' : level > 0 ? `+${level}` : `−${-level}`

  return (
    <div className="island-wrap">
      <motion.div
        ref={ref}
        layout
        className={`island island-${kind}`}
        initial={false}
        animate={{ borderRadius: RADIUS[kind] }}
        transition={SPRING}
        onPointerEnter={onEnter}
        onPointerLeave={onLeave}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {state === 'compact' && (
            <motion.button
              key="compact"
              type="button"
              className="island-compact"
              aria-label="Abrir menú"
              aria-expanded={false}
              onClick={() => setState('menu')}
              {...FADE}
            >
              <LabyrinthLogo className="logo" />
              <span className="sep" />
              {SECTIONS.map((s) => {
                const Icon = ICONS[s.id]
                return <Icon key={s.id} />
              })}
              <span className={`live${auto ? ' is-on' : ''}`} aria-hidden="true" />
            </motion.button>
          )}

          {state === 'menu' && (
            <motion.div key="menu" className="island-menu" {...FADE}>
              <div className="menu-head">
                <LabyrinthLogo className="logo" />
                <span className="menu-title">El jardín de senderos que se bifurcan</span>
                <span className="menu-status">{statusLabel}</span>
              </div>
              <ul className="menu-grid" aria-label="Secciones">
                {SECTIONS.map((s) => {
                  const Icon = ICONS[s.id]
                  return (
                    <li key={s.id}>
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
                      <span className="tile-label">Sendero al azar</span>
                      <span className="tile-sub">Saltar a cualquier rama</span>
                    </span>
                  </button>
                </li>
              </ul>
              <form className="menu-search" onSubmit={submitSearch} role="search">
                <SearchIcon width={17} height={17} aria-hidden="true" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar tu sendero: un nombre, una fecha, una pregunta"
                  aria-label="Buscar tu sendero"
                  maxLength={120}
                  autoComplete="off"
                  spellCheck={false}
                />
                <button type="submit" disabled={!query.trim()}>
                  Ir
                </button>
              </form>
              <div className="menu-speed" role="radiogroup" aria-label="Velocidad de la deriva">
                <span className="menu-speed-label">Velocidad</span>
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
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="menu-controls">
                <button type="button" onClick={onToggleAuto} aria-pressed={auto}>
                  {auto ? <PauseIcon /> : <PlayIcon />}
                  <span>{auto ? 'Pausar' : 'Reanudar'}</span>
                </button>
                <button type="button" onClick={onToggleSound} aria-pressed={sound}>
                  {sound ? <SoundOnIcon /> : <SoundOffIcon />}
                  <span>{sound ? 'Sonido' : 'Silencio'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onPresent()
                    collapse()
                  }}
                >
                  <PresentIcon />
                  <span>Volver al presente</span>
                </button>
              </div>
            </motion.div>
          )}

          {section && (
            <motion.article
              key={section.id}
              className="island-reader"
              role="dialog"
              aria-labelledby="reader-title"
              {...FADE}
            >
              <header className="reader-head">
                <button type="button" className="icon-btn" onClick={() => setState('menu')} aria-label="Volver al menú">
                  <BackIcon />
                </button>
                <h2 id="reader-title">{section.title}</h2>
                <button type="button" className="icon-btn" onClick={collapse} aria-label="Cerrar">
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
                {section.id === 'logica' && <LogicPanel status={status} running={auto} />}
              </div>
            </motion.article>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
