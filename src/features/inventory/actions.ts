'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { parseAssetDraft } from '@/domain/inventory/draft-form'
import { missingFieldErrors } from '@/domain/inventory/labels'
import { parseCorrections } from '@/domain/listing/corrections'
import { sanitizeText } from '@/domain/validation/text'
import { commerceError } from '@/domain/commerce/labels'
import { classifyWorkflowError } from '@/domain/workflow/errors'
import { isRejection, UNCONFIRMED } from '@/domain/workflow/outcome'
import type { Json } from '@/lib/supabase/database.types'
import type { TypedSupabaseClient } from '@/lib/supabase/server'
import { getStaffSession, staffDenial } from '@/server/auth/staff'
import { removeStalePublicPhotos } from '@/server/media/promotion'
import { publishRevision } from '@/server/media/publication'

/**
 * Inventory actions. Each one re-checks the staff session, and the database functions check it
 * again: these actions add Spanish messages and ordering, never authority.
 */
export interface ActionState {
  readonly ok: boolean
  readonly message: string
  readonly errors?: Readonly<Record<string, string>>
  /** updated_at of the draft after saving (optimistic concurrency). */
  readonly version?: string
  /** Nobody answered: it may or may not be saved. */
  readonly unconfirmed?: boolean
  /** The key of the form belongs to an earlier attempt that was saved: the next one needs another. */
  readonly spentKey?: boolean
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

type DbError = { code?: string | null; details?: string | null }
const failure = (error: DbError): ActionState =>
  isRejection(error)
    ? {
        ok: false,
        message: commerceError(error)?.message ?? classifyWorkflowError(error).message,
      }
    : { ok: false, message: UNCONFIRMED, unconfirmed: true }
const value = (form: FormData, key: string) => {
  const entry = form.get(key)
  return typeof entry === 'string' ? entry : ''
}
const refresh = (assetId: string) => {
  revalidatePath(`/admin/inventario/${assetId}`)
}

export async function createAsset(_prev: ActionState, form: FormData): Promise<ActionState> {
  const session = await getStaffSession()
  if (!session) return { ok: false, message: await staffDenial() }
  const title = sanitizeText(value(form, 'title'), 121)
  const category = value(form, 'category')
  const errors: Record<string, string> = {}
  if (title.length < 5 || title.length > 120) errors.title = 'Escribí un título de 5 a 120 letras.'
  const { data: found } = await session.db
    .from('asset_categories')
    .select('kind')
    .eq('code', category)
    .eq('active', true)
    .maybeSingle()
  if (!found) errors.category = 'Elegí una categoría.'
  if (!found || errors.title) {
    return { ok: false, message: 'Revisá los campos marcados.', errors }
  }
  const created = await session.db.rpc('create_managed_asset', {
    p_kind: found.kind,
    p_category_code: category,
    p_title: title,
  })
  if (created.error) return failure(created.error)
  redirect(`/admin/inventario/${created.data}`)
}

/** Saves the draft; with intent=submit it also sends it to review. */
export async function saveDraft(_prev: ActionState, form: FormData): Promise<ActionState> {
  const session = await getStaffSession()
  if (!session) return { ok: false, message: await staffDenial() }
  const revisionId = value(form, 'revision_id')
  const assetId = value(form, 'asset_id')
  const version = value(form, 'version')
  if (!UUID.test(revisionId) || !UUID.test(assetId)) return failure({ code: 'P0002' })
  const kind = value(form, 'kind') === 'machinery' ? 'machinery' : 'vehicle'
  const parsed = parseAssetDraft(
    kind,
    Object.fromEntries([...form].filter((e): e is [string, string] => typeof e[1] === 'string')),
  )
  if (!parsed.ok) {
    return {
      ok: false,
      message: 'No guardamos los cambios: revisá los campos marcados.',
      errors: parsed.errors,
      version,
    }
  }
  const saved = await session.db.rpc('save_managed_draft', {
    p_revision_id: revisionId,
    p_expected_version: version,
    p_content: { ...parsed.content } as Json,
  })
  if (saved.error) return { ...failure(saved.error), version }

  if (value(form, 'intent') === 'submit') {
    const submitted = await session.db.rpc('submit_revision', { p_revision_id: revisionId })
    if (submitted.error) {
      refresh(assetId)
      return {
        ok: false,
        message:
          submitted.error.code === 'TLV03'
            ? 'Guardamos el borrador, pero falta completar algunos datos para enviarlo.'
            : failure(submitted.error).message,
        errors: missingFieldErrors(submitted.error.details),
        version: saved.data,
      }
    }
    refresh(assetId)
    return { ok: true, message: 'Enviamos la versión a revisión.', version: saved.data }
  }
  refresh(assetId)
  return { ok: true, message: 'Borrador guardado.', version: saved.data }
}

async function publish(
  db: TypedSupabaseClient,
  assetId: string,
  revisionId: string,
): Promise<ActionState> {
  const { error, cleaned } = await publishRevision(db, assetId, revisionId)
  const pending = 'copias públicas por borrar: usá «Limpiar fotos retiradas».'
  if (error) {
    const { message } = failure(error)
    return { ok: false, message: cleaned ? message : `${message} Quedaron ${pending}` }
  }
  return {
    ok: true,
    message: cleaned ? 'Publicado. Ya se ve en el catálogo.' : `Publicado. Quedaron ${pending}`,
  }
}

/** Every workflow button. `do` names the transition; the database decides if it is allowed. */
export async function runWorkflow(_prev: ActionState, form: FormData): Promise<ActionState> {
  const session = await getStaffSession()
  if (!session) return { ok: false, message: await staffDenial() }
  const { db } = session
  const assetId = value(form, 'asset_id')
  const revisionId = value(form, 'revision_id')
  if (!UUID.test(assetId) || !UUID.test(revisionId)) return failure({ code: 'P0002' })
  const message = value(form, 'message').trim().slice(0, 2000)

  const run = async (
    call: PromiseLike<{ error: DbError | null }>,
    done: string,
  ): Promise<ActionState> => {
    const { error } = await call
    return error ? failure(error) : { ok: true, message: done }
  }
  /** Withdrawing also deletes the public copies of the photos. */
  const withdraw = async (call: PromiseLike<{ error: DbError | null }>, done: string) => {
    const result = await run(call, done)
    if (!result.ok || (await removeStalePublicPhotos(db, assetId))) return result
    return {
      ok: true,
      message: `${done} Faltó borrar algunas fotos públicas: usá «Limpiar fotos retiradas».`,
    }
  }

  let result: ActionState
  switch (value(form, 'do')) {
    case 'approve':
      result = await run(
        db.rpc('approve_revision', { p_revision_id: revisionId }),
        'Versión aprobada. Todavía no es pública.',
      )
      break
    case 'request-changes':
    case 'reject': {
      if (!message) {
        return { ok: false, message: 'Escribí el motivo.', errors: { message: 'Falta el motivo.' } }
      }
      const args = { p_revision_id: revisionId, p_message_to_owner: message }
      result =
        value(form, 'do') === 'reject'
          ? await run(db.rpc('reject_revision', args), 'Versión rechazada.')
          : await run(db.rpc('request_revision_changes', args), 'Pediste correcciones.')
      break
    }
    case 'authorize': {
      const reference = sanitizeText(value(form, 'agreement_reference'), 121)
      const until = value(form, 'valid_until')
      const errors: Record<string, string> = {}
      if (!reference || reference.length > 120)
        errors.agreement_reference = 'Escribí la referencia del acuerdo firmado.'
      if (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)) errors.valid_until = 'La fecha no es válida.'
      if (Object.keys(errors).length)
        return { ok: false, message: 'Revisá los campos marcados.', errors }
      result = await run(
        db.rpc('record_commercial_authorization', {
          p_asset_id: assetId,
          p_agreement_reference: reference,
          ...(until ? { p_valid_until: until } : {}),
        }),
        'Autorización comercial registrada.',
      )
      break
    }
    case 'revoke-authorization':
      result = await withdraw(
        db.rpc('revoke_commercial_authorization', { p_asset_id: assetId }),
        'Autorización revocada. Si estaba publicado, ya no se ve.',
      )
      break
    case 'publish':
      result = await publish(db, assetId, revisionId)
      break
    case 'withdraw':
      result = await withdraw(
        db.rpc('withdraw_listing', { p_asset_id: assetId }),
        'Publicación retirada.',
      )
      break
    case 'clean-photos':
      result = (await removeStalePublicPhotos(db, assetId))
        ? { ok: true, message: 'No quedan fotos retiradas en línea.' }
        : { ok: false, message: 'Todavía quedan fotos por borrar. Probá de nuevo.' }
      break
    case 'new-version':
      result = await run(
        db.rpc('create_revision_from_latest', { p_asset_id: assetId }),
        'Abrimos una versión nueva. Lo publicado no cambia hasta que la publiques.',
      )
      break
    case 'available':
    case 'reserved':
    case 'withdrawn': {
      const availability = value(form, 'do') as 'available' | 'reserved' | 'withdrawn'
      const call = db.rpc('set_asset_availability', {
        p_asset_id: assetId,
        p_availability: availability,
      })
      result =
        availability === 'withdrawn'
          ? await withdraw(call, 'Activo archivado.')
          : await run(call, 'Disponibilidad actualizada.')
      break
    }
    default:
      return failure({ code: '22P02' })
  }
  refresh(assetId)
  return result
}

