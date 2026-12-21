import type { Metadata } from 'next'
import Link from 'next/link'
import { parseInventoryFilters } from '@/domain/inventory/inventory-query'
import type { SearchParams } from '@/domain/inventory/catalog-query'
import { AvailabilityText, dateTime, ListingStatus, LoadError } from '@/features/inventory/parts'
import { requireStaffSession } from '@/server/auth/staff'
import { INVENTORY_PAGE_SIZE, listInventory } from '@/server/inventory/queries'
import { EmptyState } from '@/ui/EmptyState'
import { Pagination } from '@/ui/Pagination'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Publicaciones' }

/** What the public sees (or stopped seeing), with the shortcut to manage it. */
export default async function PublicationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const session = await requireStaffSession('/admin/publicaciones')
  if (!session) return null
  const params = await searchParams
  const withdrawn = params.ver === 'retiradas'
  const filters = parseInventoryFilters({
    publicacion: withdrawn ? 'retirada' : 'publicada',
    pagina: params.pagina,
  })
  const result = await listInventory(session.db, filters)
  if (!result) return <LoadError />
  const tab =
    'inline-flex min-h-11 items-center underline underline-offset-8 aria-[current=page]:font-bold aria-[current=page]:decoration-signal aria-[current=page]:decoration-4'
  const base = `/admin/publicaciones?${withdrawn ? 'ver=retiradas&' : ''}`

  return (
    <div className="flex flex-col gap-8">
      <h1 className="font-poster text-3xl">Publicaciones</h1>
      <nav aria-label="Tipo de publicación" className="flex gap-6">
        <Link
          href="/admin/publicaciones"
          aria-current={withdrawn ? undefined : 'page'}
          className={tab}
        >
          En línea
        </Link>
        <Link
          href="/admin/publicaciones?ver=retiradas"
          aria-current={withdrawn ? 'page' : undefined}
          className={tab}
        >
          Retiradas
        </Link>
      </nav>
      {result.rows.length ? (
        <ul className="border-ink flex flex-col border-t-2" data-testid="publications">
          {result.rows.map((row) => (
            <li
              key={row.asset_id}
              className="border-line grid gap-2 border-b py-4 md:grid-cols-12 md:items-baseline md:gap-4"
            >
              <div className="md:col-span-6">
                <p className="text-lg font-semibold">{row.title}</p>
                <p className="text-ink-muted text-sm">
                  <span className="font-mono">{row.reference_code}</span> · {row.category_label}
                  {row.last_published_at
                    ? ` · publicada el ${dateTime.format(new Date(row.last_published_at))}`
                    : ''}
                </p>
                {row.listing_status === 'published' &&
                row.latest_revision_id !== row.published_revision_id ? (
                  <p className="text-sm font-semibold">Hay una versión más nueva sin publicar.</p>
                ) : null}
              </div>
              <p className="flex gap-4 text-sm md:col-span-3">
                <ListingStatus status={row.listing_status} />
                {row.availability ? <AvailabilityText value={row.availability} /> : null}
              </p>
              <p className="flex gap-5 text-sm md:col-span-3 md:justify-end">
                <TextLink href={`/admin/inventario/${row.asset_id}`}>Gestionar</TextLink>
                {row.listing_status === 'published' ? (
                  <TextLink
                    href={`/${row.kind === 'machinery' ? 'maquinaria' : 'vehiculos'}/${row.slug}`}
                  >
                    Ver ficha
                  </TextLink>
                ) : null}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          headingLevel={2}
          title={withdrawn ? 'No hay publicaciones retiradas' : 'Todavía no hay nada publicado'}
          description={
            withdrawn
              ? 'Cuando retires una publicación, va a quedar acá.'
              : 'Un activo aparece acá cuando tiene una versión aprobada, una autorización comercial vigente y lo publicás.'
          }
        />
      )}
      <Pagination
        page={filters.pagina}
        pages={Math.ceil(result.total / INVENTORY_PAGE_SIZE)}
        href={(p) => `${base}pagina=${p}`}
      />
    </div>
  )
}
