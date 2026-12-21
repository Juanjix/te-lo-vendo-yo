import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'
import { parseSupabaseEnv, type SupabaseEnv } from '@/config/supabase-env'
import type { Database } from './database.types'
import { timedFetch } from './timed-fetch'

/**
 * Typed Supabase clients for the server (RFC-003 §13). There is no browser client:
 * every query runs on the server, under the caller's own session and RLS.
 */
export type TypedSupabaseClient = SupabaseClient<Database>

export function supabaseEnv(): SupabaseEnv {
  return parseSupabaseEnv(process.env)
}

/** Client bound to the visitor's session cookies (Server Components, Server Actions). */
export async function createSessionClient(): Promise<TypedSupabaseClient | null> {
  const env = supabaseEnv()
  if (!env.configured) return null
  const cookieStore = await cookies()
  return createServerClient<Database>(env.url, env.publishableKey, {
    global: { fetch: timedFetch },
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (items) => {
        try {
          for (const { name, value, options } of items) cookieStore.set(name, value, options)
        } catch {
          // Server Components cannot write cookies; the proxy refreshes the session instead.
        }
      },
    },
  })
}

/** Anonymous client (no cookies): exactly what a public visitor may read. */
export function createAnonymousClient(): TypedSupabaseClient | null {
  const env = supabaseEnv()
  if (!env.configured) return null
  return createClient<Database>(env.url, env.publishableKey, {
    global: { fetch: timedFetch },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
