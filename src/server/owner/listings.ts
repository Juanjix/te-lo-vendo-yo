import 'server-only'
import type { ListingFacts } from '@/domain/listing/owner-state'
import type { OwnerValues } from '@/domain/listing/owner-draft'
import type { Correction, OwnerPhoto, OwnerSlot } from '@/domain/listing/owner-listing'
import { toQualityFlags } from '@/domain/media/quality'
import { formatCop } from '@/domain/validation/money'
import type { TypedSupabaseClient } from '@/lib/supabase/server'
import { UUID } from '@/server/media/upload-request'

/** Reads of the owner portal, always with the owner's own session: RLS decides the rows. */
export async function myListings(db: TypedSupabaseClient) {
  const { data, error } = await db
    .from('my_listings')
    .select('*')
    .order('updated_at', { ascending: false })
    .limit(100)
  if (error) return null
  return data.flatMap((row) => {
    if (!row.asset_id || !row.revision_id || !row.revision_status || !row.availability || !row.kind)
      return []
    const facts: ListingFacts = {
      revisionStatus: row.revision_status,
      availability: row.availability,
      listingStatus: row.listing_status,
      latestIsPublished:
        row.listing_status === 'published' && row.published_revision_id === row.revision_id,
      authorized: row.authorized ?? false,
      openCorrections: row.open_corrections ?? 0,
    }
    return [
      {
        assetId: row.asset_id,
        reference: row.reference_code ?? '',
        kind: row.kind,
        category: row.category_label ?? '',
        title: row.title || [row.brand, row.model].filter(Boolean).join(' '),
        updatedAt: row.updated_at ?? '',
        slug: row.slug,
        cover: row.cover_media_id,
        facts,
      },
    ]
  })
}
export type MyListing = NonNullable<Awaited<ReturnType<typeof myListings>>>[number]

const text = (value: string | null | undefined) => value ?? ''
const number = (value: number | null | undefined) => (value == null ? '' : formatCop(value))
const yes = (value: boolean | null | undefined) => (value ? 'yes' : '')

