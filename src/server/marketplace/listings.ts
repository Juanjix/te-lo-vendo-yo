import 'server-only'
import { cache } from 'react'
import type { AssetPreview } from '@/features/assets/types'
import { isDemoTitle } from '@/features/demo/demo-listing'
import {
  CATALOG_AVAILABILITY,
  searchTerms,
  type CatalogFilters,
} from '@/domain/inventory/catalog-query'
import {
  CONDITION_LABELS,
  DRIVETRAIN_LABELS,
  FUEL_LABELS,
  MAINTENANCE_LABELS,
  OPERATING_STATE_LABELS,
  TRANSMISSION_LABELS,
  type AssetKindCode,
} from '@/domain/inventory/labels'
import { publicPhotoUrls } from '@/domain/inventory/public-media'
import { formatCop } from '@/domain/validation/money'
import { createAnonymousClient, supabaseEnv, type TypedSupabaseClient } from '@/lib/supabase/server'
import type { Database } from '@/lib/supabase/database.types'

/**
 * Public marketplace reads. Always the ANONYMOUS client on the two public_* views: a visitor's
 * request can never touch a private table, whoever is signed in. No cross-request cache: a
 * withdrawn listing disappears on the next request (see docs/architecture/inventory-media-lifecycle.md).
 */
type ListingRow = Database['public']['Views']['public_listings']['Row']
type MediaRow = Database['public']['Views']['public_listing_media']['Row']

export const PAGE_SIZE = 12

export type Loaded<T> = { readonly ok: true; readonly data: T } | { readonly ok: false }

export interface PublicListing extends AssetPreview {
  readonly slug: string
  readonly lastPublishedAt: string
}

export const listingPath = (kind: AssetKindCode, slug: string) =>
  `/${kind === 'machinery' ? 'maquinaria' : 'vehiculos'}/${slug}`

function anonymousClient(): TypedSupabaseClient | null {
  try {
    return createAnonymousClient()
  } catch {
    return null
  }
}

function toListing(row: ListingRow, media: readonly MediaRow[]): PublicListing | null {
  if (!row.slug || !row.kind || !row.title || !row.reference_code || row.year == null) return null
  if (row.availability === 'withdrawn' || !row.availability) return null
  const env = supabaseEnv()
  const origin = env.configured ? env.url : ''
  const title = row.title
  const machinery = row.kind === 'machinery'
  const specs = [
    { label: 'Categoría', value: row.category_label },
    { label: 'Marca', value: row.brand },
    { label: 'Modelo', value: row.model },
    machinery
      ? {
          label: 'Peso operativo',
          value: row.operating_weight_kg && `${formatCop(row.operating_weight_kg)} kg`,
        }
      : { label: 'Transmisión', value: row.transmission && TRANSMISSION_LABELS[row.transmission] },
    machinery
      ? { label: 'Implementos', value: row.attachments }
      : { label: 'Combustible', value: row.fuel && FUEL_LABELS[row.fuel] },
    // Optional technical data: shown only when the owner or the team reported it.
    ...(machinery
      ? [
          { label: 'Motor', value: row.engine_model },
          {
            label: 'Potencia neta',
            value: row.net_power_kw && `${formatCop(row.net_power_kw)} kW`,
          },
        ]
      : [
          { label: 'Tracción', value: row.drivetrain && DRIVETRAIN_LABELS[row.drivetrain] },
          { label: 'Cilindrada', value: row.engine_cc && `${formatCop(row.engine_cc)} cm³` },
          { label: 'Color', value: row.color },
        ]),
  ].flatMap((s) => (s.value ? [{ label: s.label, value: s.value }] : []))

  return {
    isExample: isDemoTitle(title),
    slug: row.slug,
    lastPublishedAt: row.last_published_at ?? '',
    kind: row.kind,
    referenceCode: row.reference_code,
    title,
    brand: row.brand ?? '',
    model: row.model ?? '',
    year: row.year,
    priceCop: row.price_cop,
    availability: row.availability,
    location: { city: row.location_city ?? '', department: row.location_department ?? '' },
    usage: machinery
      ? { kind: 'hours', value: row.hours_used }
      : { kind: 'mileage', value: row.mileage_km },
    highlights: [],
    specs,
    description: row.description ?? '',
    condition: {
      general: row.condition ? CONDITION_LABELS[row.condition] : 'Sin informar',
      operating: row.operating_state ? OPERATING_STATE_LABELS[row.operating_state] : null,
      maintenance: row.maintenance ? MAINTENANCE_LABELS[row.maintenance] : null,
      knownDefects: (row.known_defects ?? '').split('\n').filter((line) => line.trim() !== ''),
    },
    media: media.flatMap((m, index) => {
      if (!m.public_object_path || !m.width || !m.height) return []
      const urls = publicPhotoUrls(origin, m.public_object_path, m.width, m.public_max_width)
      const caption = m.slot_title ?? `Foto ${index + 1}`
      return [
        {
          src: urls.src,
          srcSet: urls.srcSet,
          large: urls.large,
          alt: `${title}: ${caption.toLowerCase()}`,
          caption,
          width: m.width,
          height: m.height,
        },
      ]
    }),
  }
}

async function withMedia(db: TypedSupabaseClient, rows: readonly ListingRow[]) {
  const slugs = rows.flatMap((r) => (r.slug ? [r.slug] : []))
  if (slugs.length === 0) return []
  // Photos are secondary: if they fail to load, the listing is still shown without them.
  const { data } = await db
    .from('public_listing_media')
    .select('*')
    .in('slug', slugs)
    .order('position')
  return rows.flatMap((row) => {
    const listing = toListing(
      row,
      (data ?? []).filter((m) => m.slug === row.slug),
    )
    return listing ? [listing] : []
  })
}

