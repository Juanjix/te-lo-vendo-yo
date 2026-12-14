import type { ReactNode } from 'react'
import { cx } from './cx'

/**
 * Section heading with an optional technical label ("kicker") in monospace, the editorial
 * device of Dirección A. The heading level is explicit to keep a correct document outline.
 */
export function SectionHeading({
  id,
  kicker,
  title,
  lead,
  level = 2,
  tone = 'paper',
  size = 'lg',
  className,
}: {
  id?: string
  kicker?: string
  title: ReactNode
  lead?: ReactNode
  level?: 1 | 2 | 3
  tone?: 'paper' | 'night'
  size?: 'display' | 'lg' | 'md'
  className?: string
}) {
  const Heading = `h${level}` as 'h1' | 'h2' | 'h3'
  const sizeClass = size === 'display' ? 'text-display' : size === 'lg' ? 'text-3xl' : 'text-2xl'
  return (
    <header className={cx('flex flex-col gap-4', className)}>
      {kicker ? (
        <p
          className={cx(
            'font-mono text-xs tracking-label uppercase',
            tone === 'night' ? 'text-signal' : 'text-ink-muted',
          )}
        >
          {kicker}
        </p>
      ) : null}
      <Heading id={id} className={cx(sizeClass, 'measure-heading')}>
        {title}
      </Heading>
      {lead ? (
        <p
          className={cx(
            'max-w-text text-lg',
            tone === 'night' ? 'text-on-night-muted' : 'text-ink-muted',
          )}
        >
          {lead}
        </p>
      ) : null}
    </header>
  )
}
