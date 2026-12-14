import { cx } from '@/ui/cx'
import type { AssetSpec } from './types'

/** Technical specification sheet: the core editorial device of Dirección A. */
export function SpecList({
  specs,
  className,
}: {
  specs: readonly AssetSpec[]
  className?: string
}) {
  return (
    <dl className={cx('border-ink grid border-t-2', className)}>
      {specs.map((spec) => (
        <div
          key={spec.label}
          className="border-line grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-4 border-b py-3"
        >
          <dt className="text-ink-muted text-sm">{spec.label}</dt>
          <dd className="tabular text-sm font-semibold">
            {spec.value}
            {spec.pendingVerification ? (
              <span className="bg-paper-sunken text-signal-ink ml-2 inline-block px-1.5 text-xs font-semibold">
                Por verificar
              </span>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  )
}
