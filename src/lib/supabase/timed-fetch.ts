/** A page or an operation never waits for Supabase longer than this. Files keep their own pace. */
export const SUPABASE_TIMEOUT_MS = 20_000
const RETRY_AFTER_MS = 250

/**
 * One time limit for the whole request, and one quick second try for reads. It replaces the retries
 * of supabase-js (`db.retry`), which wait 1, 2 and 4 seconds in silence while the page looks stuck.
 * A write is never repeated here: only the person, with the key of the form, does that.
 */
export const timedFetch: typeof fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : String(input)
  if (new URL(url).pathname.startsWith('/storage/')) return fetch(input, init)
  const limit = AbortSignal.timeout(SUPABASE_TIMEOUT_MS)
  const signal = init?.signal ? AbortSignal.any([init.signal, limit]) : limit
  const attempt = () => fetch(input, { ...init, signal })
  const method = init?.method ?? (input instanceof Request ? input.method : 'GET')
  if (method !== 'GET' && method !== 'HEAD') return attempt()

  const first = await attempt().catch((error: unknown) => {
    if (signal.aborted) throw error
    return null
  })
  if (first && first.status !== 503) return first
  await first?.body?.cancel()
  await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS))
  return attempt()
}

/** For every server client. */
export const SUPABASE_OPTIONS = { global: { fetch: timedFetch }, db: { retry: false } } as const
