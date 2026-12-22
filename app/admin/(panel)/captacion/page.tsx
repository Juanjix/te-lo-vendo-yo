import type { Metadata } from 'next'
import Link from 'next/link'
import {
  PROSPECT_SOURCE_LABELS,
  PROSPECT_VIEW_PARAM,
  type ProspectView,
} from '@/domain/acquisition/labels'
import { parseProspectFilters } from '@/domain/acquisition/queries'
import { today } from '@/domain/commerce/dates'
import { ProspectBoard, ProspectList } from '@/features/acquisition/parts'
import { LoadError } from '@/features/inventory/parts'
import {
  listProspects,
  PROSPECT_BOARD_LIMIT,
  PROSPECT_PAGE_SIZE,
} from '@/server/acquisition/queries'
import { requireStaffSession } from '@/server/auth/staff'
import { listTeam } from '@/server/commerce/queries'
import { teamFeatures } from '@/server/features'
import { Button, ButtonLink } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { EmptyState } from '@/ui/EmptyState'
import { FormField } from '@/ui/FormField'
import { Input, Select } from '@/ui/form-controls'
import { Pagination } from '@/ui/Pagination'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Captación' }

export default async function AcquisitionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireStaffSession('/admin/captacion')
  if (!session) return null
  const filters = parseProspectFilters(await searchParams)
  const [result, team, features] = await Promise.all([
    listProspects(session.db, filters),
    listTeam(session.db),
    teamFeatures(session.db),
  ])
  if (!result) return <LoadError />
  const now = today()
  const board = filters.modo === 'tablero'
  const filtered = Boolean(filters.q || filters.fuente || filters.responsable || filters.vista)
  const params = (extra: Record<string, string>) =>
    `/admin/captacion?${new URLSearchParams({
      ...(filters.vista ? { vista: filters.vista } : {}),
      ...(filters.q ? { q: filters.q } : {}),
      ...(filters.fuente ? { fuente: filters.fuente } : {}),
      ...(filters.responsable ? { responsable: filters.responsable } : {}),
      ...(!filters.vista && !board ? { modo: 'lista' } : {}),
      ...extra,
    })}`

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex max-w-text flex-col gap-2">
          <h1 className="font-poster text-3xl">Captación</h1>
          <p className="text-ink-muted">
            Propietarios que pueden contratar el servicio profesional, desde el primer contacto
            hasta que lo contratan.
          </p>
        </div>
        {features.acquisition && features.manualContacts ? (
          <ButtonLink href="/admin/captacion/nuevo" variant="primary">
            Anotar un propietario
          </ButtonLink>
        ) : null}
      </div>
      {features.acquisition ? null : (
        <p role="status" className="border-line border-l-4 pl-4 text-sm">
          La captación está cerrada: se puede consultar lo anotado, pero no anotar ni cambiar nada.
        </p>
      )}
      <nav aria-label="Vistas de captación" className="flex flex-wrap gap-x-5">
        {(Object.keys(PROSPECT_VIEW_PARAM) as ProspectView[]).map((view) => (
          <Link
            key={view}
            href={view ? `/admin/captacion?vista=${view}` : '/admin/captacion'}
            aria-current={filters.vista === view ? 'page' : undefined}
            className={cx(
              'inline-flex min-h-11 items-center font-semibold underline underline-offset-4',
              filters.vista === view && 'decoration-signal decoration-4',
            )}
          >
            {PROSPECT_VIEW_PARAM[view]}
          </Link>
        ))}
      </nav>
      <form className="grid grid-cols-2 gap-x-3 gap-y-4 lg:grid-cols-4 lg:items-end" role="search">
        {filters.vista ? <input type="hidden" name="vista" value={filters.vista} /> : null}
        <div className="col-span-2 lg:col-span-1">
          <FormField id="q" label="Buscar" optionalLabel="nombre, teléfono o referencia">
            <Input
              className="h-12"
              name="q"
              type="search"
              defaultValue={filters.q}
              maxLength={80}
            />
          </FormField>
        </div>
        <FormField id="fuente" label="Cómo llegó" optionalLabel="filtro">
          <Select name="fuente" defaultValue={filters.fuente}>
            <option value="">Todos los canales</option>
            {Object.entries(PROSPECT_SOURCE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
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
            {result.total === 1 ? '1 propietario' : `${result.total} propietarios`}
          </p>
          {filters.vista ? null : (
            <Link
              href={params({ modo: board ? 'lista' : 'tablero' })}
              className="hidden min-h-11 items-center underline underline-offset-4 lg:inline-flex"
            >
              {board ? 'Ver como lista' : 'Ver como tablero'}
            </Link>
          )}
        </div>
      ) : null}
      {result.total > PROSPECT_BOARD_LIMIT && board ? (
        <p className="border-signal border-l-4 pl-4 text-sm font-semibold">
          Se muestran los primeros {PROSPECT_BOARD_LIMIT}. Usá los filtros para ver el resto.
        </p>
      ) : null}
      {result.rows.length ? (
        <>
          {board ? <ProspectBoard rows={result.rows} now={now} /> : null}
          <ProspectList rows={result.rows} now={now} className={cx(board && 'lg:hidden')} />
        </>
      ) : (
        <EmptyState
          headingLevel={2}
          title={filtered ? 'Ningún propietario coincide' : 'Todavía no hay propietarios'}
          description={
            filtered
              ? 'Probá con otra búsqueda, otro canal u otro responsable.'
              : 'Anotá el primero, o pasá a captación un pedido de asesoría del sitio.'
          }
          action={
            filtered ? (
              <TextLink href="/admin/captacion">Ver todos los abiertos</TextLink>
            ) : (
              <ButtonLink href="/admin/asesorias" variant="secondary">
                Ir a las asesorías
              </ButtonLink>
            )
          }
        />
      )}
      {board ? null : (
        <Pagination
          page={filters.pagina}
          pages={Math.ceil(result.total / PROSPECT_PAGE_SIZE)}
          href={(page) => params({ pagina: String(page) })}
        />
      )}
    </div>
  )
}
