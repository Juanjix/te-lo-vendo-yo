import 'server-only'
import { PUBLIC_BUCKET, publicVariantPath } from '@/domain/inventory/public-media'
import type { TypedSupabaseClient } from '@/lib/supabase/server'
import { publicVariants } from './process-photo'

/**
 * Private → public photos (RFC-004). Runs with the signed-in STAFF session: no privileged key.
 * Storage policies only accept variants of approved photos of an approved, commercially authorized
 * revision (migration 20261220130100). Every step can be repeated: an existing public file is
 * reused, and the listing is only published after all photos are ready. If the publication does
 * not happen, the caller removes what was prepared (removeStalePublicPhotos).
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

/**
 * Deletes public files that no published listing uses: withdrawn, expired, dropped in a newer
 * version, or left by a publication that failed or was interrupted. Safe to repeat and to run at
 * the same time as a publication: each photo is claimed first, the database refuses to release a
 * live one, and a publication that loses its photos fails instead of showing them broken.
 *
 * Without `assetId` it sweeps the whole bucket, leaving alone files younger than ten minutes
 * (longer than any publication can run).
 */
export async function removeStalePublicPhotos(db: TypedSupabaseClient, assetId?: string) {
  const find = () =>
    db.rpc('stale_public_files', assetId ? { p_asset_id: assetId } : { p_min_age: '10 minutes' })
  try {
    const stale = await find()
    if (stale.error) return false
    if (stale.data.length === 0) return true
    const mediaIds = [...new Set(stale.data.flatMap((f) => f.media_id ?? []))]
    const claimed = new Set<string>()
    await inBatches(mediaIds, async (id) => {
      if (!(await db.rpc('clear_media_promotion', { p_media_id: id })).error) claimed.add(id)
      return true
    })
    const files = stale.data
      .filter((f) => f.object_name && (!f.media_id || claimed.has(f.media_id)))
      .map((f) => f.object_name)
    if (files.length) await db.storage.from(PUBLIC_BUCKET).remove(files)
    // Storage omits what it refused to delete, so look again instead of trusting the answer.
    const left = await find()
    return !left.error && left.data.length === 0
  } catch {
    return false
  }
}
