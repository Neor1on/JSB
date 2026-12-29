import { useRef, useState, type FormEvent } from 'react'
import type { LifeInfo, LifeSlot } from '../engine/GardenCore'
import { useLang } from '../i18n'
import { MAX_NAME_LEN, stepText } from '../lifeDecisions'
import { STRINGS, type LifeError } from '../strings'

export interface JourneyState {
  lives: [LifeInfo | null, LifeInfo | null]
  /** The life the card follows. */
  active: LifeSlot
  /** Visible step (1…6). */
  step: number
  /** First step where the two lives part (null: there is only one, or they agree everywhere). */
  split: number | null
}

interface Props {
  state: JourneyState
  onGo: (step: number, slot?: LifeSlot) => void
  onWhatIf: (step: number, option: number) => void
  /** Crosses with another name; returns the reason if the name is not valid. */
  onCross: (name: string) => Promise<LifeError | null>
  onClearSecond: () => void
  onClose: () => void
}

/** How far a finger must swipe over the card to change decision. */
const SWIPE_PX = 48

/**
 * The card of a life's journey: the stage, the question, what was chosen and
 * the other options, which can be tapped to follow another life ("what if?").
 * With two lives (another name or an alternative) it shows where they part.
 */
export function JourneyCard({ state, onGo, onWhatIf, onCross, onClearSecond, onClose }: Props) {
  const lang = useLang()
  const t = STRINGS[lang].journey
  const errors = STRINGS[lang].errors
  const { lives, active, step, split } = state
  const life = lives[active]!
  const other = lives[active === 0 ? 1 : 0]
  const st = stepText(life.journey[step - 1], lang)
  const stageOf = (l: LifeInfo, s: number) => stepText(l.journey[s - 1], lang).stageLabel.toLowerCase()
  const total = life.journey.length
  const [crossing, setCrossing] = useState(false)
  const [crossName, setCrossName] = useState('')
  const [crossError, setCrossError] = useState<LifeError | null>(null)

  // Up to the step where they part, both lives stand at the same decision:
  // the card can show what the other one chose.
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

  // Swiping sideways changes decision (on touch screens).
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
    if (second.altFrom !== null) return t.altRelation(second.name, stageOf(first, second.altFrom))
    if (split === null) return t.sameEverywhere(first.name, second.name)
    const where = stageOf(first, split)
    return split === 1 ? t.splitFirst(first.name, second.name, where) : t.splitAfter(first.name, second.name, split - 1, where)
  })()

  return (
    <section
      className={`journey is-life-${active}`}
      aria-label={t.trailOf(life.name)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <header className="journey-head">
        <div className="journey-lives" role="tablist" aria-label={t.lives}>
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
                  {l.altFrom !== null && <em> · {t.anotherLife}</em>}
                </span>
              </button>
            ) : null,
          )}
        </div>
        <span className="journey-stage">
          {st.stageLabel} · {t.stepOf(step, total)}
        </span>
        <button type="button" className="journey-close" onClick={onClose} aria-label={t.closeLabel}>
          ×
        </button>
      </header>

      {relation && <p className="journey-relation">{relation}</p>}

      <div aria-live="polite">
        <p className="journey-question">{st.question}</p>
        <p className="journey-chosen">{t.chosen(life.name, st.options[life.journey[step - 1].chosen])}</p>
      </div>
      <div className="journey-alts">
        <span className="journey-alts-label">{t.whatIf}</span>
        <div className="journey-chips">
          {st.options.map((o, i) =>
            i === life.journey[step - 1].chosen ? null : (
              <button
                key={i}
                type="button"
                className={`journey-chip${i === otherPick ? ' is-other' : ''}`}
                onClick={() => onWhatIf(step, i)}
                title={t.whatIfTitle(life.name, o)}
              >
                {o}
                {i === otherPick && other && (
                  <span className="journey-chip-who">
                    {' · '}
                    {other.name !== life.name ? other.name : other.altFrom !== null ? t.anotherLife : t.originalLife}
                  </span>
                )}
              </button>
            ),
          )}
        </div>
      </div>

      <nav className="journey-nav">
        <button type="button" onClick={() => onGo(step - 1)} disabled={step === 1} aria-label={t.prevLabel}>
          ←<span className="journey-nav-text"> {t.prev}</span>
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
          aria-label={step === total ? t.finishLabel : t.nextLabel}
        >
          {step === total ? t.finish : <><span className="journey-nav-text">{t.next} </span>→</>}
        </button>
      </nav>

      <footer className="journey-foot">
        {lives[1] ? (
          <button type="button" className="journey-link" onClick={onClearSecond}>
            {lives[1].altFrom !== null ? t.removeAlt : t.removeName(lives[1].name)}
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
              placeholder={t.crossPlaceholder}
              aria-label={t.crossLabel}
              aria-invalid={crossError ? true : undefined}
              maxLength={MAX_NAME_LEN}
              autoComplete="off"
              spellCheck={false}
              autoFocus
            />
            <button type="submit">{t.cross}</button>
            <button type="button" className="journey-link" onClick={() => setCrossing(false)}>
              {t.cancel}
            </button>
            {crossError && (
              <span className="journey-error" role="alert">
                {errors[crossError]}
              </span>
            )}
          </form>
        ) : (
          <button type="button" className="journey-link" onClick={() => setCrossing(true)}>
            {t.crossOpen}
          </button>
        )}
      </footer>
    </section>
  )
}
