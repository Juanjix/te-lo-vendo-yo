import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { decideStaffAccess, type StaffAccess } from '@/domain/auth/staff-access'
import { DENIED_MESSAGE, UNAVAILABLE_MESSAGE } from '@/domain/workflow/outcome'
import { createSessionClient, type TypedSupabaseClient } from '@/lib/supabase/server'
import { readSession } from './session'

/**
 * Server-authoritative staff check. The database stays the final authority: even if this
 * check were bypassed, RLS and the workflow functions reject anybody without an active membership
 * AND a recent second factor (RFC-005).
 */
export const getStaffAccess = cache(async (): Promise<StaffAccess> => {
  const session = await readSession()
  if (session.kind === 'unavailable')
    return decideStaffAccess({ backendAvailable: false, userId: null, state: null })
  if (session.kind === 'anonymous')
    return decideStaffAccess({ backendAvailable: true, userId: null, state: null })
  const { data, error } = await session.db.rpc('staff_session_state')
  return decideStaffAccess({
    backendAvailable: !error,
    userId: session.user.id,
    state: data ?? null,
  })
})

/** For protected staff pages: sends visitors to sign in or to the second factor. */
export async function requireStaffPage(currentPath = '/admin') {
  const access = await getStaffAccess()
  const next = `?siguiente=${encodeURIComponent(currentPath)}`
  if (access.kind === 'anonymous') redirect(`/admin/ingresar${next}`)
  if (access.kind === 'needs-second-factor') redirect(`/admin/verificacion${next}`)
  return access
}

export interface StaffSession {
  readonly db: TypedSupabaseClient
  readonly userId: string
}

/** Staff session for pages, actions and route handlers; null for anybody else. */
export async function getStaffSession(): Promise<StaffSession | null> {
  const access = await getStaffAccess()
  if (access.kind !== 'staff') return null
  const db = await createSessionClient()
  return db ? { db, userId: access.userId } : null
}

/** Why an action cannot go on: a lost session, or a check that nobody answered. */
export async function staffDenial(): Promise<string> {
  const access = await getStaffAccess()
  return access.kind === 'backend-unavailable' ? UNAVAILABLE_MESSAGE : DENIED_MESSAGE
}

/** Pages: anonymous visitors go to sign-in; the panel layout explains the other cases. */
export async function requireStaffSession(path: string): Promise<StaffSession | null> {
  await requireStaffPage(path)
  return getStaffSession()
}
