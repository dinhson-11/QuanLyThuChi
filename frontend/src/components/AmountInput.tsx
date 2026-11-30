import { useId } from 'react'
import type { Ref } from 'react'
import { formatVnd } from '../lib/format'
import { parseAmount } from '../lib/parseAmount'

interface AmountInputProps {
  value: string
  onChange: (value: string) => void
  /** Called when Enter is pressed in the field; the browser's own form submit is suppressed. */
  onEnter?: () => void
  /** A message that takes the place of the live preview, e.g. a validation error from the server. */
  error?: string
  label: string
  ref?: Ref<HTMLInputElement>
}

/**
 * Text field for money typed in shorthand (`45k`, `1tr2`). Below it shows what the text means, `= 45.000đ`,
 * or why it is not understood. The input mode is `text` so a phone keyboard can type the letters `k` and `tr`.
 */
export default function AmountInput({ value, onChange, onEnter, error, label, ref }: AmountInputProps) {
  const id = useId()
  const hintId = `${id}-hint`

  const parsed = value.trim() === '' ? null : parseAmount(value)
  const message = error ?? (parsed && !parsed.ok ? parsed.error : undefined)
  const preview = parsed?.ok ? `= ${formatVnd(parsed.value)}` : undefined

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="text"
        enterKeyHint="done"
        autoComplete="off"
        placeholder="45k, 1tr2…"
        value={value}
        aria-invalid={message !== undefined}
        aria-describedby={message || preview ? hintId : undefined}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && onEnter) {
            event.preventDefault()
            onEnter()
          }
        }}
      />
      <div id={hintId} className={message ? 'field__error' : 'field__hint'} aria-live="polite">
        {message ?? preview}
      </div>
    </div>
  )
}
