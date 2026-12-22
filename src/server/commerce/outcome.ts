import 'server-only'
import { refresh } from 'next/cache'
import { commerceError } from '@/domain/commerce/labels'
import { classifyWorkflowError } from '@/domain/workflow/errors'
import { isRejection, UNCONFIRMED_SAFE } from '@/domain/workflow/outcome'
import type { ActionState } from '@/features/inventory/actions'

/** How the commercial actions answer (RFC-006, docs/architecture/commercial-consistency.md). */
export type Errors = Record<string, string>
export const invalid = (errors: Errors): ActionState => ({
  ok: false,
  message: 'Revisá los datos marcados.',
  errors,
})

export type DbError = { code?: string | null; details?: string | null }
/** No answer from the database is not a no: the page is read again, so the person can see. */
export function failed(error: DbError): ActionState {
  if (isRejection(error))
    return {
      ok: false,
      message: classifyWorkflowError(error).message,
      ...commerceError(error),
      ...(error.details === 'key_reused' ? { spentKey: true } : {}),
    }
  refresh()
  return { ok: false, message: UNCONFIRMED_SAFE, unconfirmed: true }
}
