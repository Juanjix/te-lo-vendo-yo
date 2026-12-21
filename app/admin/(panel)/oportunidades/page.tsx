import type { Metadata } from 'next'
import Link from 'next/link'
import { today } from '@/domain/commerce/dates'
import { OPEN_STAGES, STAGE_LABELS, type Stage } from '@/domain/commerce/labels'
import { parsePipelineFilters, STAGE_PARAM } from '@/domain/commerce/queries'
import { PipelineBoard, PipelineList } from '@/features/commerce/parts'
import { LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import {
  BOARD_LIMIT,
  listOpportunities,
  listTeam,
  PIPELINE_PAGE_SIZE,
} from '@/server/commerce/queries'
import { teamFeatures } from '@/server/features'
import { Button, ButtonLink } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { EmptyState } from '@/ui/EmptyState'
import { FormField } from '@/ui/FormField'
import { Input, Select } from '@/ui/form-controls'
import { Pagination } from '@/ui/Pagination'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Oportunidades' }

export default async function PipelinePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireStaffSession('/admin/oportunidades')
  if (!session) return null
  const filters = parsePipelineFilters(await searchParams)
  const [result, team, features] = await Promise.all([
    listOpportunities(session.db, filters),
    listTeam(session.db),
    teamFeatures(session.db),
  ])
  if (!result) return <LoadError />
  const now = today()
  const board = filters.vista === 'tablero'
  const filtered = Boolean(filters.q || filters.responsable || filters.etapa || filters.sinPaso)
  const params = (extra: Record<string, string>) =>
    `/admin/oportunidades?${new URLSearchParams({
      ...(filters.etapa ? { etapa: STAGE_PARAM[filters.etapa] } : {}),
      ...(filters.q ? { q: filters.q } : {}),
      ...(filters.responsable ? { responsable: filters.responsable } : {}),
      ...(filters.sinPaso ? { paso: 'sin' } : {}),
      ...(filters.vista === 'lista' && !filters.etapa && !filters.sinPaso
        ? { vista: 'lista' }
        : {}),
      ...extra,
    })}`

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex max-w-text flex-col gap-2">
          <h1 className="font-poster text-3xl">Oportunidades</h1>
          <p className="text-ink-muted">
            Cada persona con interés real en un activo, desde el primer contacto hasta la venta.
          </p>
        </div>
        {features.manualContacts ? (
          <ButtonLink href="/admin/oportunidades/nueva" variant="secondary">
            Anotar un interesado
          </ButtonLink>
        ) : null}
      </div>
      <form className="grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-4 lg:items-end" role="search">
        <div className="col-span-2 lg:col-span-1">
          <FormField id="q" label="Buscar" optionalLabel="nombre, teléfono o activo">
            <Input
              className="h-12"
              name="q"
              type="search"
              defaultValue={filters.q}
              maxLength={80}
            />
          </FormField>
        </div>
        <FormField id="etapa" label="Etapa" optionalLabel="filtro">
          <Select name="etapa" defaultValue={filters.etapa ? STAGE_PARAM[filters.etapa] : ''}>
            <option value="">Abiertas</option>
            {(Object.keys(STAGE_LABELS) as Stage[]).map((stage) => (
              <option key={stage} value={STAGE_PARAM[stage]}>
                {STAGE_LABELS[stage]}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField id="responsable" label="Responsable" optionalLabel="filtro">
          <Select name="responsable" defaultValue={filters.responsable}>
            <option value="">Todos</option>
            <option value={session.userId}>A mi cargo</option>
            <option value="nadie">Sin responsable</option>
            {team
              .filter((member) => member.id !== session.userId)
              .map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
          </Select>
        </FormField>
        <Button type="submit" variant="secondary" className="col-span-2 min-h-12 lg:col-span-1">
          Filtrar
        </Button>
      </form>
      {result.total ? (
        <div className="-mb-4 flex flex-wrap items-baseline justify-between gap-x-4 text-sm">
          <p className="tabular" role="status">
            {result.total === 1 ? '1 oportunidad' : `${result.total} oportunidades`}
            {filters.sinPaso ? ' sin próximo paso' : ''}
          </p>
          {filters.etapa || filters.sinPaso ? (
            <TextLink href="/admin/oportunidades">Ver todas las abiertas</TextLink>
          ) : (
            <Link
              href={params({ vista: board ? 'lista' : 'tablero' })}
              className="hidden min-h-11 items-center underline underline-offset-4 lg:inline-flex"
            >
              {board ? 'Ver como lista' : 'Ver como tablero'}
            </Link>
          )}
        </div>
      ) : null}
      {result.total > BOARD_LIMIT && board ? (
        <p className="border-signal border-l-4 pl-4 text-sm font-semibold">
          Se muestran las primeras {BOARD_LIMIT}. Usá los filtros para ver el resto.
        </p>
      ) : null}
      {result.rows.length ? (
        <>
          {board ? <PipelineBoard rows={result.rows} now={now} stages={OPEN_STAGES} /> : null}
          <PipelineList rows={result.rows} now={now} className={cx(board && 'lg:hidden')} />
        </>
      ) : (
        <EmptyState
          headingLevel={2}
          title={filtered ? 'Ninguna oportunidad coincide' : 'Todavía no hay oportunidades'}
          description={
            filtered
              ? 'Probá con otra búsqueda, otra etapa u otro responsable.'
              : 'Abrí una desde una consulta, cuando la persona tenga interés real.'
          }
          action={
            filtered ? (
              <TextLink href="/admin/oportunidades">Ver todas las abiertas</TextLink>
            ) : (
              <ButtonLink href="/admin/consultas" variant="secondary">
                Ir a las consultas
              </ButtonLink>
            )
          }
        />
      )}
      {board ? null : (
        <Pagination
          page={filters.pagina}
          pages={Math.ceil(result.total / PIPELINE_PAGE_SIZE)}
          href={(page) => params({ pagina: String(page) })}
        />
      )}
    </div>
  )
}
