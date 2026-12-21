import 'server-only'
import { PUBLIC_BUCKET, PUBLIC_WIDTHS, publicVariantPath } from '@/domain/inventory/public-media'
import type { TypedSupabaseClient } from '@/lib/supabase/server'
import { publicVariants } from './process-photo'

/**
 * Private → public photos (RFC-004). Runs with the signed-in STAFF session: no privileged key.
 * Storage policies only accept variants of approved photos of an approved, commercially authorized
 * revision (migration 20261220130100). Every step can be repeated: an existing public file is
 * reused, and the listing is only published after all photos are ready.
 */
const CONCURRENCY = 3

async function inBatches<T>(items: readonly T[], work: (item: T) => Promise<boolean>) {
  for (let i = 0; i < items.length; i += CONCURRENCY) {
    const results = await Promise.all(items.slice(i, i + CONCURRENCY).map(work))
    if (results.includes(false)) return false
  }
  return true
}

export async function promoteRevisionPhotos(db: TypedSupabaseClient, revisionId: string) {
  const [selection, slots] = await Promise.all([
    db.from('revision_media').select('media_id, slot_id').eq('revision_id', revisionId),
    db.from('photo_slots').select('id, visibility'),
  ])
  if (selection.error || slots.error) return false
  const internal = new Set(slots.data.filter((s) => s.visibility !== 'public').map((s) => s.id))
  const ids = selection.data
    .filter((m) => !m.slot_id || !internal.has(m.slot_id))
    .map((m) => m.media_id)
  if (ids.length === 0) return true
  const pending = await db
    .from('asset_media')
    .select('id, asset_id, bucket_id, object_path')
    .in('id', ids)
    .is('public_object_path', null)
    .like('mime_type', 'image/%')
  if (pending.error) return false

  return inBatches(pending.data, async (photo) => {
    const file = await db.storage.from(photo.bucket_id).download(photo.object_path)
    if (file.error) return false
    let variants
    try {
      variants = await publicVariants(Buffer.from(await file.data.arrayBuffer()))
    } catch {
      return false
    }
    const uploads = await Promise.all(
      variants.map(({ width, data }) =>
        db.storage
          .from(PUBLIC_BUCKET)
          .upload(publicVariantPath(photo.asset_id, photo.id, width), data, {
            contentType: 'image/webp',
            cacheControl: '3600',
            upsert: false,
          }),
      ),
    )
    // Already there from an interrupted attempt: same photo id, same content.
    if (uploads.some((u) => u.error && !/exists|duplicate/i.test(u.error.message))) return false
    return !(await db.rpc('mark_media_promoted', { p_media_id: photo.id })).error
  })
}

/** Deletes public files that no published listing uses. Safe to run at any time. */
export async function removeStalePublicPhotos(db: TypedSupabaseClient, assetId: string) {
  const stale = await db.rpc('stale_public_media', { p_asset_id: assetId })
  if (stale.error) return false
  return inBatches(stale.data, async ({ media_id }) => {
    const { error } = await db.storage
      .from(PUBLIC_BUCKET)
      .remove(PUBLIC_WIDTHS.map((w) => publicVariantPath(assetId, media_id, w)))
    if (error) return false
    return !(await db.rpc('clear_media_promotion', { p_media_id: media_id })).error
  })
}
