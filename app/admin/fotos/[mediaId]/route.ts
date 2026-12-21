import type { NextRequest } from 'next/server'
import { getStaffSession } from '@/server/auth/staff'
import { thumbnail } from '@/server/media/process-photo'

/** Private preview for the admin area: drafts never get a public or signed URL. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ mediaId: string }> },
) {
  const empty = (status: number) =>
    new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } })
  const session = await getStaffSession()
  if (!session) return empty(401)
  const { mediaId } = await params
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(mediaId)) return empty(404)
  const { data: media } = await session.db
    .from('asset_media')
    .select('bucket_id, object_path')
    .eq('id', mediaId)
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
