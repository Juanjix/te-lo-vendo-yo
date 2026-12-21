/** A page or an operation never waits for Supabase longer than this. Files keep their own pace. */
export const SUPABASE_TIMEOUT_MS = 20_000

export const timedFetch: typeof fetch = (input, init) => {
  const url = input instanceof Request ? input.url : String(input)
  if (new URL(url).pathname.startsWith('/storage/')) return fetch(input, init)
  const limit = AbortSignal.timeout(SUPABASE_TIMEOUT_MS)
  return fetch(input, {
    ...init,
    signal: init?.signal ? AbortSignal.any([init.signal, limit]) : limit,
  })
}
