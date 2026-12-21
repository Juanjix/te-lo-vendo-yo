import { NextResponse, type NextRequest } from 'next/server'
import { parseOwnerPatch } from '@/domain/listing/owner-draft'
import { classifyWorkflowError } from '@/domain/workflow/errors'
import type { Json } from '@/lib/supabase/database.types'
import { getOwnerSession } from '@/server/auth/owner'
import { isSameOrigin, readBody, reject, UUID } from '@/server/media/upload-request'

/**
 * Autosave of the guided form. A route handler instead of a Server Action because the browser needs
 * a time limit, retries and a last save while the page closes (keepalive). Answers 200 only after
 * the database committed: the form says «Guardado» with nothing less.
 */
export async function POST(request: NextRequest) {
  const session = await getOwnerSession()
  if (!session) return reject(401, 'Tu sesión terminó.', 'session')
  if (!isSameOrigin(request)) return reject(403, 'Pedido no permitido.')
  const body = await readBody(request, 32 * 1024)
  let input: { revision?: unknown; version?: unknown; kind?: unknown; values?: unknown }
  try {
    input = JSON.parse(body?.toString('utf8') ?? '') as typeof input
  } catch {
    return reject(400, 'Pedido no válido.')
  }
  const { revision, version, kind, values } = input ?? {}
  if (
    typeof revision !== 'string' ||
    !UUID.test(revision) ||
    typeof version !== 'string' ||
    Number.isNaN(Date.parse(version)) ||
    (kind !== 'machinery' && kind !== 'vehicle') ||
    typeof values !== 'object' ||
    values === null
  )
    return reject(400, 'Pedido no válido.')

  const { patch, errors } = parseOwnerPatch(kind, values as Record<string, unknown>)
  if (Object.keys(patch).length === 0) return NextResponse.json({ version, errors })
  const saved = await session.db.rpc('save_owner_draft', {
    p_revision_id: revision,
    p_expected_version: version,
    p_patch: patch as Json,
  })
  if (saved.error) {
    const { kind: reason, message } = classifyWorkflowError(saved.error)
    if (reason === 'stale' || reason === 'invalid-transition' || reason === 'not-found')
      return reject(409, message, 'stale')
    return reject(reason === 'integrity' ? 422 : 503, message)
  }
  return NextResponse.json({ version: saved.data, errors })
}