export async function loadMyListing(db: TypedSupabaseClient, userId: string, id: string) {
  if (!UUID.test(id)) return { kind: 'missing' } as const
  const [asset, revision, listing, authorization, events, categories, slots, profile] =
    await Promise.all([
      db
        .from('assets')
        .select('id, reference_code, kind, category_code, availability, asset_categories(label)')
        .eq('id', id)
        .eq('owner_id', userId)
        .maybeSingle(),
      db
        .from('asset_revisions')
        .select(
          '*, machinery_specs(hours_used, operating_weight_kg, attachments, engine_model, net_power_kw), vehicle_specs(mileage_km, transmission, fuel, documents_up_to_date, drivetrain, engine_cc, color), revision_media(slot_id, position, asset_media(id, width, height, quality_flags)), revision_corrections(id, target_kind, target, message, resolved_at, created_at)',
        )
        .eq('asset_id', id)
        .order('revision_number', { ascending: false })
        .limit(1)
        .maybeSingle(),
      db
        .from('listings')
        .select('published_revision_id, status, slug')
        .eq('asset_id', id)
        .maybeSingle(),
      db
        .from('commercial_authorizations')
        .select('valid_until')
        .eq('asset_id', id)
        .eq('status', 'active')
        .maybeSingle(),
      db
        .from('moderation_events')
        .select('id, revision_id, action, message_to_owner, created_at')
        .eq('asset_id', id)
        .order('id', { ascending: false })
        .limit(30),
      db
        .from('asset_categories')
        .select('code, kind, label')
        .eq('active', true)
        .order('sort_order'),
      db
        .from('photo_slots')
        .select('id, kind, title, required, visibility, max_photos')
        .eq('active', true)
        .order('sort_order'),
      db.from('profiles').select('phone_e164').eq('id', userId).maybeSingle(),
    ])
  if (
    [asset, revision, listing, authorization, events, categories, slots, profile].some(
      (r) => r.error,
    )
  )
    return { kind: 'error' } as const
  const a = asset.data
  const r = revision.data
  if (!a || !r) return { kind: 'missing' } as const
  const m = r.machinery_specs[0]
  const v = r.vehicle_specs[0]
  const docs = v?.documents_up_to_date
  const values: OwnerValues = {
    category_code: a.category_code,
    brand: r.brand,
    model: r.model,
    year: r.year == null ? '' : String(r.year),
    location_department: text(r.location_department),
    location_city: text(r.location_city),
    transmission: text(v?.transmission),
    fuel: text(v?.fuel),
    documents_up_to_date: docs == null ? '' : docs ? 'yes' : 'no',
    operating_weight_kg: number(m?.operating_weight_kg),
    attachments: text(m?.attachments),
    engine_model: text(m?.engine_model),
    net_power_kw: number(m?.net_power_kw),
    drivetrain: text(v?.drivetrain),
    engine_cc: number(v?.engine_cc),
    color: text(v?.color),
    operating_state: text(r.operating_state),
    condition: text(r.condition),
    usage_unknown: yes(r.usage_unknown),
    hours_used: number(m?.hours_used),
    mileage_km: number(v?.mileage_km),
    maintenance: text(r.maintenance),
    known_defects: r.known_defects,
    no_known_defects: yes(r.no_known_defects),
    asking_price_cop: number(r.asking_price_cop),
    price_visibility: r.price_visibility,
    title: r.title,
    description: r.description,
    owner_note: r.owner_note,
  }
  const today = new Date().toISOString().slice(0, 10)
  const openCorrections = r.revision_corrections.filter((c) => !c.resolved_at).length
  return {
    kind: 'ok',
    asset: {
      id: a.id,
      reference: a.reference_code,
      kind: a.kind,
      category: a.asset_categories?.label ?? '',
    },
    revision: {
      id: r.id,
      number: r.revision_number,
      status: r.status,
      version: r.updated_at,
      submittedAt: r.submitted_at,
    },
    values,
    photos: [...r.revision_media]
      .sort((x, y) => x.position - y.position)
      .flatMap((p): OwnerPhoto[] =>
        p.asset_media
          ? [
              {
                id: p.asset_media.id,
                slotId: p.slot_id ?? '',
                width: p.asset_media.width ?? 1200,
                height: p.asset_media.height ?? 800,
                flags: toQualityFlags(p.asset_media.quality_flags),
              },
            ]
          : [],
      ),
    slots: (slots.data ?? [])
      .filter((s) => s.kind === a.kind)
      .map((s): OwnerSlot => ({
        id: s.id,
        title: s.title,
        required: s.required,
        isPrivate: s.visibility !== 'public',
        max: s.max_photos,
      })),
    corrections: [...r.revision_corrections]
      .sort((x, y) => x.created_at.localeCompare(y.created_at) || x.id.localeCompare(y.id))
      .map((c): Correction => ({
        id: c.id,
        kind: c.target_kind as Correction['kind'],
        target: c.target,
        message: c.message,
        resolved: c.resolved_at !== null,
      })),
    categories: (categories.data ?? []).filter((c) => c.kind === a.kind),
    events: events.data ?? [],
    hasPhone: Boolean(profile.data?.phone_e164),
    slug: listing.data?.slug ?? null,
    facts: {
      revisionStatus: r.status,
      availability: a.availability,
      listingStatus: listing.data?.status ?? null,
      latestIsPublished:
        listing.data?.status === 'published' && listing.data.published_revision_id === r.id,
      authorized: Boolean(
        authorization.data &&
        (!authorization.data.valid_until || authorization.data.valid_until >= today),
      ),
      openCorrections,
    } satisfies ListingFacts,
  } as const
}
export type LoadedListing = Extract<Awaited<ReturnType<typeof loadMyListing>>, { kind: 'ok' }>
