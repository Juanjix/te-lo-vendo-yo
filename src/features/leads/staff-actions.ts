'use server'

import { revalidatePath } from 'next/cache'
import { sanitizeParagraphs } from '@/domain/inventory/draft-form'
import { commerceError } from '@/domain/commerce/labels'
import { classifyWorkflowError } from '@/domain/workflow/errors'
import type { ActionState } from '@/features/inventory/actions'
import { getStaffSession } from '@/server/auth/staff'

const STATUSES = {
  contacted: 'Quedó como contactada.',
  archived: 'Quedó archivada.',
  new: 'Volvió a la bandeja.',
} as const

/** Follow-up of one inquiry. The database checks the staff role and the transition. */
export async function updateLead(_previous: ActionState, form: FormData): Promise<ActionState> {
  const session = await getStaffSession()
  if (!session) return { ok: false, message: 'Tu sesión terminó. Volvé a ingresar.' }
  const id = String(form.get('lead') ?? '')
  const intent = String(form.get('do') ?? '')
  if (intent === 'note') {
    const note = sanitizeParagraphs(String(form.get('note') ?? ''), 1000)
    if (note.length < 2)
      return { ok: false, message: 'Escribí la nota.', errors: { note: 'Está vacía.' } }
    const { error } = await session.db.rpc('add_lead_note', { p_lead_id: id, p_note: note })
    if (error)
      return {
        ok: false,
        message: commerceError(error)?.message ?? classifyWorkflowError(error).message,
      }
    revalidatePath(`/admin/consultas/${id}`)
    return { ok: true, message: 'Nota guardada.' }
  }
  if (!Object.hasOwn(STATUSES, intent)) return { ok: false, message: 'Pedido no válido.' }
  const status = intent as keyof typeof STATUSES
  const { error } = await session.db.rpc('set_lead_status', { p_lead_id: id, p_status: status })
  if (error)
    return {
      ok: false,
      message: commerceError(error)?.message ?? classifyWorkflowError(error).message,
    }
  revalidatePath(`/admin/consultas/${id}`)
  return { ok: true, message: STATUSES[status] }
}
