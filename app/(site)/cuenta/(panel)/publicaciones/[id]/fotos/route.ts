import { NextResponse, type NextRequest } from 'next/server'
import { classifyWorkflowError } from '@/domain/workflow/errors'
import { getOwnerSession } from '@/server/auth/owner'
import { MAX_UPLOAD_BYTES, observePhoto, processPhoto } from '@/server/media/process-photo'
import { isSameOrigin, readBody, reject, UUID } from '@/server/media/upload-request'

export const maxDuration = 60

/**
 * Photo of one step of the guide (raw image bytes). Order: session → same origin → size → decode and
 * re-encode (drops EXIF and GPS) → observations → private storage → row. `carga` is chosen by the
 * browser: repeating an upload whose answer was lost gives the same photo, not a second one.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getOwnerSession()
  if (!session) return reject(401, 'Tu sesión terminó. Ingresá de nuevo y seguí donde estabas.')
  if (!isSameOrigin(request)) return reject(403, 'Pedido no permitido.')

  const { id: assetId } = await params
  const query = request.nextUrl.searchParams
  const revisionId = query.get('version') ?? ''
  const slot = query.get('toma') ?? ''
  const uploadId = query.get('carga') ?? ''
  const replace = query.get('reemplaza')
  if (
    ![assetId, revisionId, uploadId, ...(replace ? [replace] : [])].every((v) => UUID.test(v)) ||
    !/^(machinery|vehicle)\.[a-z0-9-]{2,40}$/.test(slot)
  )
    return reject(400, 'Pedido no válido.')

  const body = await readBody(request, MAX_UPLOAD_BYTES)
  if (!body) return reject(413, 'La foto pesa más de 4 MB.')
  const photo = await processPhoto(body)
  if (!photo.ok) return reject(422, photo.message)

  const { db, userId } = session
  const { data: current } = await db
    .from('revision_media')
    .select('media_id, asset_media(object_path, perceptual_hash)')
    .eq('revision_id', revisionId)
  const previous = current?.find((m) => m.media_id === replace)?.asset_media
  const { hash, flags } = await observePhoto(
    photo,
    (current ?? [])
      .filter((m) => m.media_id !== replace && !m.asset_media?.object_path.includes(uploadId))
      .map((m) => m.asset_media?.perceptual_hash ?? null),
  )

  const path = `${userId}/${assetId}/${revisionId}/${slot}/${uploadId}.webp`
  const bucket = db.storage.from('asset-drafts')
  const upload = await bucket.upload(path, photo.data, { contentType: 'image/webp', upsert: false })
  // «Already exists» is the retry of an upload that did arrive: the database resolves it.
  const repeated = upload.error && /exist|duplicate/i.test(upload.error.message)
  if (upload.error && !repeated)
    return reject(409, 'No pudimos guardar la foto en esta publicación. Actualizá la página.')
  const attached = await db.rpc('attach_owner_media', {
    p_revision_id: revisionId,
    p_slot_id: slot,
    p_object_path: path,
    p_byte_size: photo.data.byteLength,
    p_width: photo.width,
    p_height: photo.height,
    p_hash: hash,
    p_flags: flags,
    ...(replace ? { p_replace_media_id: replace } : {}),
  })
  if (attached.error) {
    await bucket.remove([path]) // refused by the policy if a photo uses it
    return reject(409, classifyWorkflowError(attached.error).message)
  }
  if (previous) await bucket.remove([previous.object_path]) // refused while another version uses it
  return NextResponse.json(
    { id: attached.data, width: photo.width, height: photo.height, flags },
    { status: 201 },
  )
}
