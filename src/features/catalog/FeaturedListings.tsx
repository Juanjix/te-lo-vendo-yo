import { AssetCard } from '@/features/assets/AssetCard'
import { featuredListings, listingPath } from '@/server/marketplace/listings'
import { ButtonLink } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'

/** Approved, published listings only. Streamed: a slow database never delays the hero. */
export async function FeaturedListings() {
  const result = await featuredListings(6)
  if (!result.ok) {
    return (
      <p className="text-ink-muted text-lg" data-testid="featured-error">
        No pudimos cargar las publicaciones ahora. Podés entrar directo a los catálogos.
      </p>
    )
  }
  if (result.data.length === 0) {
    return (
      <EmptyState
        title="Todavía no hay activos publicados"
        description="Acá van a aparecer los primeros, ya revisados y autorizados por su propietario."
        action={<ButtonLink href="/vender">Quiero vender</ButtonLink>}
      />
    )
  }
  return (
    <div className="flex flex-col gap-10">
      <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3" data-testid="featured">
        {result.data.map((asset) => (
          <li key={asset.slug}>
            <AssetCard
              asset={asset}
              href={listingPath(asset.kind, asset.slug)}
              sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
            />
          </li>
        ))}
      </ul>
      <div className="border-ink flex flex-wrap gap-3 border-t-2 pt-6">
        <ButtonLink href="/maquinaria" variant="secondary">
          Ver toda la maquinaria
        </ButtonLink>
        <ButtonLink href="/vehiculos" variant="secondary">
          Ver carros y camionetas
        </ButtonLink>
      </div>
    </div>
  )
}
