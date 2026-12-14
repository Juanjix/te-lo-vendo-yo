/**
 * Content Security Policy builder (framework-independent, unit-tested).
 * Strategy selected in docs/architecture/csp-technical-spike.md: per-request nonce + 'strict-dynamic'.
 *
 * Production invariants (enforced by tests):
 *  - script-src never contains 'unsafe-inline' or 'unsafe-eval'.
 *  - style-src never contains 'unsafe-inline'.
 *  - object-src 'none', base-uri 'self', form-action 'self', frame-ancestors 'none'.
 * Development adds only what React/Next dev tooling needs ('unsafe-eval' for scripts,
 * 'unsafe-inline' for the dev overlay styles). Those relaxations never reach production.
 */
export interface CspOptions {
  readonly nonce: string
  readonly isDevelopment: boolean
  /** Extra origins per directive, added only when a provider is actually enabled. */
  readonly extra?: Partial<
    Record<'script-src' | 'connect-src' | 'img-src' | 'media-src', readonly string[]>
  >
}

export function buildContentSecurityPolicy({
  nonce,
  isDevelopment,
  extra = {},
}: CspOptions): string {
  if (!/^[A-Za-z0-9+/=_-]{16,}$/.test(nonce)) throw new Error('Invalid CSP nonce')
  const n = `'nonce-${nonce}'`
  const directives: Array<[string, string[]]> = [
    ['default-src', ["'self'"]],
    [
      'script-src',
      [
        "'self'",
        n,
        "'strict-dynamic'",
        ...(isDevelopment ? ["'unsafe-eval'"] : []),
        ...(extra['script-src'] ?? []),
      ],
    ],
    ['style-src', ["'self'", isDevelopment ? "'unsafe-inline'" : n]],
    ['img-src', ["'self'", 'data:', 'blob:', ...(extra['img-src'] ?? [])]],
    ['media-src', ["'self'", ...(extra['media-src'] ?? [])]],
    ['font-src', ["'self'"]],
    ['connect-src', ["'self'", ...(isDevelopment ? ['ws:'] : []), ...(extra['connect-src'] ?? [])]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'none'"]],
    ['manifest-src', ["'self'"]],
    ['worker-src', ["'self'"]],
  ]
  const policy = directives.map(([name, values]) => `${name} ${values.join(' ')}`)
  if (!isDevelopment) policy.push('upgrade-insecure-requests')
  return policy.join('; ')
}

/** 128-bit random nonce, base64. Uses Web Crypto (available in Node 22 and edge runtimes). */
export function createNonce(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}
