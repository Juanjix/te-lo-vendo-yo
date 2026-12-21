import { randomUUID } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { classifyWorkflowError } from '@/domain/workflow/errors'
import { getStaffSession } from '@/server/auth/staff'
import { MAX_UPLOAD_BYTES, processPhoto } from '@/server/media/process-photo'
import { isSameOrigin, readBody, reject, UUID } from '@/server/media/upload-request'

export const maxDuration = 60

/**
 * Photo upload of an open draft (raw image bytes). Order: session → same origin → size → decode and
 * re-encode → private storage → row. A failure after storage removes the orphan file.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getStaffSession()
  if (!session) return reject(401, 'Tu sesión terminó. Volvé a ingresar.')
  if (!isSameOrigin(request)) return reject(403, 'Pedido no permitido.')

  const { id: assetId } = await params
  const query = request.nextUrl.searchParams
  const revisionId = query.get('version') ?? ''
  const replace = query.get('reemplaza')
  if (!UUID.test(assetId) || !UUID.test(revisionId) || (replace && !UUID.test(replace)))
    return reject(400, 'Pedido no válido.')

  const body = await readBody(request, MAX_UPLOAD_BYTES)
  if (!body) return reject(413, 'La foto pesa más de 4 MB.')
  const photo = await processPhoto(body)
  if (!photo.ok) return reject(422, photo.message)

  const { db } = session
  const previous = replace
    ? (await db.from('asset_media').select('object_path').eq('id', replace).maybeSingle()).data
    : null
  const path = `staff/${assetId}/${revisionId}/photos/${randomUUID()}.webp`
  const bucket = db.storage.from('asset-drafts')
  const upload = await bucket.upload(path, photo.data, { contentType: 'image/webp', upsert: false })
  if (upload.error) return reject(409, 'No pudimos guardar la foto en esta versión.')
  const attached = await db.rpc('attach_managed_media', {
    p_revision_id: revisionId,
    p_object_path: path,
    p_byte_size: photo.data.byteLength,
    p_width: photo.width,
    p_height: photo.height,
    ...(replace ? { p_replace_media_id: replace } : {}),
  })
  if (attached.error) {
    await bucket.remove([path])
    return reject(409, classifyWorkflowError(attached.error).message)
  }
  if (previous) await bucket.remove([previous.object_path]) // refused while another version uses it
  return NextResponse.json({ id: attached.data }, { status: 201 })
}