/** Corrections point at a field or a photo, so the owner can go straight to each one. */
export async function requestCorrections(_prev: ActionState, form: FormData): Promise<ActionState> {
  const session = await getStaffSession()
  if (!session) return { ok: false, message: await staffDenial() }
  const assetId = value(form, 'asset_id')
  const revisionId = value(form, 'revision_id')
  if (!UUID.test(assetId) || !UUID.test(revisionId)) return failure({ code: 'P0002' })
  const parsed = parseCorrections(
    form.getAll('target').map(String),
    form.getAll('correction').map(String),
  )
  if (!parsed.ok) return { ok: false, message: parsed.message }
  const { error } = await session.db.rpc('request_listing_corrections', {
    p_revision_id: revisionId,
    p_items: parsed.items as unknown as Json,
    p_message: value(form, 'message').trim().slice(0, 2000),
    p_internal_note: value(form, 'internal_note').trim().slice(0, 2000),
  })
  if (error) return failure(error)
  refresh(assetId)
  return { ok: true, message: 'Enviamos las correcciones al propietario.' }
}

export async function arrangePhotos(
  assetId: string,
  revisionId: string,
  photos: readonly { id: string; slotId: string }[],
): Promise<ActionState> {
  const session = await getStaffSession()
  if (!session) return { ok: false, message: await staffDenial() }
  if (!Array.isArray(photos) || photos.length > 100) return failure({ code: '22P02' })
  const { error } = await session.db.rpc('arrange_managed_media', {
    p_revision_id: revisionId,
    p_media_ids: photos.map((p) => String(p.id)),
    p_slot_ids: photos.map((p) => String(p.slotId)),
  })
  if (error) return failure(error)
  refresh(assetId)
  return { ok: true, message: 'Orden guardado.' }
}

export async function removePhoto(
  assetId: string,
  revisionId: string,
  mediaId: string,
): Promise<ActionState> {
  const session = await getStaffSession()
  if (!session) return { ok: false, message: await staffDenial() }
  const { data: media } = await session.db
    .from('asset_media')
    .select('object_path')
    .eq('id', mediaId)
    .maybeSingle()
  const { error } = await session.db.rpc('detach_managed_media', {
    p_revision_id: revisionId,
    p_media_id: mediaId,
  })
  if (error) return failure(error)
  // The Storage policy refuses while another version still uses the file.
  if (media) await session.db.storage.from('asset-drafts').remove([media.object_path])
  refresh(assetId)
  return { ok: true, message: 'Foto quitada.' }
}
