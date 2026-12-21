import type { Metadata } from 'next'
import Link from 'next/link'
import { STAGE_LABELS } from '@/domain/commerce/labels'
import {
  INTEREST_LABELS,
  LEAD_STATE_LABELS,
  LEAD_STATUS_PARAM,
  leadState,
  parseLeadFilters,
  type LeadState,
} from '@/domain/leads/inquiry'
import { dateTime, LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { leadInbox, LEADS_PAGE_SIZE } from '@/server/inventory/queries'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { FormField } from '@/ui/FormField'
import { Input, Select } from '@/ui/form-controls'
import { Pagination } from '@/ui/Pagination'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Consultas' }

export default async function LeadsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireStaffSession('/admin/consultas')
  if (!session) return null
  const filters = parseLeadFilters(await searchParams)
  const result = await leadInbox(session.db, filters)
  if (!result) return <LoadError />
  const filtered = Boolean(
    filters.q || filters.estado || filters.activo || filters.desde || filters.hasta,
  )
  const href = (page: number) =>
    `/admin/consultas?${new URLSearchParams({
      ...(filters.q ? { q: filters.q } : {}),
      ...(filters.orden === 'antiguas' ? { orden: 'antiguas' } : {}),
      ...(filters.estado ? { estado: LEAD_STATUS_PARAM[filters.estado] } : {}),
      ...(filters.activo ? { activo: filters.activo } : {}),
      ...(filters.desde ? { desde: filters.desde } : {}),
      ...(filters.hasta ? { hasta: filters.hasta } : {}),
      pagina: String(page),
    }).toString()}`

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-poster text-3xl">Consultas</h1>
        <p className="text-ink-muted max-w-text">
          Lo que escribieron los compradores en el formulario de cada publicación. Abrir WhatsApp no
          cuenta como consulta. Para seguir a una persona hasta la venta, abrí una oportunidad desde
          su consulta.
        </p>
        <TextLink href="/admin/asesorias">Ver los pedidos para vender</TextLink>
      </div>
      <form className="grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-4 lg:items-end" role="search">
        <FormField id="q" label="Buscar" optionalLabel="nombre, teléfono o activo">
          <Input className="h-12" name="q" type="search" defaultValue={filters.q} maxLength={80} />
        </FormField>
        <FormField id="estado" label="Estado" optionalLabel="filtro">
          <Select
            name="estado"
            defaultValue={filters.estado ? LEAD_STATUS_PARAM[filters.estado] : ''}
          >
            <option value="">Todas</option>
            {(Object.keys(LEAD_STATE_LABELS) as LeadState[]).map((status) => (
              <option key={status} value={LEAD_STATUS_PARAM[status]}>
                {LEAD_STATE_LABELS[status]}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id="activo" label="Referencia" optionalLabel="filtro">
          <Input
            className="h-12"
            name="activo"
            defaultValue={filters.activo}
            placeholder="TLV-0000"
          />
        </FormField>
        <FormField id="desde" label="Desde" optionalLabel="filtro">
          <Input className="h-12" name="desde" type="date" defaultValue={filters.desde} />
        </FormField>
        <FormField id="hasta" label="Hasta" optionalLabel="filtro">
          <Input className="h-12" name="hasta" type="date" defaultValue={filters.hasta} />
        </FormField>
        <FormField id="orden" label="Orden" optionalLabel="filtro">
          <Select name="orden" defaultValue={filters.orden}>
            <option value="recientes">Primero las recientes</option>
            <option value="antiguas">Primero las antiguas</option>
          </Select>
        </FormField>
        <Button type="submit" variant="secondary" className="col-span-2 min-h-12 lg:col-span-1">
          Filtrar
        </Button>
      </form>
      {result.total ? (
        <p className="tabular -mb-4 text-sm" role="status">
          {result.total === 1 ? '1 consulta' : `${result.total} consultas`}
        </p>
      ) : null}
      {result.rows.length ? (
        <ul className="border-ink flex flex-col border-t-2" data-testid="leads">
          {result.rows.map((lead) => (
            <li
              key={lead.id}
              className="border-line grid gap-2 border-b py-4 md:grid-cols-12 md:gap-4"
            >
              <div className="md:col-span-5">
                <p className="text-lg font-semibold">
                  <Link
                    href={`/admin/consultas/${lead.id}`}
                    className="underline underline-offset-4"
                  >
                    {lead.name}
                  </Link>
                </p>
                <p className="text-sm">{lead.interest ? INTEREST_LABELS[lead.interest] : ''}</p>
                {lead.message ? (
                  <p className="text-ink-muted line-clamp-2 text-sm">{lead.message}</p>
                ) : null}
              </div>
              <div className="text-sm md:col-span-4">
                <p className="font-semibold">{lead.asset_title}</p>
                <p className="text-ink-muted font-mono">{lead.asset_reference}</p>
              </div>
              <div className="flex flex-col items-start gap-1 text-sm md:col-span-3">
                {lead.status ? (
                  <LeadBadge state={leadState(lead.status, lead.opportunity_id)} />
                ) : null}
                {lead.opportunity_id && lead.opportunity_stage ? (
                  <Link
                    href={`/admin/oportunidades/${lead.opportunity_id}`}
                    className="inline-flex min-h-11 items-center underline underline-offset-4"
                  >
                    Oportunidad: {STAGE_LABELS[lead.opportunity_stage]}
                  </Link>
                ) : null}
                {lead.assigned_name ? <p>A cargo de {lead.assigned_name}</p> : null}
                <p className="text-ink-muted">
                  {lead.created_at ? dateTime.format(new Date(lead.created_at)) : ''}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          headingLevel={2}
          title={filtered ? 'Ninguna consulta coincide' : 'Todavía no hay consultas'}
          description={
            filtered
              ? 'Probá con otras fechas u otro estado.'
              : 'Cuando un comprador escriba desde una publicación, aparece acá.'
          }
          action={filtered ? <TextLink href="/admin/consultas">Ver todas</TextLink> : null}
        />
      )}
      <Pagination
        page={filters.pagina}
        pages={Math.ceil(result.total / LEADS_PAGE_SIZE)}
        href={href}
      />
    </div>
  )
}

function LeadBadge({ state }: { state: LeadState }) {
  return (
    <span
      className={
        state === 'new' ? 'bg-signal text-on-signal px-1.5 py-0.5 font-semibold' : 'font-semibold'
      }
    >
      {LEAD_STATE_LABELS[state]}
    </span>
  )
}
