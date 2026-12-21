import 'server-only'
import type { TypedSupabaseClient } from '@/lib/supabase/server'
import { promoteRevisionPhotos, removeStalePublicPhotos } from './promotion'

type DbError = { code?: string | null; details?: string | null }

/**
 * Publishes an approved version: check → prepare public photos → publish → clean up.
 * `publish_revision` is the only step that makes a listing visible, and it is atomic. Whatever the
 * outcome, the clean-up then removes every public copy that no published listing uses, so a
 * failure leaves nothing behind and a lost answer to a successful publication loses nothing.
 */
export async function publishRevision(
  db: TypedSupabaseClient,
  assetId: string,
  revisionId: string,
): Promise<{ readonly error: DbError | null; readonly cleaned: boolean }> {
  // Checked here first so that no photo is copied unless the publication can succeed.
  const [asset, authorization, revision, latest] = await Promise.all([
    db.from('assets').select('availability').eq('id', assetId).maybeSingle(),
    db
      .from('commercial_authorizations')
      .select('id')
      .eq('asset_id', assetId)
      .eq('status', 'active')
      .or(`valid_until.is.null,valid_until.gte.${new Date().toISOString().slice(0, 10)}`)
      .maybeSingle(),
    db
      .from('asset_revisions')
      .select('status')
      .eq('id', revisionId)
      .eq('asset_id', assetId)
      .maybeSingle(),
    db
      .from('asset_revisions')
      .select('id')
      .eq('asset_id', assetId)
      .eq('status', 'approved')
      .order('revision_number', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ])
  // An old tab must not bring back a previous version.
  if (revision.data?.status !== 'approved' || latest.data?.id !== revisionId)
    return { error: { code: 'TLV02' }, cleaned: true }
  if (!authorization.data || !['available', 'reserved'].includes(asset.data?.availability ?? ''))
    return { error: { code: 'TLV04' }, cleaned: true }

  const prepared = await promoteRevisionPhotos(db, revisionId).catch(() => false)
  const error: DbError | null = prepared
    ? (await db.rpc('publish_revision', { p_revision_id: revisionId })).error
    : { code: 'TLV05' }
  return { error, cleaned: await removeStalePublicPhotos(db, assetId) }
}
