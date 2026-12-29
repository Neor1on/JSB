import { useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { STRINGS, type ShortcutId } from '../strings'

/** One key: what its cap shows (or a translated name) and the `KeyboardEvent.key` values it answers to. */
interface Key {
  cap: string
  match: readonly string[]
}

const LEFT: Key = { cap: '←', match: ['ArrowLeft'] }
const RIGHT: Key = { cap: '→', match: ['ArrowRight'] }
const ESC: Key = { cap: 'Esc', match: ['Escape'] }

/** Every shortcut, by where it applies. They are handled in App.tsx and Island.tsx. */
const GROUPS: { id: 'garden' | 'page' | 'journey' | 'menu'; rows: { id: ShortcutId; keys: Key[] }[] }[] = [
  {
    id: 'garden',
    rows: [
      { id: 'pan', keys: [LEFT, { cap: '↑', match: ['ArrowUp'] }, { cap: '↓', match: ['ArrowDown'] }, RIGHT] },
      { id: 'zoomIn', keys: [{ cap: '+', match: ['+', '='] }] },
      { id: 'zoomOut', keys: [{ cap: '−', match: ['-', '_'] }] },
      { id: 'pause', keys: [{ cap: 'space', match: [' '] }] },
      { id: 'speed', keys: [{ cap: '[', match: ['['] }, { cap: ']', match: [']'] }] },
      { id: 'present', keys: [{ cap: '0', match: ['0'] }, { cap: 'home', match: ['Home'] }] },
    ],
  },
  { id: 'page', rows: [{ id: 'night', keys: [{ cap: 'N', match: ['n', 'N'] }] }] },
  {
    id: 'journey',
    rows: [
      { id: 'steps', keys: [LEFT, RIGHT] },
      { id: 'endJourney', keys: [ESC] },
    ],
  },
  {
    id: 'menu',
    rows: [
      { id: 'focus', keys: [{ cap: 'Tab', match: ['Tab'] }] },
      { id: 'activate', keys: [{ cap: 'enter', match: ['Enter'] }] },
      { id: 'closeMenu', keys: [ESC] },
    ],
  },
]

/** The keyboard section: every shortcut, with keys that light up when pressed. */
export function KeyboardPanel() {
  const t = STRINGS[useLang()].keyboard
  const [pressed, setPressed] = useState<string | null>(null)
  useEffect(() => {
    const down = (e: KeyboardEvent) => setPressed(e.key)
    const up = () => setPressed(null)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', up)
    }
  }, [])

  return (
    <>
      {GROUPS.map((g) => (
        <section key={g.id}>
          <h3>{t.groups[g.id]}</h3>
          <dl className="shortcuts">
            {g.rows.map((r) => (
              <div key={r.id}>
                <dt>
                  {r.keys.map((k) => (
                    <kbd key={k.cap} className={pressed !== null && k.match.includes(pressed) ? 'is-pressed' : undefined}>
                      {t.caps[k.cap] ?? k.cap}
                    </kbd>
                  ))}
                </dt>
                <dd>{t.actions[r.id]}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </>
  )
}
