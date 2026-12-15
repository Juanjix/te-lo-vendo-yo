import Link from 'next/link'
import { cx } from '@/ui/cx'

/**
 * Wordmark (RFC-002.1, provisional — D-DIS-02). The brand's memorable device is the yellow plate:
 * "VENDO" set like a machine decal or licence plate. Variants:
 *  - horizontal: header and footer
 *  - stacked: square-ish spaces (social avatar, app tile)
 *  - badge: minimum size (favicon, tight mobile UI)
 *  - mono: single-ink printing (plate rendered as outline)
 */
export type WordmarkVariant = 'horizontal' | 'stacked' | 'badge' | 'mono'

export function Wordmark({
  variant = 'horizontal',
  tone = 'paper',
  className,
}: {
  variant?: WordmarkVariant
  tone?: 'paper' | 'night'
  className?: string
}) {
  const ink = tone === 'night' ? 'text-on-night' : 'text-ink'
  const plate =
    variant === 'mono'
      ? cx('border-[0.12em] px-[0.18em]', tone === 'night' ? 'border-on-night' : 'border-ink')
      : 'bg-signal text-on-signal px-[0.22em]'
  if (variant === 'badge') {
    return (
      <span className="bg-signal text-on-signal font-poster inline-grid size-[2.2em] place-items-center leading-none">
        TLV
      </span>
    )
  }
  if (variant === 'stacked') {
    return (
      <span
        className={cx('font-poster inline-flex flex-col items-start leading-[0.9]', ink, className)}
      >
        <span>TE LO</span>
        <span className={plate}>VENDO</span>
        <span>YO</span>
      </span>
    )
  }
  return (
    <span
      data-wordmark
      className={cx(
        'font-poster inline-flex items-center gap-[0.18em] whitespace-nowrap leading-none',
        ink,
        className,
      )}
    >
      <span>TE LO</span> <span className={cx(plate, 'py-[0.08em]')}>VENDO</span> <span>YO</span>
    </span>
  )
}

/** Header/footer link to home. Visible text = "TE LO VENDO YO" (WCAG 2.5.3 label-in-name). */
export function Logo({ tone = 'paper' }: { tone?: 'paper' | 'night' }) {
  return (
    <Link
      href="/"
      className="inline-flex min-h-11 items-center text-[1.6rem] max-[359px]:text-[1.3rem]"
    >
      <Wordmark tone={tone} />
      <span className="sr-only">, ir al inicio</span>
    </Link>
  )
}
