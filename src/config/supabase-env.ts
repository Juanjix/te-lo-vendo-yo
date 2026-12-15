/**
 * Strict, framework-independent validation of the Supabase environment (RFC-003 §13).
 *
 * Only two values are needed, both read on the SERVER (no NEXT_PUBLIC_ prefix, so they
 * never reach client bundles; no browser Supabase client exists yet):
 *   SUPABASE_URL              API URL. Local: http://127.0.0.1:54321
 *   SUPABASE_PUBLISHABLE_KEY  publishable (anon) key. Public by design, still server-only here.
 *
 * Privileged keys (secret / service_role) are deliberately NOT read anywhere: no server
 * operation in RFC-003 needs to bypass RLS. Passing one by mistake is rejected.
 */
type Env = Readonly<Record<string, string | undefined>>

export type SupabaseEnv =
  | { readonly configured: true; readonly url: string; readonly publishableKey: string }
  | { readonly configured: false; readonly reason: 'missing' }

export class SupabaseEnvError extends Error {
  override name = 'SupabaseEnvError'
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

function decodeJwtRole(key: string): string | null {
  const parts = key.split('.')
  if (parts.length !== 3) return null
  try {
    const b64 = parts[1]!.replace(/-/g, '+').replace(/_/g, '/')
    const json = JSON.parse(atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='))) as {
      role?: unknown
    }
    return typeof json.role === 'string' ? json.role : null
  } catch {
    return null
  }
}

export function parseSupabaseEnv(env: Env): SupabaseEnv {
  const rawUrl = env.SUPABASE_URL?.trim()
  const key = env.SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!rawUrl && !key) return { configured: false, reason: 'missing' }
  if (!rawUrl || !key) {
    throw new SupabaseEnvError('SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY deben definirse juntas.')
  }

  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    throw new SupabaseEnvError('SUPABASE_URL no es una URL válida.')
  }
  const isLocal = LOCAL_HOSTS.has(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal)) {
    throw new SupabaseEnvError('SUPABASE_URL debe usar https (http solo en localhost).')
  }
  if (env.NODE_ENV === 'production' && isLocal && env.TLV_ALLOW_LOCAL_SUPABASE !== 'true') {
    throw new SupabaseEnvError(
      'Un build de producción no puede apuntar a un Supabase local sin TLV_ALLOW_LOCAL_SUPABASE=true.',
    )
  }
  if (url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new SupabaseEnvError('SUPABASE_URL debe ser solo el origen, sin ruta ni credenciales.')
  }

  if (key.startsWith('sb_secret_') || decodeJwtRole(key) === 'service_role') {
    throw new SupabaseEnvError(
      'SUPABASE_PUBLISHABLE_KEY contiene una clave privilegiada. Usá la clave publicable.',
    )
  }
  if (!key.startsWith('sb_publishable_') && decodeJwtRole(key) !== 'anon') {
    throw new SupabaseEnvError('SUPABASE_PUBLISHABLE_KEY no parece una clave publicable válida.')
  }

  return { configured: true, url: url.origin, publishableKey: key }
}
