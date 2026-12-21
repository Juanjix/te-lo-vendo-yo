'use server'

import { revalidatePath } from 'next/cache'
import { sanitizeParagraphs } from '@/domain/inventory/draft-form'
import { commerceError } from '@/domain/commerce/labels'
import { UUID } from '@/domain/commerce/queries'
import { classifyWorkflowError } from '@/domain/workflow/errors'
import { isRejection, UNCONFIRMED_SAFE } from '@/domain/workflow/outcome'
import type { ActionState } from '@/features/inventory/actions'
import { getStaffSession, staffDenial } from '@/server/auth/staff'

const STATUSES = {
  contacted: 'Quedó como contactada.',
  archived: 'Quedó archivada.',
  new: 'Volvió a la bandeja.',
} as const

const failure = (error: { code?: string | null; details?: string | null }): ActionState =>
  isRejection(error)
    ? {
        ok: false,
        message: commerceError(error)?.message ?? classifyWorkflowError(error).message,
        ...(error.details === 'key_reused' ? { spentKey: true } : {}),
      }
    : { ok: false, message: UNCONFIRMED_SAFE, unconfirmed: true }

/** Follow-up of one inquiry. The database checks the staff role and the transition. */
export async function updateLead(_previous: ActionState, form: FormData): Promise<ActionState> {
  const session = await getStaffSession()
  if (!session) return { ok: false, message: await staffDenial() }
  const id = String(form.get('lead') ?? '')
  const intent = String(form.get('do') ?? '')
  const key = String(form.get('key') ?? '')
  if (intent === 'note') {
    const note = sanitizeParagraphs(String(form.get('note') ?? ''), 1000)
    if (note.length < 2)
      return { ok: false, message: 'Escribí la nota.', errors: { note: 'Está vacía.' } }
    const { error } = await session.db.rpc('add_lead_note', {
      p_lead_id: id,
      p_note: note,
      ...(UUID.test(key) ? { p_idempotency_key: key } : {}),
    })
    if (error) return failure(error)
    revalidatePath(`/admin/consultas/${id}`)
    return { ok: true, message: 'Nota guardada.' }
  }
  if (!Object.hasOwn(STATUSES, intent)) return { ok: false, message: 'Pedido no válido.' }
  const status = intent as keyof typeof STATUSES
  const { error } = await session.db.rpc('set_lead_status', { p_lead_id: id, p_status: status })
  if (error) return failure(error)
  revalidatePath(`/admin/consultas/${id}`)
  return { ok: true, message: STATUSES[status] }
}
