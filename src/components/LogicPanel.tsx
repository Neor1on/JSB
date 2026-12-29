import type { EngineStatus } from '../engine/GardenCore'
import { useLang } from '../i18n'
import { STAGE_LABEL, stageOf } from '../lifeTexts'
import { STRINGS } from '../strings'

/**
 * Live evaluation: a few predicate-calculus formulas interpreted on the
 * decision being looked at (a). Each row shows the formula, its reading and its
 * truth value, which changes while the garden is walked.
 */
interface Row {
  f: string
  reading: string
  value: boolean | string
  note?: string
}

function folio(seed: number) {
  const h = (seed >>> 0).toString(16).padStart(8, '0')
  return `${h.slice(0, 4)}·${h.slice(4)}`
}

export function LogicPanel({ status, running }: { status: EngineStatus; running: boolean }) {
  const lang = useLang()
  const t = STRINGS[lang].logic
  const r = t.rows
  const P = t.pred
  const { level, branches, trail } = status
  const k = branches || 0
  const rows: Row[] = [
    { f: `${P.Decision}(a)`, reading: r.decision(folio(status.seed)), value: true },
    {
      f: `∃s₁ … ∃s${sub(k)} (⋀ ${P.Leaves}(sᵢ, a) ∧ ⋀ sᵢ ≠ sⱼ)`,
      reading: r.forks(k),
      value: k >= 2,
    },
    { f: `${P.Present}(a)`, reading: r.present, value: level === 0 },
    { f: `${P.Before}(p₀, a)`, reading: r.after, value: level > 0 },
    { f: `${P.Before}(a, p₀)`, reading: r.before, value: level < 0 },
    { f: `∃y ${P.Before}(y, a)`, reading: r.hasBefore, value: true, note: r.alwaysBefore },
    { f: `∃y ${P.Before}(a, y)`, reading: r.hasAfter, value: true, note: r.alwaysAfter },
    { f: `${P.Drift}(a)`, reading: r.drift, value: running },
    {
      f: `∃s (${P.Marked}(s) ∧ ${P.Leaves}(s, a))`,
      reading: trail ? (trail.dest ? r.trailDest : r.trailStep(trail.step, trail.total)) : r.trailAny,
      value: !!trail,
    },
    { f: `${P.Stage}(a)`, reading: r.stage, value: STAGE_LABEL[lang][stageOf(level)] },
    { f: '◇p ∧ ◇¬p', reading: r.possible, value: k >= 2 },
    { f: 'p ∧ ¬p', reading: r.contradiction, value: false, note: r.neverContradiction },
  ]

  return (
    <section className="logic-panel" aria-label={t.title}>
      <h3>{t.title}</h3>
      <p className="logic-intro">
        {t.intro[0]}
        <em>a</em>
        {t.intro[1]}
      </p>
      <ul>
        {rows.map((row) => (
          <li key={row.f}>
            <code className="logic-f">{row.f}</code>
            <span className={`logic-v ${typeof row.value === 'string' ? 'is-val' : row.value ? 'is-true' : 'is-false'}`}>
              {typeof row.value === 'string' ? row.value : row.value ? t.yes : t.no}
            </span>
            <span className="logic-reading">
              {row.reading}
              {row.note && <em> {row.note}</em>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Subscript for a number (s₁₈). */
function sub(n: number) {
  const digits = '₀₁₂₃₄₅₆₇₈₉'
  return String(n)
    .split('')
    .map((d) => digits[Number(d)] ?? d)
    .join('')
}
