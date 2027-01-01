import type { CSSProperties } from 'react'
import type { Meeting } from '../lifeDecisions'

interface Props {
  /** Stage names, one per step. */
  stages: string[]
  step: number
  split: number | null
  meetings: Meeting[]
  label: string
  /** What a stage is for the two lives: shared, apart or a meeting. */
  describe: (stage: string, kind: BraidKind) => string
  onGo: (step: number) => void
}

export type BraidKind = 'shared' | 'split' | 'apart' | 'meeting'

/** How the two lives are at a step. */
export function kindAt(step: number, split: number | null, meetings: Meeting[]): BraidKind {
  if (split === null || step < split) return 'shared'
  if (step === split) return 'split'
  return meetings.some((m) => m.step === step) ? 'meeting' : 'apart'
}

/** One column per step; heights in the same units (the drawing keeps its proportions). */
const COL = 40
const MID = 20
const GAP = 11

/**
 * The plan of the labyrinth: the two lives as two threads through the six
 * stages. They run together while they choose alike, open where they part and
 * touch again at each place where they meet. Each stage can be tapped to go there.
 */
export function LifeBraid({ stages, step, split, meetings, label, describe, onGo }: Props) {
  const kinds = stages.map((_, i) => kindAt(i + 1, split, meetings))
  // At the decision where they part they still stand together: they open after it.
  const off = kinds.map((k) => (k === 'apart' ? GAP : 0))
  const x = (i: number) => COL * (i + 0.5)
  const W = COL * stages.length
  // If they part at the last decision, the threads open on their way out.
  const end = split === null ? 0 : GAP
  const thread = (side: 1 | -1) => {
    let d = `M0 ${MID} L${x(0)} ${MID}`
    for (let i = 1; i <= stages.length; i++) {
      const to = i < stages.length ? x(i) : W
      const from = x(i - 1)
      const m = (from + to) / 2
      const y0 = MID + side * off[i - 1]
      const y1 = MID + side * (i < stages.length ? off[i] : end)
      if (kinds[i - 1] === 'meeting' && kinds[i] === 'meeting') {
        // Two places in a row: they part between one and the next.
        const y = MID + side * GAP * 0.8
        const q = (to - from) / 4
        d += ` C${from + q} ${y0} ${m - q} ${y} ${m} ${y} S${to - q} ${y1} ${to} ${y1}`
        continue
      }
      d += ` C${m} ${y0} ${m} ${y1} ${to} ${y1}`
    }
    return d
  }
  return (
    <div className="braid" role="group" aria-label={label} style={{ '--n': stages.length } as CSSProperties}>
      <svg viewBox={`0 0 ${W} ${2 * MID}`} aria-hidden="true">
        <path className="braid-iron" d={thread(1)} />
        <path className="braid-rubric" d={thread(-1)} />
        {kinds.map((k, i) =>
          k === 'apart' ? (
            <g key={i}>
              <circle className="braid-dot-rubric" cx={x(i)} cy={MID - GAP} r={2.4} />
              <circle className="braid-dot-iron" cx={x(i)} cy={MID + GAP} r={2.4} />
            </g>
          ) : (
            <g key={i}>
              {k === 'meeting' && <circle className="braid-meeting" cx={x(i)} cy={MID} r={7} />}
              {k === 'split' && <circle className="braid-split" cx={x(i)} cy={MID} r={5.4} />}
              <circle className="braid-dot-rubric" cx={x(i)} cy={MID} r={3} />
            </g>
          ),
        )}
      </svg>
      {stages.map((s, i) => (
        <button
          key={s}
          type="button"
          className={i + 1 === step ? 'is-on' : undefined}
          aria-current={i + 1 === step ? 'step' : undefined}
          aria-label={describe(s, kinds[i])}
          title={describe(s, kinds[i])}
          onClick={() => onGo(i + 1)}
        />
      ))}
    </div>
  )
}

/** The two threads of each case, red over blue. */
const ICON: Record<BraidKind, [red: string, blue: string]> = {
  shared: ['M1 8H27', 'M1 8H27'],
  split: ['M1 8H9C16 8 16 3 27 3', 'M1 8H9C16 8 16 13 27 13'],
  apart: ['M1 3H27', 'M1 13H27'],
  meeting: ['M1 3C8 3 8 8 14 8H27', 'M1 13C8 13 8 8 14 8H27'],
}

/** A small drawing of how the two lives are, with the same threads as the braid. */
export function LifeStateIcon({ kind }: { kind: BraidKind }) {
  const [red, blue] = ICON[kind]
  return (
    <svg className="braid-icon" viewBox="0 0 28 16" aria-hidden="true">
      <path className="braid-iron" d={blue} />
      <path className="braid-rubric" d={red} />
      {kind === 'meeting' && <circle className="braid-meeting" cx={14} cy={8} r={4} />}
    </svg>
  )
}
