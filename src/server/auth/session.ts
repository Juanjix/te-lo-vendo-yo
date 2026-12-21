import 'server-only'
import type { User } from '@supabase/supabase-js'
import { cache } from 'react'
import { createSessionClient, type TypedSupabaseClient } from '@/lib/supabase/server'

export type ReadSession =
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'anonymous' }
  | { readonly kind: 'user'; readonly db: TypedSupabaseClient; readonly user: User }

/** Who is asking, validated by the Auth server (never a cookie decode). Once per request. */
export const readSession = cache(async (): Promise<ReadSession> => {
  let db: TypedSupabaseClient | null
  try {
    db = await createSessionClient()
  } catch {
    return { kind: 'unavailable' }
  }
  if (!db) return { kind: 'unavailable' }
  const { data, error } = await db.auth.getUser()
  if (
    error &&
    error.status !== 401 &&
    error.status !== 403 &&
    error.name !== 'AuthSessionMissingError'
  )
    return { kind: 'unavailable' }
  return data.user ? { kind: 'user', db, user: data.user } : { kind: 'anonymous' }
})
