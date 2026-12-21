import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { INTEREST_LABELS, LEAD_STATUS_LABELS } from '@/domain/leads/inquiry'
import { dateTime, LoadError } from '@/features/inventory/parts'
import { LeadControls } from '@/features/leads/LeadControls'
import { requireStaffSession } from '@/server/auth/staff'
import { loadLead } from '@/server/inventory/queries'
import { listingPath } from '@/server/marketplace/listings'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Consulta' }

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const session = await requireStaffSession(`/admin/consultas/${id}`)
  if (!session) return null
  const loaded = await loadLead(session.db, id)
  if (loaded.kind === 'missing') notFound()
  if (loaded.kind === 'error') return <LoadError />
  const { lead, notes } = loaded
  const at = (value: string | null) => (value ? dateTime.format(new Date(value)) : '')
  const rows = [
    ['Quiere', lead.interest ? INTEREST_LABELS[lead.interest] : ''],
    ['Mensaje', lead.message || 'Sin mensaje'],
    ['Llegó', at(lead.created_at)],
    ['Primer contacto', at(lead.contacted_at) || 'Todavía no'],
    ['Origen', 'Formulario de la publicación'],
    ['Autorización de datos', `${at(lead.consented_at)} (${lead.consent_version})`],
  ] as const
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <Link
          href="/admin/consultas"
          className="inline-flex min-h-11 items-center self-start text-sm underline underline-offset-4"
        >
          Consultas
        </Link>
        <h1 className="text-3xl">{lead.name}</h1>
        <p className="text-ink-muted">
          <span className="font-mono">{lead.reference_code}</span> ·{' '}
          <span data-testid="lead-status">
            {lead.status ? LEAD_STATUS_LABELS[lead.status] : ''}
          </span>
        </p>
      </header>
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="flex flex-col gap-10 lg:col-span-7">
          <section aria-labelledby="contacto" className="flex flex-col items-start gap-1">
            <h2 id="contacto" className="text-xl">
              Contacto
            </h2>
            <a
              href={`tel:${lead.phone_e164}`}
              className="py-2 text-2xl font-bold underline underline-offset-4"
            >
              {lead.phone_e164}
            </a>
          </section>
          <dl className="border-ink border-t-2">
            {rows.map(([label, value]) => (
              <div
                key={label}
                className="border-line grid gap-1 border-b py-3 sm:grid-cols-3 sm:gap-4"
              >
                <dt className="text-ink-muted text-sm">{label}</dt>
                <dd className="break-words whitespace-pre-line sm:col-span-2">{value}</dd>
              </div>
            ))}
          </dl>
          <section aria-labelledby="activo-titulo" className="flex flex-col items-start gap-1">
            <h2 id="activo-titulo" className="text-xl">
              Por qué activo pregunta
            </h2>
            <p className="font-semibold">{lead.asset_title}</p>
            <p className="text-ink-muted font-mono text-sm">{lead.asset_reference}</p>
            <div className="flex flex-wrap gap-x-5">
              <TextLink href={`/admin/inventario/${lead.asset_id}`}>Gestionar el activo</TextLink>
              {lead.listing_status === 'published' && lead.kind && lead.slug ? (
                <TextLink href={listingPath(lead.kind, lead.slug)}>Ver publicación</TextLink>
              ) : null}
            </div>
          </section>
        </div>
        <aside aria-label="Seguimiento" className="flex flex-col gap-8 lg:col-span-5">
          <LeadControls id={id} status={lead.status ?? 'new'} noteCount={notes.length} />
          <section aria-labelledby="notas" className="flex flex-col gap-3">
            <h2 id="notas" className="text-xl">
              Notas internas
            </h2>
            {notes.length ? (
              <ol className="divide-line border-line divide-y border-y text-sm" data-testid="notes">
                {notes.map((note) => (
                  <li key={note.id} className="flex flex-col gap-1 py-3">
                    <p className="whitespace-pre-line">{note.note}</p>
                    <time dateTime={note.created_at} className="text-ink-muted">
                      {at(note.created_at)}
                    </time>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-ink-muted text-sm">Todavía no hay notas.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  )
}
