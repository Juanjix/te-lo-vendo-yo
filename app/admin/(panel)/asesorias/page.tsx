import type { Metadata } from 'next'
import { CommerceForm, Field, Panel } from '@/features/commerce/forms'
import { dateTime, LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { listSellerRequests } from '@/server/commerce/queries'
import { teamFeatures } from '@/server/features'
import { EmptyState } from '@/ui/EmptyState'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Pedidos de asesoría' }

export default async function SellerRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireStaffSession('/admin/asesorias')
  if (!session) return null
  const archived = (await searchParams).estado === 'archivadas'
  const [rows, features] = await Promise.all([
    listSellerRequests(session.db, archived),
    teamFeatures(session.db),
  ])
  if (!rows) return <LoadError />
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col items-start gap-2">
        <h1 className="font-poster text-3xl">Pedidos de asesoría</h1>
        <p className="text-ink-muted">
          Personas que quieren vender con ayuda del equipo. Un pedido no es una publicación: el
          activo se carga después, cuando acuerdan trabajar juntos.
        </p>
        <TextLink href={archived ? '/admin/asesorias' : '/admin/asesorias?estado=archivadas'}>
          {archived ? 'Ver los pedidos activos' : 'Ver los archivados'}
        </TextLink>
      </div>
      <>
        {rows.length ? (
          <ul className="border-ink flex flex-col border-t-2" data-testid="seller-requests">
            {rows.map((row) => (
              <li key={row.id} className="border-line flex flex-col gap-2 border-b py-5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <h2 className="text-xl">{row.name}</h2>
                  <span
                    className={
                      row.status === 'new'
                        ? 'bg-signal text-on-signal px-1.5 py-0.5 text-sm font-semibold'
                        : 'text-sm font-semibold'
                    }
                  >
                    {row.status === 'new'
                      ? 'Nuevo'
                      : row.status === 'archived'
                        ? 'Archivado'
                        : 'Contactado'}
                  </span>
                </div>
                <p className="break-words">
                  {row.kind === 'machinery' ? 'Maquinaria' : 'Carro o camioneta'}: {row.description}
                </p>
                <p className="text-ink-muted text-sm">
                  <span className="font-mono">{row.reference_code}</span> ·{' '}
                  {dateTime.format(new Date(row.created_at))}
                  {row.city ? ` · ${row.city}` : ''}
                </p>
                <a
                  href={`tel:${row.phone_e164}`}
                  className="self-start py-2 text-lg font-bold underline underline-offset-4"
                >
                  {row.phone_e164}
                </a>
                {row.prospect_id ? (
                  <TextLink href={`/admin/captacion/${row.prospect_id}`}>
                    Se sigue en Captación
                  </TextLink>
                ) : features.acquisition && row.phone_e164 !== '+10000000000' ? (
                  <CommerceForm
                    action="acq-convert"
                    id={row.id}
                    submit="Pasar a captación"
                    variant="primary"
                    className="flex"
                  />
                ) : null}
                {row.team_note ? (
                  <p className="border-line border-l-4 pl-3 text-sm whitespace-pre-line">
                    {row.team_note}
                  </p>
                ) : null}
                <Panel title="Actualizar">
                  <CommerceForm action="seller-request" id={row.id} submit="Guardar">
                    <Field
                      name="status"
                      label="Estado"
                      required
                      defaultValue={row.status}
                      options={[
                        ['new', 'Nuevo'],
                        ['contacted', 'Contactado: ya hablamos'],
                        ['archived', 'Archivado'],
                      ]}
                    />
                    <Field
                      name="note"
                      label="Nota del equipo"
                      rows
                      maxLength={500}
                      defaultValue={row.team_note ?? ''}
                    />
                  </CommerceForm>
                </Panel>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            headingLevel={2}
            title={archived ? 'No hay pedidos archivados' : 'No hay pedidos de asesoría'}
            description="Cuando alguien pida ayuda para vender desde el sitio, aparece acá."
          />
        )}
      </>
    </div>
  )
}
