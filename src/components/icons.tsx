import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>

const base = (p: P): P => ({
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.3,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  ...p,
})

/** Logo: a stroke that opens into curved paths. */
export const LogoMark = (p: P) => (
  <svg {...base(p)}>
    <path d="M2 12h5" />
    <path d="M7 12c3 0 3-7 7-7h8" />
    <path d="M7 12c3 0 3-3.5 7-3.5h8" />
    <path d="M7 12h15" />
    <path d="M7 12c3 0 3 3.5 7 3.5h8" />
    <path d="M7 12c3 0 3 7 7 7h8" />
  </svg>
)

export const IdeaIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 12c-2-2.6-3.6-4-5.6-4a4 4 0 0 0 0 8c2 0 3.6-1.4 5.6-4Zm0 0c2 2.6 3.6 4 5.6 4a4 4 0 0 0 0-8c-2 0-3.6 1.4-5.6 4Z" />
  </svg>
)

export const BookIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 6.5C10 5 7 4.6 3.5 5v13c3.5-.4 6.5 0 8.5 1.5 2-1.5 5-1.9 8.5-1.5V5C17 4.6 14 5 12 6.5Z" />
    <path d="M12 6.5v13" />
  </svg>
)

export const FractalIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3.5 21 19H3Z" />
    <path d="M7.5 11.25h9L12 19Z" />
    <path d="M9.75 7.4h4.5L12 11.25Z" opacity="0.7" />
  </svg>
)

export const LabyrinthIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5" />
    <path d="M12 7a5 5 0 1 0 5 5h-3" />
    <path d="M12 10.5a1.5 1.5 0 1 0 1.5 1.5" />
  </svg>
)

export const PauseIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M9 6v12M15 6v12" />
  </svg>
)

export const PlayIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 5.5v13l10.5-6.5Z" />
  </svg>
)

/** Back to the present: a dot inside a circle. */
export const PresentIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="7.5" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
  </svg>
)

export const CloseIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
  </svg>
)

export const BackIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M14.5 6.5 9 12l5.5 5.5" />
  </svg>
)

export const SoundOnIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4Z" />
    <path d="M15.5 9a4 4 0 0 1 0 6" />
    <path d="M18 6.5a7.5 7.5 0 0 1 0 11" />
  </svg>
)

export const SoundOffIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4Z" />
    <path d="M16 10l4 4M20 10l-4 4" />
  </svg>
)

/** Theory: a stroke that branches twice. */
export const TheoryIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M3 12h4" />
    <path d="M7 12c2.5 0 2.5-5 5-5h2M7 12c2.5 0 2.5 5 5 5h2" />
    <path d="M14 7c1.5 0 1.5-2.5 3-2.5h3.5M14 7c1.5 0 1.5 2.5 3 2.5h3.5" />
    <path d="M14 17c1.5 0 1.5-2.5 3-2.5h3.5M14 17c1.5 0 1.5 2.5 3 2.5h3.5" />
  </svg>
)

/** Random path: a die. */
export const DiceIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="4.5" y="4.5" width="15" height="15" rx="3.5" />
    <circle cx="9" cy="9" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="15" cy="15" r="1.1" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
  </svg>
)

export const SearchIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="M15 15l5 5" />
  </svg>
)

/** Logic: the universal quantifier. */
export const LogicIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5 4.5l7 15 7-15" />
    <path d="M7.6 10h8.8" />
  </svg>
)

/** Night: a crescent moon. */
export const MoonIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1Z" />
  </svg>
)

/** Day: a small sun, drawn with the same thin stroke. */
export const SunIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="3.8" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" />
  </svg>
)

/** Keyboard: a small board with its keys. */
export const KeyboardIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
    <path d="M6 9.8h.01M9 9.8h.01M12 9.8h.01M15 9.8h.01M18 9.8h.01M8.5 14.3h7" />
  </svg>
)
