import { NextResponse, type NextRequest } from 'next/server'
import { refreshSupabaseSession } from '@/lib/supabase/proxy-session'
import { parseSupabaseEnv } from '@/config/supabase-env'
import { buildContentSecurityPolicy, createNonce } from '@/security/csp'

/** Public listing photos are served by Supabase Storage: only that exact origin, only images. */
function photoOrigins(): string[] {
  try {
    const env = parseSupabaseEnv(process.env)
    return env.configured ? [`${env.url}/storage/v1/object/public/`] : []
  } catch {
    return []
  }
}

/**
 * Per-request nonce + CSP (strategy chosen in docs/architecture/csp-technical-spike.md).
 * Next.js reads the nonce from the request CSP header and applies it to its own scripts.
 * Static security headers (nosniff, HSTS, etc.) are set in next.config.ts for every route.
 */
export async function proxy(request: NextRequest) {
  // Staff area, owner portal and e-mail links: refresh the Supabase session before rendering.
  const path = request.nextUrl.pathname
  const usesSession = /^\/(admin|cuenta|auth)(\/|$)/.test(path)
  const sessionCookies = usesSession ? await refreshSupabaseSession(request) : []

  const nonce = createNonce()
  const csp = buildContentSecurityPolicy({
    nonce,
    isDevelopment: process.env.NODE_ENV === 'development',
    extra: { 'img-src': photoOrigins() },
  })

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('Content-Security-Policy', csp)
  if (usesSession) {
    for (const { name, value, options } of sessionCookies)
      response.cookies.set(name, value, options)
    // Private photo previews set their own short, private cache.
    if (!/^\/(admin|cuenta)\/fotos\//.test(path))
      response.headers.set('Cache-Control', 'private, no-store')
  }
  return response
}

export const config = {
  matcher: [
    {
      source:
        '/((?!api|_next/static|_next/image|favicon.ico|prototype-media|robots.txt|sitemap.xml).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
}