export async function searchListings(
  kind: AssetKindCode,
  f: CatalogFilters,
): Promise<Loaded<{ listings: readonly PublicListing[]; total: number }>> {
  const db = anonymousClient()
  if (!db) return { ok: false }
  const usage = kind === 'machinery' ? 'hours_used' : 'mileage_km'
  let query = db.from('public_listings').select('*', { count: 'exact' }).eq('kind', kind)
  for (const term of searchTerms(f.q)) query = query.like('search_text', `%${term}%`)
  if (f.categoria) query = query.eq('category_code', f.categoria)
  if (f.marca) query = query.eq('brand', f.marca)
  for (const term of searchTerms(f.modelo)) query = query.ilike('model', `%${term}%`)
  if (f.anio_min) query = query.gte('year', f.anio_min)
  if (f.anio_max) query = query.lte('year', f.anio_max)
  if (f.precio_min) query = query.gte('price_cop', f.precio_min)
  if (f.precio_max) query = query.lte('price_cop', f.precio_max)
  if (f.uso_max != null) query = query.lte(usage, f.uso_max)
  if (f.departamento) query = query.eq('location_department', f.departamento)
  if (f.estado) query = query.eq('availability', CATALOG_AVAILABILITY[f.estado])

  if (f.orden === 'precio-menor')
    query = query.order('price_cop', { ascending: true, nullsFirst: false })
  if (f.orden === 'precio-mayor')
    query = query.order('price_cop', { ascending: false, nullsFirst: false })
  if (f.orden === 'anio-mayor') query = query.order('year', { ascending: false })
  if (f.orden === 'uso-menor') query = query.order(usage, { ascending: true, nullsFirst: false })
  query = query.order('last_published_at', { ascending: false }).order('slug')

  const from = (f.pagina - 1) * PAGE_SIZE
  const { data, count, error } = await query.range(from, from + PAGE_SIZE - 1)
  // PGRST103: page beyond the last one. It is an empty page, not a failure.
  if (error && error.code !== 'PGRST103') return { ok: false }
  return { ok: true, data: { listings: await withMedia(db, data ?? []), total: count ?? 0 } }
}

export interface CatalogFacets {
  readonly categories: readonly { code: string; label: string }[]
  readonly brands: readonly string[]
  readonly departments: readonly string[]
}

/** Only options that lead to at least one published listing. */
export async function catalogFacets(kind: AssetKindCode): Promise<CatalogFacets> {
  const empty: CatalogFacets = { categories: [], brands: [], departments: [] }
  const db = anonymousClient()
  if (!db) return empty
  const { data } = await db
    .from('public_listings')
    .select('category_code, category_label, brand, location_department')
    .eq('kind', kind)
    .limit(1000)
  if (!data) return empty
  const sorted = (values: (string | null)[]) =>
    [...new Set(values.filter((v): v is string => Boolean(v)))].sort((a, b) =>
      a.localeCompare(b, 'es'),
    )
  const labels = new Map(data.map((r) => [r.category_code, r.category_label]))
  return {
    categories: sorted(data.map((r) => r.category_code)).map((code) => ({
      code,
      label: labels.get(code) ?? code,
    })),
    brands: sorted(data.map((r) => r.brand)),
    departments: sorted(data.map((r) => r.location_department)),
  }
}

/** Deduplicated within one request (metadata + page). */
export const getListing = cache(
  async (kind: AssetKindCode, slug: string): Promise<Loaded<PublicListing | null>> => {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 40) return { ok: true, data: null }
    const db = anonymousClient()
    if (!db) return { ok: false }
    const { data, error } = await db
      .from('public_listings')
      .select('*')
      .eq('kind', kind)
      .eq('slug', slug)
      .maybeSingle()
    if (error) return { ok: false }
    return { ok: true, data: data ? ((await withMedia(db, [data]))[0] ?? null) : null }
  },
)

/**
 * The home page shows the catalogue, not a feed: the latest available listings of EACH kind, so
 * one kind never pushes the other out. Reserved listings stay in the catalogues, not here.
 */
export async function homeShowcase(
  perKind = 3,
): Promise<Loaded<Readonly<Record<AssetKindCode, readonly PublicListing[]>>>> {
  const db = anonymousClient()
  if (!db) return { ok: false }
  const latest = (kind: AssetKindCode) =>
    db
      .from('public_listings')
      .select('*')
      .eq('kind', kind)
      .eq('availability', 'available')
      .order('last_published_at', { ascending: false })
      .limit(perKind)
  const [machinery, vehicle] = await Promise.all([latest('machinery'), latest('vehicle')])
  if (machinery.error || vehicle.error) return { ok: false }
  const [m, v] = await Promise.all([withMedia(db, machinery.data), withMedia(db, vehicle.data)])
  return { ok: true, data: { machinery: m, vehicle: v } }
}

export async function listingUrls(): Promise<readonly { path: string; updated: string }[]> {
  const { data } =
    (await anonymousClient()
      ?.from('public_listings')
      .select('kind, slug, last_published_at')
      .limit(5000)) ?? {}
  return (data ?? []).flatMap((r) =>
    r.kind && r.slug
      ? [{ path: listingPath(r.kind, r.slug), updated: r.last_published_at ?? '' }]
      : [],
  )
}
