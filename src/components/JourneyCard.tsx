import { useRef, useState, type FormEvent } from 'react'
import type { LifeInfo, LifeSlot } from '../engine/GardenCore'
import { flushSync } from 'react-dom'
import { useLang } from '../i18n'
import { MAX_NAME_LEN, stepText, type Meeting } from '../lifeDecisions'
import { PLACE_LABEL } from '../places'
import { STRINGS, type LifeError } from '../strings'
import { LifeBraid, LifeStateIcon, kindAt } from './LifeBraid'
import { NameBar, typesOnScreen } from './NameBar'

export interface JourneyState {
  lives: [LifeInfo | null, LifeInfo | null]
  /** The life the card follows. */
  active: LifeSlot
  /** Visible step (1…6). */
  step: number
  /** First step where the two lives part (null: there is only one, or they agree everywhere). */
  split: number | null
  /** The decisions where they meet again after parting. */
  meetings: Meeting[]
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
  const { lives, active, step, split, meetings } = state
  const life = lives[active]!
  const other = lives[active === 0 ? 1 : 0]
  const st = stepText(life.journey[step - 1], lang)
  const stageOf = (l: LifeInfo, s: number) => stepText(l.journey[s - 1], lang).stageLabel.toLowerCase()
  const total = life.journey.length
  const [crossing, setCrossing] = useState(false)
  /** Written in the bar over the on-screen keyboard instead of in the card. */
  const [crossInBar, setCrossInBar] = useState(false)
  const openCross = () => {
    if (typesOnScreen()) flushSync(() => setCrossInBar(true))
    else setCrossing(true)
  }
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

  // Connections are between different people: two lives of one person ("what
  // if?") only part.
  const samePerson = other?.name === life.name

  // How the two lives are at this step: in a few words and in a sentence.
  const relation = (() => {
    if (!other || samePerson) return null
    const kind = kindAt(step, split, meetings)
    const who = other.name
    const theirs = stepText(other.journey[step - 1], lang).options[other.journey[step - 1].chosen]
    if (kind === 'shared') return { kind, text: t.sharedText(who) }
    if (kind === 'split') {
      const again = step === total ? '' : ` ${t.meetsAgain(meetings.map((m) => ({ stage: stageOf(life, m.step), place: PLACE_LABEL[lang][m.place] })))}`
      return { kind, text: t.splitText(who, theirs) + again }
    }
    if (kind === 'apart') return { kind, text: t.apartText(who, theirs) }
    // They meet: what each one chose, and when, is what takes them there.
    const m = meetings.find((x) => x.step === step)!
    const place = PLACE_LABEL[lang][m.place]
    const rival: LifeSlot = active === 0 ? 1 : 0
    const chose = (l: LifeInfo, at: number) => {
      const s = l.journey[at - 1]
      return stepText(s, lang).options[s.chosen]
    }
    if (m.at[active] === step) {
      const when = m.at[rival] === step ? null : stageOf(other, m.at[rival])
      return { kind, place, text: t.meetingText(life.name, chose(life, step), who, chose(other, m.at[rival]), when) }
    }
    const text = t.elsewhereText(who, place, life.name, stageOf(life, m.at[active]))
    return { kind: 'apart' as const, text, host: rival }
  })()

  const removeLabel = lives[1] ? (lives[1].altFrom !== null ? t.removeAlt : t.removeName(lives[1].name)) : undefined

  return (
    <>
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
          {lives[1] ? (
            <button
              type="button"
              className="journey-second"
              onClick={onClearSecond}
              aria-label={removeLabel}
              title={removeLabel}
            >
              <span className="journey-second-text">{t.remove}</span>
              <span className="journey-second-sign">−</span>
            </button>
          ) : (
            !crossing && (
              <button type="button" className="journey-second is-add" onClick={openCross}>
                {t.crossOpen}
              </button>
            )
          )}
        </div>
        <span className="journey-stage">
          {st.stageLabel} · {t.stepOf(step, total)}
        </span>
        <button type="button" className="journey-close" onClick={onClose} aria-label={t.closeLabel}>
          ×
        </button>
      </header>

      {crossing && !lives[1] && (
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
      )}

      {samePerson && split !== null && (
        <div className="journey-relation">
          <p>{t.altRelation(life.name, stageOf(life, split))}</p>
        </div>
      )}
      {relation && (
        <div className={`journey-relation is-${relation.kind}`}>
          <LifeStateIcon kind={relation.kind} />
          <p>
            <strong>
              {t.state[relation.kind]}
              {relation.place && `: ${relation.place}`}.
            </strong> {relation.text}
            {relation.host !== undefined && (
              <>
                {' '}
                <button type="button" className="journey-link" onClick={() => onGo(step, relation.host)}>
                  {t.seeMeeting}
                </button>
              </>
            )}
          </p>
        </div>
      )}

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
                title={samePerson && active === 1 && i === otherPick ? t.backTitle : t.whatIfTitle(life.name, o)}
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
        {other && !samePerson ? (
          <LifeBraid
            stages={life.journey.map((_, i) => stepText(life.journey[i], lang).stageLabel)}
            step={step}
            split={split}
            meetings={meetings}
            label={t.braid}
            describe={(stage, kind) => t.braidStage[kind](stage)}
            onGo={(s) => onGo(s)}
          />
        ) : (
          <ol className="journey-steps" aria-hidden="true">
            {life.journey.map((s, i) => (
              <li
                key={s.stage}
                className={`${i + 1 === step ? 'is-on' : i + 1 < step ? 'is-past' : ''}${split === i + 1 ? ' is-split' : ''}`}
              />
            ))}
          </ol>
        )}
        <button
          type="button"
          onClick={() => (step === total ? onClose() : onGo(step + 1))}
          aria-label={step === total ? t.finishLabel : t.nextLabel}
        >
          {step === total ? <><span className="journey-nav-text">{t.finish} </span>✓</> : <><span className="journey-nav-text">{t.next} </span>→</>}
        </button>
      </nav>
    </section>
    {crossInBar && (
      <NameBar
        label={t.crossLabel}
        placeholder={t.crossPlaceholder}
        action={t.cross}
        cancel={t.cancel}
        onSubmit={async (name) => {
          const reason = await onCross(name)
          return reason && errors[reason]
        }}
        onClose={() => setCrossInBar(false)}
      />
    )}
    </>
  )
}
