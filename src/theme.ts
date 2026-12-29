import type { Theme } from './engine/palette'

export type { Theme }

/**
 * Day or night. The first visit follows the system's dark mode; after the
 * visitor picks one (button or the N key), that choice is remembered.
 */
const THEME_KEY = 'jardin.theme'

export function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === 'day' || saved === 'night') return saved
  } catch {
    /* storage unavailable */
  }
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day'
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme)
  } catch {
    /* storage unavailable */
  }
}

/** Applies the theme to the page: CSS variables and the browser's own colours. */
export function applyThemeToDocument(theme: Theme) {
  const root = document.documentElement
  root.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'night' ? '#15120e' : '#f2ece0')
}
