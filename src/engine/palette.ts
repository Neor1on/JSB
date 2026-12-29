/**
 * The two looks of the garden. Day is ink on aged paper; night is the same
 * manuscript by candlelight: dark chestnut paper, warm ivory ink, and the two
 * lives in inks lifted enough to glow on the dark.
 *
 * Everything the engine paints comes from here, so switching theme only
 * rebuilds palettes and redraws once: it costs nothing per frame.
 */
export type Theme = 'day' | 'night'

export const THEMES: readonly Theme[] = ['day', 'night']

export interface InkStyle {
  /** Ink colour of the farthest (smallest) fans: it fades into the paper. */
  far: [number, number, number]
  /** Ink colour of the nearest fans. */
  near: [number, number, number]
  /** Stroke width multiplier. */
  width: number
  labels: boolean
  /** Colour of the halo behind the path labels: the paper's. */
  halo: string
}

export interface Palette {
  main: InkStyle
  ghost: InkStyle
  /** Opacity of the ghost garden on the GPU. */
  ghostAlpha: number
  /** The first life: rubrication red. */
  rubric: string
  /** The second life: iron-gall blue. */
  ironGall: string
  /** Brightness of the fireflies (multiplies their opacity). */
  glow: number
}

export const PALETTES: Record<Theme, Palette> = {
  day: {
    main: { far: [132, 110, 84], near: [30, 26, 22], width: 1, labels: true, halo: 'rgb(244, 238, 226)' },
    ghost: { far: [200, 184, 158], near: [128, 112, 92], width: 2.2, labels: false, halo: 'rgb(244, 238, 226)' },
    ghostAlpha: 0.42,
    rubric: 'rgb(168, 58, 34)',
    ironGall: 'rgb(46, 74, 112)',
    glow: 1,
  },
  night: {
    main: { far: [104, 90, 72], near: [239, 228, 207], width: 1, labels: true, halo: 'rgb(24, 20, 16)' },
    ghost: { far: [52, 45, 36], near: [104, 90, 70], width: 2.2, labels: false, halo: 'rgb(24, 20, 16)' },
    ghostAlpha: 0.5,
    rubric: 'rgb(228, 112, 84)',
    ironGall: 'rgb(132, 170, 218)',
    glow: 1.7,
  },
}
