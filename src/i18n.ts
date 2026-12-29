import { createContext, useContext } from 'react'

/**
 * Site language. The interface, the sections, the decision texts drawn in the
 * garden and the dilemmas of a name's journey exist in Spanish and English.
 * The language never changes a life: answers are hashed on the Spanish text.
 */
export type Lang = 'es' | 'en'

export const LANGS: readonly Lang[] = ['es', 'en']
export const LANG_NAME: Record<Lang, string> = { es: 'Español', en: 'English' }

const LANG_KEY = 'jardin.lang'

/** Saved choice, else the browser language (Spanish only if the browser asks for it). */
export function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY)
    if (saved === 'es' || saved === 'en') return saved
  } catch {
    /* storage unavailable */
  }
  const nav = typeof navigator !== 'undefined' ? navigator.language : 'es'
  return nav.toLowerCase().startsWith('es') ? 'es' : 'en'
}

export function saveLang(lang: Lang) {
  try {
    localStorage.setItem(LANG_KEY, lang)
  } catch {
    /* storage unavailable */
  }
}

export const LangContext = createContext<Lang>('es')
export const useLang = () => useContext(LangContext)
