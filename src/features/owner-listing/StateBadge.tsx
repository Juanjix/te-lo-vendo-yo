import type { OwnerState } from '@/domain/listing/owner-state'
import { cx } from '@/ui/cx'

const TONES: Record<OwnerState['tone'], string> = {
  action: 'bg-signal text-on-signal',
  waiting: 'bg-paper-sunken text-ink',
  live: 'bg-ink text-paper',
  closed: 'border-line-strong border',
}
export function StateBadge({ state }: { state: OwnerState }) {
  return (
    <span
      data-testid="listing-state"
      className={cx('px-2.5 py-1 text-xs font-semibold', TONES[state.tone])}
    >
      {state.label}
    </span>
  )
}
