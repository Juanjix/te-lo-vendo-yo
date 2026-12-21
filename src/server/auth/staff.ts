import 'server-only'
import { redirect } from 'next/navigation'
import { cache } from 'react'
import { decideStaffAccess, type StaffAccess } from '@/domain/auth/staff-access'
import { createSessionClient, type TypedSupabaseClient } from '@/lib/supabase/server'

/**
 * Server-authoritative staff check. The database stays the final authority: even if this
 * check were bypassed, RLS and the workflow functions reject non-staff callers.
 */
export const getStaffAccess = cache(async (): Promise<StaffAccess> => {
  let supabase: TypedSupabaseClient | null
  try {
    supabase = await createSessionClient()
  } catch {
    return decideStaffAccess({ backendAvailable: false, userId: null, membership: null })
  }
  if (!supabase)
    return decideStaffAccess({ backendAvailable: false, userId: null, membership: null })

  const { data, error } = await supabase.auth.getUser()
  if (
    error &&
    error.status !== 401 &&
    error.status !== 403 &&
    error.name !== 'AuthSessionMissingError'
  ) {
    return decideStaffAccess({ backendAvailable: false, userId: null, membership: null })
  }
  const userId = data.user?.id ?? null
  if (!userId) return decideStaffAccess({ backendAvailable: true, userId: null, membership: null })

  const membership = await supabase
    .from('staff_members')
    .select('user_id, active')
    .eq('user_id', userId)
    .maybeSingle()
  if (membership.error) {
    return decideStaffAccess({ backendAvailable: false, userId: null, membership: null })
  }
  return decideStaffAccess({ backendAvailable: true, userId, membership: membership.data })
})

/** For protected staff pages: redirects anonymous visitors, returns the access decision. */
export async function requireStaffPage(currentPath = '/admin') {
  const access = await getStaffAccess()
  if (access.kind === 'anonymous') {
    redirect(`/admin/ingresar?siguiente=${encodeURIComponent(currentPath)}`)
  }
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

/** Pages: anonymous visitors go to sign-in; the panel layout explains the other cases. */
export async function requireStaffSession(path: string): Promise<StaffSession | null> {
  await requireStaffPage(path)
  return getStaffSession()
}
