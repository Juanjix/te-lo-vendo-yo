import type { MetadataRoute } from 'next'
import { isIndexingAllowed } from '@/config/flags'
import { listingUrls } from '@/server/marketplace/listings'

export const dynamic = 'force-dynamic'

/** Published listings only. Empty while indexing is not approved (development, demo). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!isIndexingAllowed()) return []
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
  return [
    ...['/', '/maquinaria', '/vehiculos', '/vender'].map((path) => ({ url: `${base}${path}` })),
    ...(await listingUrls()).map(({ path, updated }) => ({
      url: `${base}${path}`,
      ...(updated ? { lastModified: updated } : {}),
    })),
  ]
}
