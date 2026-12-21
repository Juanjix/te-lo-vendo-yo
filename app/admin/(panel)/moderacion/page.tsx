import type { Metadata } from 'next'
import Link from 'next/link'
import {
  MODERATION_STATES,
  parseModerationFilters,
  waitingTime,
  type ModerationState,
} from '@/domain/listing/moderation-query'
import { LoadError, VersionStatus } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { MODERATION_PAGE_SIZE, moderationQueue } from '@/server/inventory/queries'
import { Button } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { FormField } from '@/ui/FormField'
import { Select } from '@/ui/form-controls'
import { Pagination } from '@/ui/Pagination'

export const metadata: Metadata = { title: 'Revisión' }

/** Inbox of owner submissions. What waits the longest comes first. */
export default async function ModerationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireStaffSession('/admin/moderacion')
  if (!session) return null
  const filters = parseModerationFilters(await searchParams)
  const result = await moderationQueue(session.db, filters)
  if (!result) return <LoadError />
  const href = (changes: Partial<Record<'estado' | 'pagina', string>>) =>
    `/admin/moderacion?${new URLSearchParams({
      estado: filters.estado,
      ...(filters.tipo ? { tipo: filters.tipo } : {}),
      ...(filters.orden === 'recientes' ? { orden: 'recientes' } : {}),
      ...changes,
    }).toString()}`

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h1 className="font-poster text-3xl">Revisión</h1>
        <p className="text-ink-muted max-w-text">
          Lo que cargan los propietarios. El contenido lo cambian ellos: vos pedís correcciones,
          aprobás o rechazás.
        </p>
      </div>
      <nav aria-label="Estado de la revisión">
        <ul className="flex flex-wrap gap-x-6">
          {(Object.keys(MODERATION_STATES) as ModerationState[]).map((state) => (
            <li key={state}>
              <Link
                href={href({ estado: state })}
                aria-current={filters.estado === state ? 'page' : undefined}
                className="aria-[current=page]:decoration-signal inline-flex min-h-11 items-center underline underline-offset-8 aria-[current=page]:font-bold aria-[current=page]:decoration-4"
              >
                {MODERATION_STATES[state]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <form className="grid max-w-2xl grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 sm:items-end">
        <input type="hidden" name="estado" value={filters.estado} />
        <FormField id="tipo" label="Tipo" optionalLabel="filtro">
          <Select name="tipo" defaultValue={filters.tipo}>
            <option value="">Todos</option>
            <option value="maquinaria">Maquinaria</option>
            <option value="vehiculos">Carros y camionetas</option>
          </Select>
        </FormField>
        <FormField id="orden" label="Orden" optionalLabel="antigüedad">
          <Select name="orden" defaultValue={filters.orden}>
            <option value="antiguas">Más antiguas primero</option>
            <option value="recientes">Más recientes primero</option>
          </Select>
        </FormField>
        <Button type="submit" variant="secondary" className="col-span-2 min-h-12 sm:col-span-1">
          Aplicar
        </Button>
      </form>

      {result.rows.length ? (
        <ul className="border-ink flex flex-col border-t-2" data-testid="moderation-queue">
          {result.rows.map((row) => (
            <li
              key={row.asset_id}
              className="border-line grid gap-2 border-b py-4 md:grid-cols-12 md:gap-4"
            >
              <div className="md:col-span-6">
                <p className="text-lg font-semibold">
                  <Link
                    href={`/admin/inventario/${row.asset_id}`}
                    className="underline underline-offset-4"
                  >
                    {row.title || 'Sin título todavía'}
                  </Link>
                </p>
                <p className="text-ink-muted text-sm">
                  <span className="font-mono">{row.reference_code}</span> · {row.category_label} ·{' '}
                  {row.owner_name || 'Propietario sin nombre'}
                </p>
              </div>
              <div className="flex flex-col gap-1 text-sm md:col-span-3">
                <p>{row.revision_status ? <VersionStatus status={row.revision_status} /> : null}</p>
                <p className="text-ink-muted">
                  {row.revision_status === 'submitted' && row.submitted_at
                    ? `Enviada ${waitingTime(row.submitted_at)}`
                    : `Último cambio ${waitingTime(row.updated_at)}`}
                </p>
              </div>
              <ul className="text-sm md:col-span-3">
                <li>
                  {row.photo_count} {row.photo_count === 1 ? 'foto' : 'fotos'}
                  {row.flagged_photos ? `, ${row.flagged_photos} con aviso automático` : ''}
                </li>
                {row.missing_photos ? (
                  <li className="font-semibold">Faltan {row.missing_photos} obligatorias</li>
                ) : null}
                {row.open_corrections ? (
                  <li className="font-semibold">{row.open_corrections} sin resolver</li>
                ) : null}
                {row.revision_status === 'approved' && !row.authorized ? (
                  <li className="font-semibold">Falta la autorización comercial</li>
                ) : null}
              </ul>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          headingLevel={2}
          title={
            filters.estado === 'por-revisar'
              ? 'No hay nada esperando revisión'
              : 'No hay publicaciones en este estado'
          }
          description="Cuando un propietario envíe o corrija una publicación, aparece acá."
        />
      )}
      <Pagination
        page={filters.pagina}
        pages={Math.ceil(result.total / MODERATION_PAGE_SIZE)}
        href={(p) => href({ pagina: String(p) })}
      />
    </div>
  )
}
