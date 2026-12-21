import 'server-only'
import { notFound, redirect } from 'next/navigation'
import { isOwnerPortalEnabled } from '@/config/flags'
import type { TypedSupabaseClient } from '@/lib/supabase/server'
import { readSession } from './session'

export interface OwnerSession {
  readonly db: TypedSupabaseClient
  readonly userId: string
  readonly email: string
}

/**
 * Session of the owner portal, for actions and route handlers. Any confirmed account may have
 * listings; whose data it reaches is decided by RLS and by the owner functions.
 */
export async function getOwnerSession(): Promise<OwnerSession | null> {
  if (!isOwnerPortalEnabled()) return null
  const session = await readSession()
  if (session.kind !== 'user') return null
  return { db: session.db, userId: session.user.id, email: session.user.email ?? '' }
}

/** Pages: visitors go to sign-in and come back to the same place afterwards. */
export async function requireOwner(path: string): Promise<OwnerSession | 'unavailable'> {
  if (!isOwnerPortalEnabled()) notFound()
  const session = await readSession()
  if (session.kind === 'unavailable') return 'unavailable'
  if (session.kind === 'anonymous')
    redirect(`/cuenta/ingresar?siguiente=${encodeURIComponent(path)}`)
  return { db: session.db, userId: session.user.id, email: session.user.email ?? '' }
}
