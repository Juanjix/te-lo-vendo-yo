/**
 * Static security headers shared by next.config.ts (all routes, including static assets).
 * CSP is not here: it needs a per-request nonce and is set by proxy.ts.
 */
export interface StaticHeaderOptions {
  readonly isProduction: boolean
  readonly indexingAllowed: boolean
}

export function buildStaticSecurityHeaders({ isProduction, indexingAllowed }: StaticHeaderOptions) {
  const headers: Array<{ key: string; value: string }> = [
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
    },
    // Legacy companion of CSP frame-ancestors 'none' for very old browsers.
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  ]
  if (isProduction) {
    // Browsers ignore HSTS over plain HTTP (localhost). Effective only on the future HTTPS deployment.
    // includeSubDomains/preload deliberately omitted until the whole domain is under our control (RFC-001).
    headers.push({ key: 'Strict-Transport-Security', value: 'max-age=31536000' })
  }
  if (!indexingAllowed) {
    headers.push({ key: 'X-Robots-Tag', value: 'noindex, nofollow' })
  }
  return headers
}
