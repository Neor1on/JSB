import type { EngineStatus } from '../engine/GardenCore'
import { STAGE_LABEL, stageOf } from '../lifeTexts'

/**
 * Evaluación en vivo: unas fórmulas del cálculo de predicados interpretadas sobre
 * la decisión que se está mirando (a). Cada fila muestra la fórmula, su lectura
 * y su valor de verdad, que cambia mientras se recorre el jardín.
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
  const { level, branches, trail } = status
  const k = branches || 0
  const rows: Row[] = [
    {
      f: 'Decisión(a)',
      reading: `a es la decisión que se está mirando (folio ${folio(status.seed)}).`,
      value: true,
    },
    {
      f: `∃s₁ … ∃s${sub(k)} (⋀ Sale(sᵢ, a) ∧ ⋀ sᵢ ≠ sⱼ)`,
      reading: `a se abre en ${k} senderos distintos.`,
      value: k >= 2,
    },
    { f: 'Presente(a)', reading: 'a es el presente.', value: level === 0 },
    { f: 'Antes(p₀, a)', reading: 'el presente p₀ ocurre antes que a.', value: level > 0 },
    { f: 'Antes(a, p₀)', reading: 'a ocurre antes que el presente.', value: level < 0 },
    {
      f: '∃y Antes(y, a)',
      reading: 'hay una decisión anterior a a.',
      value: true,
      note: 'Siempre: el pasado se inventa sin fin.',
    },
    { f: '∃y Antes(a, y)', reading: 'hay una decisión posterior a a.', value: true, note: 'Siempre: el futuro no termina.' },
    { f: 'Deriva(a)', reading: 'la cámara está recorriendo un sendero ahora.', value: running },
    {
      f: '∃s (Rubricado(s) ∧ Sale(s, a))',
      reading: trail
        ? trail.dest
          ? 'a es el destino del sendero buscado.'
          : `de a sale el sendero buscado (paso ${trail.step} de ${trail.total}).`
        : 'de a sale el sendero buscado.',
      value: !!trail,
    },
    {
      f: 'Etapa(a)',
      reading: 'la etapa de la vida a la que pertenecen las decisiones de este nivel.',
      value: STAGE_LABEL[stageOf(level)],
    },
    {
      f: '◇p ∧ ◇¬p',
      reading: 'p («decir que sí») es posible en algún sendero que sale de a, y su negación en otro.',
      value: k >= 2,
    },
    { f: 'p ∧ ¬p', reading: 'p y su negación en el mismo sendero.', value: false, note: 'Nunca: no hay contradicción.' },
  ]

  return (
    <section className="logic-panel" aria-label="Evaluación en vivo">
      <h3>Evaluación en vivo</h3>
      <p className="logic-intro">
        Estas fórmulas se interpretan sobre la decisión que se está mirando, <em>a</em>. Sus valores cambian mientras
        se recorre el jardín.
      </p>
      <ul>
        {rows.map((r) => (
          <li key={r.f}>
            <code className="logic-f">{r.f}</code>
            <span className={`logic-v ${typeof r.value === 'string' ? 'is-val' : r.value ? 'is-true' : 'is-false'}`}>
              {typeof r.value === 'string' ? r.value : r.value ? 'V' : 'F'}
            </span>
            <span className="logic-reading">
              {r.reading}
              {r.note && <em> {r.note}</em>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Subíndice para un número (s₁₈). */
function sub(n: number) {
  const digits = '₀₁₂₃₄₅₆₇₈₉'
  return String(n)
    .split('')
    .map((d) => digits[Number(d)] ?? d)
    .join('')
}
