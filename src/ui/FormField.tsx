import type { ReactElement, ReactNode } from 'react'
import { cloneElement } from 'react'

/**
 * Label + control + hint + error, with ids wired for assistive technology.
 * The control receives id, aria-describedby and aria-invalid automatically.
 */
export function FormField({
  id,
  label,
  hint,
  error,
  required = false,
  optionalLabel = 'opcional',
  children,
}: {
  id: string
  label: ReactNode
  hint?: ReactNode
  error?: string | undefined
  required?: boolean
  optionalLabel?: string
  children: ReactElement<Record<string, unknown>>
}) {
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
        {required ? (
          <span aria-hidden="true" className="text-danger">
            {' '}
            *
          </span>
        ) : (
          <span className="text-ink-muted font-normal"> ({optionalLabel})</span>
        )}
      </label>
      {hint ? (
        <p id={hintId} className="text-ink-muted text-xs">
          {hint}
        </p>
      ) : null}
      {cloneElement(children, {
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : undefined,
        'aria-required': required || undefined,
      })}
      {error ? (
        <p id={errorId} className="text-danger flex gap-1.5 text-sm font-medium">
          <span aria-hidden="true">✕</span>
          {error}
        </p>
      ) : null}
    </div>
  )
}
