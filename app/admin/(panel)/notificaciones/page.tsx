import type { Metadata } from 'next'
import Link from 'next/link'
import { NOTICE_LABELS, noticePath } from '@/domain/commerce/labels'
import { longDate } from '@/domain/commerce/dates'
import { CommerceForm, CommerceNotice } from '@/features/commerce/forms'
import { dateTime, LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { listNotices } from '@/server/commerce/queries'
import { cx } from '@/ui/cx'
import { EmptyState } from '@/ui/EmptyState'

export const metadata: Metadata = { title: 'Avisos' }

export default async function NoticesPage() {
  const session = await requireStaffSession('/admin/notificaciones')
  if (!session) return null
  const notices = await listNotices(session.db)
  if (!notices) return <LoadError />
  const unread = notices.filter((n) => n.unread && n.key)
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-poster text-3xl">Avisos</h1>
        <p className="text-ink-muted">
          Lo que necesita atención. Un aviso desaparece solo cuando se resuelve; marcarlo como visto
          no lo resuelve. Solo se ven acá: no se envían por correo ni por WhatsApp.
        </p>
      </div>
      <CommerceNotice>
        {unread.length ? (
          <div className="pb-6">
            <CommerceForm action="read-notices" submit="Marcar todos como vistos">
              {unread.map((n) => (
                <input key={n.key} type="hidden" name="notice" value={n.key ?? ''} />
              ))}
            </CommerceForm>
          </div>
        ) : null}
        {notices.length ? (
          <ul className="border-ink flex flex-col border-t-2" data-testid="notices">
            {notices.map((n) =>
              n.key && n.kind && n.target_id ? (
                <li
                  key={n.key}
                  className={cx(
                    'border-line hover:bg-paper-raised relative flex flex-col gap-1 border-b border-l-4 py-3 pl-4',
                    !n.unread
                      ? 'border-l-transparent'
                      : n.urgent
                        ? 'border-l-danger'
                        : 'border-l-signal',
                  )}
                >
                  <p className={cx('text-sm', n.unread && 'font-bold')}>
                    {NOTICE_LABELS[n.kind] ?? 'Aviso'}
                    {n.unread ? <span className="sr-only"> (sin ver)</span> : null}
                    {n.due_on ? (
                      <span className="text-ink-muted font-normal"> · {longDate(n.due_on)}</span>
                    ) : n.happened_at ? (
                      <span className="text-ink-muted font-normal">
                        {' '}
                        · {dateTime.format(new Date(n.happened_at))}
                      </span>
                    ) : null}
                  </p>
                  <Link
                    href={noticePath(n.kind, n.target_id)}
                    className="font-semibold break-words underline underline-offset-4 after:absolute after:inset-0"
                  >
                    {n.title || n.reference}
                  </Link>
                </li>
              ) : null,
            )}
          </ul>
        ) : (
          <EmptyState
            headingLevel={2}
            title="No hay avisos"
            description="Cuando llegue una consulta, venza un seguimiento o haya algo para revisar, aparece acá."
          />
        )}
      </CommerceNotice>
    </div>
  )
}
