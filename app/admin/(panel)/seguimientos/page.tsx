import type { Metadata } from 'next'
import { today } from '@/domain/commerce/dates'
import { splitAgenda, UUID } from '@/domain/commerce/queries'
import { CommerceNotice } from '@/features/commerce/forms'
import { AgendaList } from '@/features/commerce/parts'
import { LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { listAgenda, listTeam } from '@/server/commerce/queries'
import { Button, ButtonLink } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { FormField } from '@/ui/FormField'
import { Select } from '@/ui/form-controls'

export const metadata: Metadata = { title: 'Agenda de seguimientos' }

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireStaffSession('/admin/seguimientos')
  if (!session) return null
  const { responsable } = await searchParams
  const assigned = typeof responsable === 'string' && UUID.test(responsable) ? responsable : ''
  const [rows, team] = await Promise.all([listAgenda(session.db, assigned), listTeam(session.db)])
  if (!rows) return <LoadError />
  const now = today()
  const agenda = splitAgenda(rows, now)
  const groups = [
    ['vencidos', 'Vencidos', agenda.overdue],
    ['hoy', 'Para hoy', agenda.today],
    ['proximos', 'Próximos', agenda.upcoming],
  ] as const
  return (
    <div className="flex flex-col gap-8">
      <div className="flex max-w-text flex-col gap-2">
        <h1 className="font-poster text-3xl">Agenda</h1>
        <p className="text-ink-muted">
          Lo que quedaste en hacer con cada interesado. Se programa desde su oportunidad.
        </p>
      </div>
      {team.length > 1 ? (
        <form className="flex max-w-md items-end gap-3" role="search">
          <div className="flex-1">
            <FormField id="responsable" label="Responsable" optionalLabel="filtro">
              <Select name="responsable" defaultValue={assigned}>
                <option value="">Todo el equipo</option>
                {team.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.id === session.userId ? 'A mi cargo' : member.name}
                  </option>
                ))}
              </Select>
            </FormField>
          </div>
          <Button type="submit" variant="secondary" className="min-h-12">
            Filtrar
          </Button>
        </form>
      ) : null}
      <CommerceNotice>
        {rows.length ? (
          <div className="flex max-w-3xl flex-col gap-10">
            {groups.map(([id, title, items]) => (
              <section key={id} aria-labelledby={id} className="flex flex-col gap-3">
                <h2 id={id} className="text-2xl">
                  {title} <span className="tabular text-ink-muted">{items.length}</span>
                </h2>
                {items.length ? (
                  <AgendaList rows={items} now={now} label={title} />
                ) : (
                  <p className="text-ink-muted">Nada acá.</p>
                )}
              </section>
            ))}
          </div>
        ) : (
          <EmptyState
            headingLevel={2}
            title="No hay seguimientos pendientes"
            description="Entrá a una oportunidad y programá el próximo paso: aparece acá el día que toca."
            action={
              <ButtonLink href="/admin/oportunidades" variant="secondary">
                Ver las oportunidades
              </ButtonLink>
            }
          />
        )}
      </CommerceNotice>
    </div>
  )
}
