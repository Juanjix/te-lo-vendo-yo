import Link from 'next/link'
import { cx } from '@/ui/cx'

/** Provisional typographic logotype (D-DIS-02: definitive logo pending). */
export function Logo({ tone = 'paper' }: { tone?: 'paper' | 'night' }) {
  return (
    <Link
      href="/"
      className="font-condensed inline-flex min-h-11 items-center gap-1 whitespace-nowrap text-xl leading-none font-black tracking-tight"
    >
      <span>TE LO</span>{' '}
      <span
        className={cx(
          'px-1.5 py-0.5',
          tone === 'night' ? 'bg-signal text-on-signal' : 'bg-ink text-signal',
        )}
      >
        VENDO
      </span>{' '}
      <span>YO</span>
      <span className="sr-only">, ir al inicio</span>
    </Link>
  )
}
