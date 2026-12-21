import { AssetCard } from '@/features/assets/AssetCard'
import { featuredListings, listingPath } from '@/server/marketplace/listings'
import { ButtonLink } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'

/** Approved, published listings only. Streamed: a slow database never delays the hero. */
export async function FeaturedListings() {
  const result = await featuredListings()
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
    <ul className="grid gap-10 md:grid-cols-2" data-testid="featured">
      {result.data.map((asset) => (
        <li key={asset.slug}>
          <AssetCard
            asset={asset}
            href={listingPath(asset.kind, asset.slug)}
            sizes="(min-width: 768px) 50vw, 100vw"
          />
        </li>
      ))}
    </ul>
  )
}
