import { useRef, useState, type FormEvent } from 'react'
import type { LifeInfo, LifeSlot } from '../engine/GardenCore'

export interface JourneyState {
  lives: [LifeInfo | null, LifeInfo | null]
  /** La vida que sigue la ficha. */
  active: LifeSlot
  /** Paso visible (1…6). */
  step: number
  /** Primer paso en que las dos vidas se separan (null: hay una sola, o coinciden en todo). */
  split: number | null
}

interface Props {
  state: JourneyState
  onGo: (step: number, slot?: LifeSlot) => void
  onWhatIf: (step: number, option: number) => void
  /** Cruza con otro nombre; devuelve el motivo si el nombre no vale. */
  onCross: (name: string) => Promise<string | null>
  onClearSecond: () => void
  onClose: () => void
}

/** Cuánto hay que deslizar el dedo sobre la ficha para pasar de decisión. */
const SWIPE_PX = 48

/**
 * Ficha del recorrido de una vida: la etapa, la pregunta, lo que se eligió y
 * las otras opciones, que se pueden tocar para seguir otra vida («¿y si?»).
 * Con dos vidas (otro nombre o una alternativa) muestra dónde se separan.
 */
export function JourneyCard({ state, onGo, onWhatIf, onCross, onClearSecond, onClose }: Props) {
  const { lives, active, step, split } = state
  const life = lives[active]!
  const other = lives[active === 0 ? 1 : 0]
  const st = life.journey[step - 1]
  const total = life.journey.length
  const [crossing, setCrossing] = useState(false)
  const [crossName, setCrossName] = useState('')
  const [crossError, setCrossError] = useState<string | null>(null)

  // Hasta el paso en que se separan, las dos vidas están en la misma decisión:
  // se puede señalar qué eligió la otra.
  const shared = other && (split === null || step <= split)
  const otherPick = shared ? other.journey[step - 1].chosen : -1

  const submitCross = async (e: FormEvent) => {
    e.preventDefault()
    const reason = await onCross(crossName)
    if (reason) setCrossError(reason)
    else {
      setCrossing(false)
      setCrossName('')
      setCrossError(null)
    }
  }

  // Deslizar el dedo a los lados pasa de decisión (en pantallas táctiles).
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0]
    touch.current = { x: t.clientX, y: t.clientY }
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current
    touch.current = null
    if (!start) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(t.clientY - start.y) * 1.5) return
    const next = step + (dx < 0 ? 1 : -1)
    if (next >= 1 && next <= total) onGo(next)
  }

  const relation = (() => {
    const second = lives[1]
    if (!second) return null
    const first = lives[0]!
    if (second.altFrom !== null) {
      return `Otra vida de ${second.name}: desde la ${first.journey[second.altFrom - 1].stageLabel.toLowerCase()} elige distinto.`
    }
    if (split === null) return `${first.name} y ${second.name} eligen lo mismo en todo: comparten el sendero.`
    const where = first.journey[split - 1].stageLabel.toLowerCase()
    return split === 1
      ? `${first.name} y ${second.name} se separan en la primera decisión, la ${where}.`
      : `${first.name} y ${second.name} comparten ${split - 1} ${split - 1 === 1 ? 'decisión' : 'decisiones'} y se separan en la ${where}.`
  })()

  return (
    <section
      className={`journey is-life-${active}`}
      aria-label={`Sendero de ${life.name}`}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <header className="journey-head">
        <div className="journey-lives" role="tablist" aria-label="Vidas marcadas">
          {lives.map((l, slot) =>
            l ? (
              <button
                key={slot}
                type="button"
                role="tab"
                aria-selected={slot === active}
                className={`journey-life life-${slot}${slot === active ? ' is-on' : ''}`}
                onClick={() => slot !== active && onGo(step, slot as LifeSlot)}
              >
                <span className="journey-dot" aria-hidden="true" />
                <span className="journey-name">
                  {l.name}
                  {l.altFrom !== null && <em> · otra vida</em>}
                </span>
              </button>
            ) : null,
          )}
        </div>
        <span className="journey-stage">
          {st.stageLabel} · {step} de {total}
        </span>
        <button type="button" className="journey-close" onClick={onClose} aria-label="Cerrar el recorrido y borrar los senderos">
          ×
        </button>
      </header>

      {relation && <p className="journey-relation">{relation}</p>}

      <div aria-live="polite">
        <p className="journey-question">{st.question}</p>
        <p className="journey-chosen">
          {life.name} {st.options[st.chosen]}.
        </p>
      </div>
      <div className="journey-alts">
        <span className="journey-alts-label">¿Y si…?</span>
        <div className="journey-chips">
          {st.options.map((o, i) =>
            i === st.chosen ? null : (
              <button
                key={i}
                type="button"
                className={`journey-chip${i === otherPick ? ' is-other' : ''}`}
                onClick={() => onWhatIf(step, i)}
                title={`Seguir la vida en la que ${life.name} ${o}`}
              >
                {o}
                {i === otherPick && other && (
                  <span className="journey-chip-who">
                    {' · '}
                    {other.name !== life.name ? other.name : other.altFrom !== null ? 'otra vida' : 'vida original'}
                  </span>
                )}
              </button>
            ),
          )}
        </div>
      </div>

      <nav className="journey-nav">
        <button type="button" onClick={() => onGo(step - 1)} disabled={step === 1} aria-label="Decisión anterior">
          ←<span className="journey-nav-text"> Anterior</span>
        </button>
        <ol className="journey-steps" aria-hidden="true">
          {life.journey.map((s, i) => (
            <li
              key={s.stage}
              className={`${i + 1 === step ? 'is-on' : i + 1 < step ? 'is-past' : ''}${split === i + 1 ? ' is-split' : ''}`}
            />
          ))}
        </ol>
        <button
          type="button"
          onClick={() => (step === total ? onClose() : onGo(step + 1))}
          aria-label={step === total ? 'Terminar el recorrido' : 'Decisión siguiente'}
        >
          {step === total ? 'Terminar' : <><span className="journey-nav-text">Siguiente </span>→</>}
        </button>
      </nav>

      <footer className="journey-foot">
        {lives[1] ? (
          <button type="button" className="journey-link" onClick={onClearSecond}>
            Quitar {lives[1].altFrom !== null ? 'la otra vida' : `el sendero de ${lives[1].name}`}
          </button>
        ) : crossing ? (
          <form className="journey-cross" onSubmit={submitCross}>
            <input
              type="text"
              value={crossName}
              onChange={(e) => {
                setCrossName(e.target.value)
                setCrossError(null)
              }}
              placeholder="Otro nombre"
              aria-label="Otro nombre para cruzar"
              aria-invalid={crossError ? true : undefined}
              maxLength={40}
              autoComplete="off"
              spellCheck={false}
              autoFocus
            />
            <button type="submit">Cruzar</button>
            <button type="button" className="journey-link" onClick={() => setCrossing(false)}>
              Cancelar
            </button>
            {crossError && (
              <span className="journey-error" role="alert">
                {crossError}
              </span>
            )}
          </form>
        ) : (
          <button type="button" className="journey-link" onClick={() => setCrossing(true)}>
            + Cruzar con otro nombre
          </button>
        )}
      </footer>
    </section>
  )
}
