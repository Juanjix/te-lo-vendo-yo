import 'server-only'
import { searchTerms } from '@/domain/inventory/catalog-query'
import type { InventoryFilters } from '@/domain/inventory/inventory-query'
import type { TypedSupabaseClient } from '@/lib/supabase/server'

/** Admin reads. Always with the staff session: RLS decides what comes back. */
export const INVENTORY_PAGE_SIZE = 20

export async function listInventory(db: TypedSupabaseClient, f: InventoryFilters) {
  let query = db.from('staff_inventory').select('*', { count: 'exact' })
  for (const term of searchTerms(f.q)) query = query.like('search_text', `%${term}%`)
  if (f.categoria) query = query.eq('category_code', f.categoria)
  if (f.version === 'borrador') query = query.in('revision_status', ['draft', 'changes_requested'])
  if (f.version === 'en-revision') query = query.eq('revision_status', 'submitted')
  if (f.version === 'aprobada') query = query.eq('revision_status', 'approved')
  if (f.version === 'rechazada') query = query.eq('revision_status', 'rejected')
  if (f.publicacion === 'publicada') query = query.eq('listing_status', 'published')
  if (f.publicacion === 'retirada') query = query.in('listing_status', ['withdrawn', 'paused'])
  if (f.publicacion === 'sin-publicar') query = query.is('listing_status', null)
  if (f.disponibilidad === 'disponible') query = query.eq('availability', 'available')
  if (f.disponibilidad === 'reservado') query = query.eq('availability', 'reserved')
  if (f.disponibilidad === 'vendido') query = query.eq('availability', 'sold')
  if (f.disponibilidad === 'archivado') query = query.eq('availability', 'withdrawn')
  const from = (f.pagina - 1) * INVENTORY_PAGE_SIZE
  const { data, count, error } = await query
    .order('updated_at', { ascending: false })
    .order('asset_id')
    .range(from, from + INVENTORY_PAGE_SIZE - 1)
  if (error && error.code !== 'PGRST103') return null
  return { rows: data ?? [], total: count ?? 0 }
}
export type InventoryRow = NonNullable<Awaited<ReturnType<typeof listInventory>>>['rows'][number]

export async function inventorySummary(db: TypedSupabaseClient) {
  const count = () => db.from('staff_inventory').select('asset_id', { count: 'exact', head: true })
  const results = await Promise.all([
    count(),
    count().in('revision_status', ['draft', 'changes_requested']),
    count().eq('revision_status', 'submitted'),
    count().eq('listing_status', 'published'),
    count().eq('availability', 'reserved'),
    count().eq('availability', 'sold'),
  ])
  if (results.some((r) => r.error)) return null
  const [total, drafts, pending, published, reserved, sold] = results.map((r) => r.count ?? 0)
  return { total, drafts, pending, published, reserved, sold }
}

export async function recentActivity(db: TypedSupabaseClient, assetId?: string, limit = 8) {
  let query = db.from('audit_events').select('id, occurred_at, action, resource_type, resource_id')
  if (assetId) query = query.eq('resource_type', 'asset').eq('resource_id', assetId)
  const { data, error } = await query.order('id', { ascending: false }).limit(limit)
  if (error) return null
  const ids = [
    ...new Set(data.filter((e) => e.resource_type === 'asset').map((e) => e.resource_id)),
  ]
  const names =
    ids.length && !assetId
      ? ((
          await db
            .from('staff_inventory')
            .select('asset_id, reference_code, title')
            .in('asset_id', ids)
        ).data ?? [])
      : []
  const byId = new Map(names.map((n) => [n.asset_id, n]))
  return data.map((event) => ({ ...event, asset: byId.get(event.resource_id) ?? null }))
}

export async function loadAsset(db: TypedSupabaseClient, id: string) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return { kind: 'missing' } as const
  const [asset, revisions, listing, authorization, privateDetails, slots, messages] =
    await Promise.all([
      db
        .from('assets')
        .select(
          'id, reference_code, kind, category_code, owner_id, availability, created_at, asset_categories(label)',
        )
        .eq('id', id)
        .maybeSingle(),
      db
        .from('asset_revisions')
        .select(
          '*, machinery_specs(hours_used, operating_weight_kg, attachments), vehicle_specs(mileage_km, transmission, fuel, documents_up_to_date), revision_media(media_id, slot_id, position)',
        )
        .eq('asset_id', id)
        .order('revision_number', { ascending: false }),
      db
        .from('listings')
        .select('asset_id, published_revision_id, status, slug, last_published_at')
        .eq('asset_id', id)
        .maybeSingle(),
      db
        .from('commercial_authorizations')
        .select('id, agreement_reference, valid_from, valid_until, recorded_at')
        .eq('asset_id', id)
        .eq('status', 'active')
        .maybeSingle(),
      db
        .from('asset_private_details')
        .select('serial_or_vin, plate, private_address')
        .eq('asset_id', id)
        .maybeSingle(),
      db
        .from('photo_slots')
        .select('id, kind, title, required, visibility')
        .eq('active', true)
        .order('sort_order'),
      db
        .from('moderation_events')
        .select('revision_id, action, message_to_owner')
        .eq('asset_id', id)
        .in('action', ['changes_requested', 'rejected'])
        .order('id', { ascending: false }),
    ])
  const failed = [asset, revisions, listing, authorization, privateDetails, slots, messages].some(
    (r) => r.error,
  )
  if (failed) return { kind: 'error' } as const
  // The composite foreign key makes PostgREST return these one-to-one rows as lists.
  const versions = (revisions.data ?? []).map((r) => ({
    ...r,
    machinery_specs: r.machinery_specs[0] ?? null,
    vehicle_specs: r.vehicle_specs[0] ?? null,
  }))
  const latest = versions[0]
  if (!asset.data || !latest) return { kind: 'missing' } as const
  return {
    kind: 'ok',
    asset: asset.data,
    latest,
    revisions: versions,
    listing: listing.data,
    authorization: authorization.data,
    privateDetails: privateDetails.data,
    slots: (slots.data ?? []).filter((s) => s.kind === asset.data!.kind),
    messages: messages.data ?? [],
  } as const
}
export type LoadedAsset = Extract<Awaited<ReturnType<typeof loadAsset>>, { kind: 'ok' }>
