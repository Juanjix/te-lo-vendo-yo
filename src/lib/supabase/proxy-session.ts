import { createServerClient } from '@supabase/ssr'
import type { NextRequest } from 'next/server'
import { parseSupabaseEnv } from '@/config/supabase-env'
import type { Database } from './database.types'
import { timedFetch } from './timed-fetch'

/**
 * Refreshes the Supabase session cookies for staff routes (RFC-003 §9).
 * Runs in proxy.ts before rendering, the only place where an expired access token can be
 * renewed and written back. `getUser()` asks the Auth server to validate the token, so a
 * forged or expired cookie never counts as a session. Errors degrade to "no session".
 */
export interface PendingCookie {
  readonly name: string
  readonly value: string
  readonly options: Record<string, unknown>
}

/** Updates `request.cookies` in place and returns the cookies the response must set. */
export async function refreshSupabaseSession(request: NextRequest): Promise<PendingCookie[]> {
  const pending: PendingCookie[] = []
  let env
  try {
    env = parseSupabaseEnv(process.env)
  } catch {
    return pending
  }
  if (!env.configured) return pending
  const supabase = createServerClient<Database>(env.url, env.publishableKey, {
    global: { fetch: timedFetch },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (items) => {
        for (const { name, value, options } of items) {
          request.cookies.set(name, value)
          pending.push({ name, value, options: options as Record<string, unknown> })
        }
      },
    },
  })
  try {
    await supabase.auth.getUser()
  } catch {
    // Auth server unreachable: the page itself reports the backend as unavailable.
  }
  return pending
}
