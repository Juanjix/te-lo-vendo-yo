import Link from 'next/link'
import type { ReactNode } from 'react'
import { cx } from './cx'

/**
 * Inline text link. External links open in the same tab by default; when `external` is set
 * they get rel="noopener noreferrer" (V5 build rule) and an accessible hint.
 */
export function TextLink({
  href,
  children,
  className,
  external = false,
  tone = 'default',
}: {
  href: string
  children: ReactNode
  className?: string
  external?: boolean
  tone?: 'default' | 'night'
}) {
  const classes = cx(
    'font-medium underline decoration-1 underline-offset-4 transition-standard hover:decoration-2',
    tone === 'night' ? 'text-on-night decoration-signal' : 'text-ink decoration-ink-subtle',
    className,
  )
  if (external) {
    return (
      <a href={href} className={classes} target="_blank" rel="noopener noreferrer">
        {children}
        <span className="sr-only"> (se abre en otra pestaña)</span>
      </a>
    )
  }
  return (
    <Link href={href} className={classes}>
      {children}
    </Link>
  )
}
