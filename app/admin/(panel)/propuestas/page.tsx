import type { Metadata } from 'next'
import Link from 'next/link'
import { Pesos, ProposalStatusBadge } from '@/features/acquisition/parts'
import { LoadError } from '@/features/inventory/parts'
import { listOpenProposals } from '@/server/acquisition/queries'
import { requireStaffSession } from '@/server/auth/staff'
import { EmptyState } from '@/ui/EmptyState'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Propuestas' }

export default async function ProposalsPage() {
  const session = await requireStaffSession('/admin/propuestas')
  if (!session) return null
  const rows = await listOpenProposals(session.db)
  if (!rows) return <LoadError />
  return (
    <div className="flex flex-col gap-8">
      <div className="flex max-w-text flex-col gap-2">
        <h1 className="font-poster text-3xl">Propuestas</h1>
        <p className="text-ink-muted">
          Borradores y propuestas enviadas que esperan respuesta. Se preparan desde la ficha de cada
          propietario.
        </p>
      </div>
      {rows.length ? (
        <ul className="border-ink flex flex-col border-t-2" data-testid="proposals">
          {rows.map((x) => (
            <li
              key={x.id}
              className="border-line hover:bg-paper-raised relative flex flex-col gap-1 border-b py-4 text-sm"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <Link
                  href={`/admin/propuestas/${x.id}`}
                  className="text-lg font-bold underline underline-offset-4 after:absolute after:inset-0"
                >
                  {x.prospect?.name ?? 'Propietario'}
                </Link>
                <ProposalStatusBadge status={x.status} />
              </div>
              <p className="text-ink-muted">
                <span className="font-mono">{x.reference_code}</span> · {x.machine_count}{' '}
                {x.machine_count === 1 ? 'máquina' : 'máquinas'}
                {x.final_price !== null ? (
                  <>
                    {' · '}
                    <Pesos amount={x.final_price} currency={x.currency} />
                  </>
                ) : null}
              </p>
              <p>
                {x.sent_at
                  ? `Enviada el ${x.sent_at.slice(0, 10)}`
                  : `Preparada el ${x.proposed_on}`}
                {x.valid_until ? ` · válida hasta el ${x.valid_until}` : ''}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          headingLevel={2}
          title="No hay propuestas pendientes"
          description="Se preparan desde la ficha de un propietario interesado."
          action={<TextLink href="/admin/captacion">Ir a captación</TextLink>}
        />
      )}
    </div>
  )
}
