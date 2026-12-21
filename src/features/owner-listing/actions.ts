'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { LISTING_DECLARATION } from '@/config/consents'
import { classifyWorkflowError } from '@/domain/workflow/errors'
import { getOwnerSession } from '@/server/auth/owner'

/** Owner actions. The database functions check ownership, state and content again. */
export interface OwnerResult {
  readonly ok: boolean
  readonly message: string
  /** Keys of what is missing (TLV03), as the database reports them. */
  readonly missing?: readonly string[]
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const EXPIRED: OwnerResult = {
  ok: false,
  message: 'Tu sesión terminó. Ingresá de nuevo: lo guardado sigue en tu cuenta.',
}
const fail = (error: { code?: string | null; details?: string | null }): OwnerResult => {
  const { kind, message } = classifyWorkflowError(error)
  return {
    ok: false,
    message:
      kind === 'stale'
        ? 'La publicación cambió en otra pestaña o en otro teléfono. Actualizá la página y revisala antes de enviar.'
        : message,
    ...(kind === 'incomplete' ? { missing: (error.details ?? '').split(',').filter(Boolean) } : {}),
  }
}
const path = (assetId: string) => `/cuenta/publicaciones/${assetId}`

export async function startListing(_previous: OwnerResult, form: FormData): Promise<OwnerResult> {
  const session = await getOwnerSession()
  if (!session) return EXPIRED
  const [kind, category] = String(form.get('category') ?? '').split(':')
  if ((kind !== 'machinery' && kind !== 'vehicle') || !category)
    return { ok: false, message: 'Elegí qué tipo de activo vendés.' }
  const key = String(form.get('key') ?? '')
  const { data, error } = await session.db.rpc('start_owner_listing', {
    p_client_key: UUID.test(key) ? key : crypto.randomUUID(),
    p_kind: kind,
    p_category_code: category,
  })
  if (error) {
    if (error.code === 'TLV07')
      return {
        ok: false,
        message: 'Tenés muchas publicaciones sin terminar. Completá o descartá alguna primero.',
      }
    return fail(error)
  }
  redirect(path(data))
}

export async function submitListing(
  assetId: string,
  revisionId: string,
  version: string,
  declared: boolean,
): Promise<OwnerResult> {
  const session = await getOwnerSession()
  if (!session) return EXPIRED
  if (!declared) return { ok: false, message: 'Marcá la declaración para enviarla.' }
  const { data: profile } = await session.db
    .from('profiles')
    .select('phone_e164')
    .eq('id', session.userId)
    .maybeSingle()
  if (!profile?.phone_e164)
    return { ok: false, message: 'Agregá tu celular en «Mis datos» para que podamos contactarte.' }
  const { error } = await session.db.rpc('submit_owner_listing', {
    p_revision_id: String(revisionId),
    p_expected_version: String(version),
    p_declaration_version: LISTING_DECLARATION.version,
  })
  if (error) return fail(error)
  revalidatePath(path(assetId))
  redirect(`${path(assetId)}?enviada=1`)
}

export async function removeOwnerPhoto(revisionId: string, mediaId: string): Promise<OwnerResult> {
  const session = await getOwnerSession()
  if (!session) return EXPIRED
  const { data: media } = await session.db
    .from('asset_media')
    .select('object_path')
    .eq('id', String(mediaId))
    .maybeSingle()
  const { error } = await session.db.rpc('detach_owner_media', {
    p_revision_id: String(revisionId),
    p_media_id: String(mediaId),
  })
  if (error) return fail(error)
  // The Storage policy refuses while another version still uses the file.
  if (media) await session.db.storage.from('asset-drafts').remove([media.object_path])
  return { ok: true, message: 'Foto quitada.' }
}

export async function resolveCorrection(id: string, resolved: boolean): Promise<OwnerResult> {
  const session = await getOwnerSession()
  if (!session) return EXPIRED
  const { error } = await session.db.rpc('set_correction_resolved', {
    p_correction_id: String(id),
    p_resolved: resolved === true,
  })
  return error ? fail(error) : { ok: true, message: '' }
}

/** Measures where people stop. Failing here never interrupts the form. */
export async function completeStep(revisionId: string, step: string): Promise<void> {
  const session = await getOwnerSession()
  await session?.db.rpc('complete_listing_step', {
    p_revision_id: String(revisionId),
    p_step: String(step),
  })
}

export async function discardDraft(_previous: OwnerResult, form: FormData): Promise<OwnerResult> {
  const session = await getOwnerSession()
  if (!session) return EXPIRED
  const { db, userId } = session
  const assetId = String(form.get('asset') ?? '')
  const revisionId = String(form.get('revision') ?? '')
  if (!UUID.test(assetId) || !UUID.test(revisionId)) return fail({ code: 'P0002' })
  const { error } = await db.rpc('discard_owner_draft', { p_revision_id: revisionId })
  if (error) return fail(error)
  // Files go after the rows: the policy only lets go of files nothing refers to.
  const { data: slots } = await db.from('photo_slots').select('id')
  const bucket = db.storage.from('asset-drafts')
  const folder = `${userId}/${assetId}/${revisionId}`
  const files = await Promise.all(
    (slots ?? []).map(async ({ id }) =>
      ((await bucket.list(`${folder}/${id}`)).data ?? []).map((f) => `${folder}/${id}/${f.name}`),
    ),
  )
  if (files.flat().length) await bucket.remove(files.flat())
  revalidatePath('/cuenta')
  redirect('/cuenta?descartada=1')
}

export async function newVersion(_previous: OwnerResult, form: FormData): Promise<OwnerResult> {
  const session = await getOwnerSession()
  if (!session) return EXPIRED
  const assetId = String(form.get('asset') ?? '')
  if (!UUID.test(assetId)) return fail({ code: 'P0002' })
  const { error } = await session.db.rpc('create_revision_from_latest', { p_asset_id: assetId })
  if (error) return fail(error)
  revalidatePath(path(assetId))
  redirect(path(assetId))
}
