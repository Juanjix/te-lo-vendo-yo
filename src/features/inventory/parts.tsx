import { RefreshButton } from './RefreshButton'
import {
  AVAILABILITY_LABELS,
  LISTING_STATUS_LABELS,
  REVISION_STATUS_LABELS,
  auditLabel,
  type AvailabilityCode,
  type ListingStatusCode,
  type RevisionStatusCode,
} from '@/domain/inventory/labels'

export const dateTime = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
})
export const dateOnly = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'UTC' })

/** Three separate states, never merged into one generic status. Text first; shape and colour help. */
export function VersionStatus({ status }: { status: RevisionStatusCode }) {
  const attention = status === 'submitted' || status === 'changes_requested'
  return (
    <span
      className={
        attention ? 'bg-signal text-on-signal px-1.5 py-0.5 font-semibold' : 'font-semibold'
      }
    >
      {REVISION_STATUS_LABELS[status]}
    </span>
  )
}
export function ListingStatus({ status }: { status: ListingStatusCode | null }) {
  return status === 'published' ? (
    <span className="text-success font-semibold">● {LISTING_STATUS_LABELS.published}</span>
  ) : (
    <span className="text-ink-muted">
      {status ? LISTING_STATUS_LABELS[status] : 'Sin publicar'}
    </span>
  )
}
export function AvailabilityText({ value }: { value: AvailabilityCode }) {
  return (
    <span className={value === 'available' ? undefined : 'font-semibold'}>
      {AVAILABILITY_LABELS[value]}
    </span>
  )
}

export function LoadError() {
  return (
    <div className="border-danger bg-danger-bg flex flex-col items-start gap-3 border-l-4 px-4 py-3">
      <p role="alert" className="font-semibold">
        No pudimos leer los datos. Lo que ya estaba guardado no cambia.
      </p>
      <RefreshButton />
    </div>
  )
}

export function ActivityList({
  events,
}: {
  events: readonly {
    id: number
    occurred_at: string
    action: string
    asset: { asset_id: string | null; reference_code: string | null; title: string | null } | null
  }[]
}) {
  if (events.length === 0) return <p className="text-ink-muted">Todavía no hay actividad.</p>
  return (
    <ol className="flex flex-col text-sm">
      {events.map((event) => (
        <li key={event.id} className="border-line flex flex-col gap-0.5 border-b py-2.5">
          <span className="font-semibold">
            {auditLabel(event.action)}
            {event.asset?.asset_id ? (
              <>
                {': '}
                <a
                  href={`/admin/inventario/${event.asset.asset_id}`}
                  className="underline underline-offset-4"
                >
                  {event.asset.title || event.asset.reference_code}
                </a>
              </>
            ) : null}
          </span>
          <time dateTime={event.occurred_at} className="text-ink-muted">
            {dateTime.format(new Date(event.occurred_at))}
          </time>
        </li>
      ))}
    </ol>
  )
}
