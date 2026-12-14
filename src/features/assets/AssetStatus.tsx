import { cx } from '@/ui/cx'
import { availabilityLabel } from './format'
import type { AssetKind, Availability } from './types'

/**
 * Status chip. Meaning never relies on colour alone: every state has a text label and a distinct shape.
 * Yellow (reserved) carries ink text and an ink border because yellow on paper is only 1.4:1.
 */
const styles: Record<Availability, string> = {
  available: 'border-success bg-success-bg text-success',
  reserved: 'border-ink bg-signal text-on-signal',
  sold: 'border-ink-subtle bg-paper-sunken text-ink-muted line-through decoration-1',
}
const marks: Record<Availability, string> = { available: '●', reserved: '◐', sold: '○' }

export function AssetStatus({
  availability,
  kind,
}: {
  availability: Availability
  kind: AssetKind
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-sm border-2 px-2 py-0.5 font-mono text-xs tracking-label uppercase',
        styles[availability],
      )}
    >
      <span aria-hidden="true">{marks[availability]}</span>
      {availabilityLabel(availability, kind)}
    </span>
  )
}
