import type { NextRequest } from 'next/server'
import { getOwnerSession } from '@/server/auth/owner'
import { thumbnail } from '@/server/media/process-photo'
import { UUID } from '@/server/media/upload-request'

/** Private preview for its owner: RLS answers «not found» for anybody else's photo. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ mediaId: string }> },
) {
  const empty = (status: number) =>
    new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } })
  const session = await getOwnerSession()
  if (!session) return empty(401)
  const { mediaId } = await params
  if (!UUID.test(mediaId)) return empty(404)
  const { data: media } = await session.db
    .from('asset_media')
    .select('bucket_id, object_path, assets!inner(owner_id)')
    .eq('id', mediaId)
    .eq('assets.owner_id', session.userId)
    .maybeSingle()
  if (!media) return empty(404)
  const file = await session.db.storage.from(media.bucket_id).download(media.object_path)
  if (file.error) return empty(404)
  try {
    const large = request.nextUrl.searchParams.get('t') === 'g'
    const image = await thumbnail(Buffer.from(await file.data.arrayBuffer()), large ? 1200 : 480)
    return new Response(new Uint8Array(image), {
      headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=600' },
    })
  } catch {
    return empty(422)
  }
}
