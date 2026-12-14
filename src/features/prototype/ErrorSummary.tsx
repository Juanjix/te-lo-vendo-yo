'use client'

import { forwardRef } from 'react'

/** GOV.UK-style error summary: focusable, lists every error with a link to its field. */
export const ErrorSummary = forwardRef<
  HTMLDivElement,
  { errors: Array<{ fieldId: string; message: string }> }
>(function ErrorSummary({ errors }, ref) {
  if (errors.length === 0) return null
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      aria-labelledby="error-summary-title"
      className="border-danger bg-danger-bg flex flex-col gap-2 border-2 p-4"
    >
      <h2 id="error-summary-title" className="text-danger text-lg">
        Revisá {errors.length === 1 ? 'este dato' : `estos ${errors.length} datos`}
      </h2>
      <ul className="list-disc pl-5 text-sm">
        {errors.map((error) => (
          <li key={error.fieldId}>
            <a
              href={`#${error.fieldId}`}
              className="text-danger font-medium underline underline-offset-4"
            >
              {error.message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
})
