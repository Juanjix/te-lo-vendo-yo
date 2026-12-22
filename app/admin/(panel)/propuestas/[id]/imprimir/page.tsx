import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { longDate } from '@/domain/commerce/dates'
import { Pesos } from '@/features/acquisition/parts'
import { PrintButton } from '@/features/acquisition/PrintButton'
import { BackLink } from '@/features/commerce/parts'
import { LoadError } from '@/features/inventory/parts'
import { loadProposal } from '@/server/acquisition/queries'
import { requireStaffSession } from '@/server/auth/staff'

export const metadata: Metadata = { title: 'Propuesta comercial' }

/**
 * What can be shared with the client: no internal notes, reasons, history, responsible or phone. It is
 * a commercial proposal, not an invoice or a contract, and it says so.
 */
export default async function PrintableProposalPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const session = await requireStaffSession(`/admin/propuestas/${id}/imprimir`)
  if (!session) return null
  const loaded = await loadProposal(session.db, id)
  if (loaded.kind === 'missing') notFound()
  if (loaded.kind === 'error') return <LoadError />
  const { proposal: x, machines, prospect } = loaded
  const final = x.final_price ?? x.base_price + x.adjustment + x.extra_costs
  const draft = x.status === 'draft'

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <BackLink href={`/admin/propuestas/${id}`}>Volver a la propuesta</BackLink>
        <PrintButton />
      </div>
      <article
        className="border-ink flex max-w-3xl flex-col gap-6 border-t-4 pt-6"
        data-testid="printable-proposal"
      >
        <header className="flex flex-col gap-1">
          <p className="text-ink-muted text-sm font-semibold uppercase">Propuesta comercial</p>
          <h1 className="font-poster text-3xl">Servicio profesional de venta</h1>
          <p className="text-sm">
            <span className="font-mono">{x.reference_code}</span> · {longDate(x.proposed_on)}
          </p>
          {draft ? (
            <p className="border-signal border-l-4 pl-3 text-sm font-semibold">
              Borrador: puede cambiar antes de enviarse.
            </p>
          ) : null}
        </header>
        <section className="flex flex-col gap-1">
          <h2 className="text-base">Para</h2>
          <p>
            {prospect.name}
            {prospect.contact_name ? `, atención ${prospect.contact_name}` : ''}
          </p>
          {prospect.location ? <p className="text-ink-muted text-sm">{prospect.location}</p> : null}
        </section>
        <section className="flex flex-col gap-2">
          <h2 className="text-base">Máquinas incluidas</h2>
          <ol className="list-decimal pl-6">
            {machines.map((m) => (
              <li key={m.id}>{m.description}</li>
            ))}
          </ol>
        </section>
        <section className="flex flex-col gap-2">
          <h2 className="text-base">Valor</h2>
          <table className="w-full max-w-md text-sm">
            <tbody>
              <tr className="border-line border-b">
                <th scope="row" className="py-2 text-left font-normal">
                  {x.package_id
                    ? `Paquete de ${x.machine_count} ${x.machine_count === 1 ? 'máquina' : 'máquinas'}`
                    : 'Servicio cotizado'}
                </th>
                <td className="py-2 text-right">
                  <Pesos amount={x.base_price} currency={x.currency} />
                </td>
              </tr>
              {x.adjustment ? (
                <tr className="border-line border-b">
                  <th scope="row" className="py-2 text-left font-normal">
                    Ajuste acordado
                  </th>
                  <td className="py-2 text-right">
                    <Pesos amount={x.adjustment} currency={x.currency} />
                  </td>
                </tr>
              ) : null}
              {x.extra_costs ? (
                <tr className="border-line border-b">
                  <th scope="row" className="py-2 text-left font-normal">
                    {x.extra_costs_detail || 'Costos adicionales acordados'}
                  </th>
                  <td className="py-2 text-right">
                    <Pesos amount={x.extra_costs} currency={x.currency} />
                  </td>
                </tr>
              ) : null}
              <tr>
                <th scope="row" className="py-2 text-left">
                  Total
                </th>
                <td className="py-2 text-right font-bold">
                  <Pesos amount={final} currency={x.currency} />
                </td>
              </tr>
            </tbody>
          </table>
          <p className="text-sm">
            Duración: {x.duration_days} días por máquina, contados desde la fecha de inicio que se
            acuerde.
          </p>
          {x.valid_until ? (
            <p className="text-sm">Propuesta válida hasta el {longDate(x.valid_until)}.</p>
          ) : null}
        </section>
        <section className="flex flex-col gap-2">
          <h2 className="text-base">Qué incluye</h2>
          <p className="break-words whitespace-pre-line">{x.scope}</p>
        </section>
        <footer className="border-line text-ink-muted border-t pt-4 text-sm">
          Este documento es una propuesta comercial. No es una factura ni un contrato.
        </footer>
      </article>
    </div>
  )
}
