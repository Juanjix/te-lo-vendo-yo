import {
  catalogQuery,
  countActiveFilters,
  parseCatalogFilters,
  type SearchParams,
} from '@/domain/inventory/catalog-query'
import type { AssetKindCode } from '@/domain/inventory/labels'
import { AssetCard } from '@/features/assets/AssetCard'
import {
  catalogFacets,
  listingPath,
  PAGE_SIZE,
  searchListings,
} from '@/server/marketplace/listings'
import Link from 'next/link'
import { ButtonLink } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { Container } from '@/ui/Container'
import { EmptyState } from '@/ui/EmptyState'
import { Pagination } from '@/ui/Pagination'
import { CatalogFilters } from './CatalogFilters'

const COPY = {
  machinery: {
    base: '/maquinaria',
    title: 'Maquinaria',
    lead: 'Equipos de terceros, con sus horas, su estado y sus defectos a la vista.',
    empty: 'Todavía no hay maquinaria publicada',
  },
  vehicle: {
    base: '/vehiculos',
    title: 'Carros y camionetas',
    lead: 'Vehículos de terceros, con su kilometraje, su estado y sus defectos a la vista.',
    empty: 'Todavía no hay vehículos publicados',
  },
} as const

export async function CatalogPage({
  kind,
  searchParams,
}: {
  kind: AssetKindCode
  searchParams: Promise<SearchParams>
}) {
  const copy = COPY[kind]
  const filters = parseCatalogFilters(await searchParams)
  const [result, facets] = await Promise.all([searchListings(kind, filters), catalogFacets(kind)])
  const here = `${copy.base}${catalogQuery(filters)}`

  return (
    <Container className="flex flex-col gap-8 py-10 lg:py-14">
      <header className="flex flex-col gap-3">
        <h1 className="font-poster text-display">{copy.title}</h1>
        <p className="text-ink-muted max-w-text text-lg">{copy.lead}</p>
      </header>
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-3">
          <CatalogFilters kind={kind} basePath={copy.base} filters={filters} facets={facets} />
        </div>
        <section aria-labelledby="resultados" className="flex min-w-0 flex-col gap-8 lg:col-span-9">
          {facets.categories.length > 1 ? (
            <nav aria-label="Categorías" className="bleed-gutter overflow-x-auto">
              <ul className="flex gap-2 lg:flex-wrap">
                {[{ code: '', label: 'Todas' }, ...facets.categories].map(({ code, label }) => {
                  const current = filters.categoria === code
                  return (
                    <li key={code || 'todas'} className="shrink-0">
                      <Link
                        href={`${copy.base}${catalogQuery(filters, { categoria: code, pagina: 1 })}`}
                        aria-current={current ? 'page' : undefined}
                        className={cx(
                          'transition-standard inline-flex transition-colors min-h-11 items-center border px-4 text-sm font-semibold whitespace-nowrap',
                          current
                            ? 'border-ink bg-ink text-paper'
                            : 'border-line-strong hover:border-ink',
                        )}
                      >
                        {label}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </nav>
          ) : null}
          <h2
            id="resultados"
            className="border-ink border-t-2 pt-4 text-xl"
            data-testid="result-count"
          >
            {!result.ok
              ? 'Resultados'
              : result.data.total === 1
                ? '1 publicación'
                : `${result.data.total} publicaciones`}
          </h2>
          {!result.ok ? (
            <div
              role="alert"
              className="border-danger bg-danger-bg flex flex-col items-start gap-3 border-l-4 p-5"
            >
              <p className="font-semibold">No pudimos cargar el catálogo.</p>
              <p>Puede ser una falla momentánea. Tus filtros se conservan.</p>
              <ButtonLink href={here} variant="secondary">
                Intentar de nuevo
              </ButtonLink>
            </div>
          ) : result.data.listings.length > 0 ? (
            <>
              <ul
                className="grid gap-x-8 gap-y-12 sm:grid-cols-2 xl:grid-cols-3"
                data-testid="listings"
              >
                {result.data.listings.map((asset) => (
                  <li key={asset.slug}>
                    <AssetCard
                      asset={asset}
                      href={listingPath(kind, asset.slug)}
                      sizes="(min-width: 1280px) 24vw, (min-width: 640px) 45vw, 100vw"
                    />
                  </li>
                ))}
              </ul>
              <Pagination
                page={filters.pagina}
                pages={Math.ceil(result.data.total / PAGE_SIZE)}
                href={(pagina) => `${copy.base}${catalogQuery(filters, { pagina })}`}
              />
            </>
          ) : countActiveFilters(filters) > 0 || filters.pagina > 1 ? (
            <EmptyState
              title="Nada coincide con esa búsqueda"
              description="Probá con menos filtros o con otra palabra."
              action={
                <ButtonLink href={copy.base} variant="secondary">
                  Ver todo
                </ButtonLink>
              }
            />
          ) : (
            <EmptyState
              title={copy.empty}
              description="Publicamos solo activos revisados y autorizados por su propietario. Si tenés uno para vender, podés ser el primero."
              action={<ButtonLink href="/vender">Quiero vender</ButtonLink>}
            />
          )}
        </section>
      </div>
    </Container>
  )
}

export function CatalogLoading() {
  return (
    <Container className="py-14">
      <p role="status" className="text-ink-muted text-lg">
        Cargando el catálogo…
      </p>
    </Container>
  )
}
