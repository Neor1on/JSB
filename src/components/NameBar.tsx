import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { MAX_NAME_LEN } from '../lifeDecisions'

/** Whether the main pointer is a finger: writing brings up an on-screen keyboard. */
export const typesOnScreen = () => window.matchMedia('(pointer: coarse)').matches

interface Props {
  /** What the name is for (read by screen readers). */
  label: string
  placeholder: string
  /** Text of the button that accepts the name. */
  action: string
  cancel: string
  initial?: string
  /** Returns the message to show if the name is not valid. */
  onSubmit: (name: string) => Promise<string | null> | string | null
  onClose: () => void
}

/**
 * The field for a name on touch screens: a bar resting on the keyboard. The
 * keyboard does not change the page's size, only the part of it that is seen
 * (`visualViewport`), so the bar follows the bottom of that part.
 *
 * Open it with `flushSync` inside the tap: iOS only brings up the keyboard if
 * the field gets the focus during the gesture.
 */
export function NameBar({ label, placeholder, action, cancel, initial = '', onSubmit, onClose }: Props) {
  const [name, setName] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const bar = useRef<HTMLFormElement>(null)
  const input = useRef<HTMLInputElement>(null)

  useLayoutEffect(() => {
    const vv = window.visualViewport
    const place = () => {
      if (bar.current && vv) bar.current.style.top = `${vv.offsetTop + vv.height}px`
    }
    place()
    input.current?.focus({ preventScroll: true })
    vv?.addEventListener('resize', place)
    vv?.addEventListener('scroll', place)
    return () => {
      vv?.removeEventListener('resize', place)
      vv?.removeEventListener('scroll', place)
    }
  }, [])

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const message = await onSubmit(name)
    if (message) setError(message)
    else onClose()
  }

  return createPortal(
    <div className="name-layer" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="name-scrim" onClick={onClose} />
      <form ref={bar} className="name-bar" onSubmit={submit} aria-label={label}>
        {error && (
          <p id="name-error" className="name-error" role="alert">
            {error}
          </p>
        )}
        <div className="name-row">
          <button type="button" className="name-cancel" onClick={onClose} aria-label={cancel}>
            ×
          </button>
          <input
            ref={input}
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value)
              setError(null)
            }}
            placeholder={placeholder}
            aria-label={label}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'name-error' : undefined}
            maxLength={MAX_NAME_LEN}
            autoComplete="off"
            autoCapitalize="words"
            enterKeyHint="go"
            spellCheck={false}
          />
          <button type="submit" className="name-go" disabled={!name.trim()}>
            {action}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  )
}
