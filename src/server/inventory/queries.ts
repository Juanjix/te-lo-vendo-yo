import 'server-only'
import { searchTerms } from '@/domain/inventory/catalog-query'
import type { InventoryFilters } from '@/domain/inventory/inventory-query'
import type { LeadFilters } from '@/domain/leads/inquiry'
import type { ModerationFilters } from '@/domain/listing/moderation-query'
import type { TypedSupabaseClient } from '@/lib/supabase/server'

/** Admin reads. Always with the staff session: RLS decides what comes back. */
export const INVENTORY_PAGE_SIZE = 20

export async function listInventory(db: TypedSupabaseClient, f: InventoryFilters) {
  let query = db.from('staff_inventory').select('*', { count: 'exact' })
  for (const term of searchTerms(f.q)) query = query.like('search_text', `%${term}%`)
  if (f.tipo) query = query.eq('kind', f.tipo === 'maquinaria' ? 'machinery' : 'vehicle')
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
  const rows = data ?? []
  return { rows, total: count ?? 0, extras: await inventoryExtras(db, rows) }
}

export interface InventoryExtras {
  readonly place: string | null
  /** First photo of the latest version, through the private preview route. */
  readonly photo: string | null
  /** The owner who hired the service for this machine, from its service order. */
  readonly client: { readonly name: string; readonly id: string } | null
}

/**
 * What the list shows besides the inventory view: place, cover photo and the client. Secondary:
 * if it fails, the list is still shown without it.
 */
async function inventoryExtras(
  db: TypedSupabaseClient,
  rows: readonly { asset_id: string; latest_revision_id: string }[],
): Promise<ReadonlyMap<string, InventoryExtras>> {
  if (rows.length === 0) return new Map()
  const [revisions, items] = await Promise.all([
    db
      .from('asset_revisions')
      .select(
        'id, asset_id, location_city, location_department, revision_media(media_id, position)',
      )
      .in(
        'id',
        rows.map((r) => r.latest_revision_id),
      ),
    db
      .from('service_item_board')
      .select('asset_id, client_name, prospect_id, position, order_reference')
      .in(
        'asset_id',
        rows.map((r) => r.asset_id),
      ),
  ])
  const clients = new Map<string, { name: string; id: string }>()
  for (const item of items.data ?? [])
    if (item.asset_id) clients.set(item.asset_id, { name: item.client_name, id: item.prospect_id })
  return new Map(
    (revisions.data ?? []).map((r) => {
      const cover = [...r.revision_media].sort((a, b) => a.position - b.position)[0]
      return [
        r.asset_id,
        {
          place: [r.location_city, r.location_department].filter(Boolean).join(', ') || null,
          photo: cover ? `/admin/fotos/${cover.media_id}` : null,
          client: clients.get(r.asset_id) ?? null,
        },
      ]
    }),
  )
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
          '*, machinery_specs(hours_used, operating_weight_kg, attachments, engine_model, net_power_kw), vehicle_specs(mileage_km, transmission, fuel, documents_up_to_date, drivetrain, engine_cc, color), revision_media(media_id, slot_id, position)',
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

/** What only owner submissions have: contact, itemised corrections and what is still missing. */
export async function loadOwnerSide(db: TypedSupabaseClient, assetId: string, revisionId: string) {
  const [contact, corrections, missing] = await Promise.all([
    db.rpc('owner_contact', { p_asset_id: assetId }),
    db
      .from('revision_corrections')
      .select('id, target_kind, target, message, resolved_at')
      .eq('revision_id', revisionId)
      .order('created_at')
      .order('id'),
    db.rpc('owner_listing_missing', { p_revision_id: revisionId }),
  ])
  if (contact.error || corrections.error || missing.error) return null
  return {
    contact: contact.data[0] ?? null,
    corrections: corrections.data,
    missing: missing.data,
  }
}

export const MODERATION_PAGE_SIZE = 20

export async function moderationQueue(db: TypedSupabaseClient, f: ModerationFilters) {
  let query = db.from('moderation_queue').select('*', { count: 'exact' })
  if (f.estado === 'por-revisar') query = query.eq('revision_status', 'submitted')
  if (f.estado === 'con-correcciones') query = query.eq('revision_status', 'changes_requested')
  if (f.estado === 'borradores') query = query.eq('revision_status', 'draft')
  if (f.estado === 'por-publicar')
    query = query.eq('revision_status', 'approved').eq('latest_is_published', false)
  if (f.tipo) query = query.eq('kind', f.tipo === 'maquinaria' ? 'machinery' : 'vehicle')
  const from = (f.pagina - 1) * MODERATION_PAGE_SIZE
  const { data, count, error } = await query
    .order(f.estado === 'por-revisar' ? 'submitted_at' : 'updated_at', {
      ascending: f.orden === 'antiguas',
      nullsFirst: false,
    })
    .order('asset_id')
    .range(from, from + MODERATION_PAGE_SIZE - 1)
  if (error && error.code !== 'PGRST103') return null
  return { rows: data ?? [], total: count ?? 0 }
}

export const LEADS_PAGE_SIZE = 20

export async function leadInbox(db: TypedSupabaseClient, f: LeadFilters) {
  let query = db.from('lead_inbox').select('*', { count: 'exact' })
  if (f.estado === 'managed') query = query.not('opportunity_id', 'is', null)
  else if (f.estado) query = query.eq('status', f.estado).is('opportunity_id', null)
  for (const term of searchTerms(f.q)) query = query.like('search_text', `%${term}%`)
  if (f.activo) query = query.eq('asset_reference', f.activo)
  // Whole days in Colombia (UTC−5, no daylight saving).
  if (f.desde) query = query.gte('created_at', `${f.desde}T00:00:00-05:00`)
  if (f.hasta) query = query.lte('created_at', `${f.hasta}T23:59:59.999-05:00`)
  const from = (f.pagina - 1) * LEADS_PAGE_SIZE
  const { data, count, error } = await query
    .order('created_at', { ascending: f.orden === 'antiguas' })
    .order('id')
    .range(from, from + LEADS_PAGE_SIZE - 1)
  if (error && error.code !== 'PGRST103') return null
  return { rows: data ?? [], total: count ?? 0 }
}

export async function loadLead(db: TypedSupabaseClient, id: string) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return { kind: 'missing' } as const
  const [lead, notes] = await Promise.all([
    db.from('lead_inbox').select('*').eq('id', id).maybeSingle(),
    db.from('lead_notes').select('id, note, created_at').eq('lead_id', id).order('created_at'),
  ])
  if (lead.error || notes.error) return { kind: 'error' } as const
  if (!lead.data) return { kind: 'missing' } as const
  return { kind: 'ok', lead: lead.data, notes: notes.data } as const
}

/** Listings waiting for the team: owner submissions, and approved but unpublished. */
export async function pendingWork(db: TypedSupabaseClient) {
  const results = await Promise.all([
    db
      .from('moderation_queue')
      .select('asset_id', { count: 'exact', head: true })
      .eq('revision_status', 'submitted'),
    db
      .from('moderation_queue')
      .select('asset_id', { count: 'exact', head: true })
      .eq('revision_status', 'approved')
      .eq('latest_is_published', false),
  ])
  if (results.some((r) => r.error)) return null
  const [review = 0, publish = 0] = results.map((r) => r.count ?? 0)
  return { review, publish }
}
