import { AssetCard } from '@/features/assets/AssetCard'
import { homeShowcase, listingPath, type PublicListing } from '@/server/marketplace/listings'
import { ButtonLink } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'

const GROUPS = [
  {
    kind: 'machinery',
    title: 'Maquinaria',
    href: '/maquinaria',
    cta: 'Ver toda la maquinaria',
    empty: 'Todavía no hay maquinaria disponible.',
  },
  {
    kind: 'vehicle',
    title: 'Carros y camionetas',
    href: '/vehiculos',
    cta: 'Ver carros y camionetas',
    empty: 'Todavía no hay carros ni camionetas disponibles.',
  },
] as const

/**
 * Available listings of both kinds, three each. Streamed: a slow database never delays the hero.
 * A kind with fewer listings shows what it has; one with none keeps its catalogue link.
 */
export async function FeaturedListings() {
  const result = await homeShowcase(3)
  if (!result.ok) {
    return (
      <p className="text-ink-muted text-lg" data-testid="featured-error">
        No pudimos cargar las publicaciones ahora. Podés entrar directo a los catálogos.
      </p>
    )
  }
  if (result.data.machinery.length + result.data.vehicle.length === 0) {
    return (
      <EmptyState
        title="Todavía no hay activos publicados"
        description="Acá van a aparecer los primeros, ya revisados y autorizados por su propietario."
        action={<ButtonLink href="/vender">Quiero vender</ButtonLink>}
      />
    )
  }
  return (
    <div className="flex flex-col gap-16" data-testid="featured">
      {GROUPS.map((group) => (
        <Group key={group.kind} {...group} listings={result.data[group.kind]} />
      ))}
    </div>
  )
}

function Group({
  kind,
  title,
  href,
  cta,
  empty,
  listings,
}: (typeof GROUPS)[number] & { listings: readonly PublicListing[] }) {
  const id = `destacados-${kind}`
  return (
    <section aria-labelledby={id} className="flex flex-col gap-8">
      <div className="border-ink flex flex-wrap items-end justify-between gap-4 border-t-2 pt-5">
        <h3 id={id} className="font-poster text-3xl">
          {title}
        </h3>
        <ButtonLink href={href} variant="secondary">
          {cta}
        </ButtonLink>
      </div>
      {listings.length === 0 ? (
        <p className="text-ink-muted">{empty}</p>
      ) : (
        <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {listings.map((asset) => (
            <li key={asset.slug}>
              <AssetCard
                asset={asset}
                href={listingPath(asset.kind, asset.slug)}
                titleAs="h4"
                sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
