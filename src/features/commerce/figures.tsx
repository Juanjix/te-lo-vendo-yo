import Link from 'next/link'
import type { ReactNode } from 'react'
import { cx } from '@/ui/cx'

/** One indicator: what it counts, the figure and, under it, how to read it. */
export function Figure({
  label,
  value,
  note,
  href,
}: {
  label: string
  value: ReactNode
  note?: ReactNode
  href?: string
}) {
  return (
    <div className="border-line relative flex flex-col gap-1 border-b py-4 pr-3">
      <dt className="text-sm font-semibold">
        {href ? (
          <Link href={href} className="underline underline-offset-4 after:absolute after:inset-0">
            {label}
          </Link>
        ) : (
          label
        )}
      </dt>
      <dd
        className={cx(
          'tabular font-black',
          typeof value === 'number' ? 'text-2xl' : 'text-base sm:text-xl',
        )}
      >
        {value}
      </dd>
      {note ? <dd className="text-ink-muted text-sm">{note}</dd> : null}
    </div>
  )
}
