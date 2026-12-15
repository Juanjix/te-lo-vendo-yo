import { NextResponse, type NextRequest } from 'next/server'
import { refreshSupabaseSession } from '@/lib/supabase/proxy-session'
import { buildContentSecurityPolicy, createNonce } from '@/security/csp'

/**
 * Per-request nonce + CSP (strategy chosen in docs/architecture/csp-technical-spike.md).
 * Next.js reads the nonce from the request CSP header and applies it to its own scripts.
 * Static security headers (nosniff, HSTS, etc.) are set in next.config.ts for every route.
 */
export async function proxy(request: NextRequest) {
  // Staff area only (RFC-003): refresh the Supabase session before rendering.
  const isStaffArea =
    request.nextUrl.pathname === '/admin' || request.nextUrl.pathname.startsWith('/admin/')
  const sessionCookies = isStaffArea ? await refreshSupabaseSession(request) : []

  const nonce = createNonce()
  const csp = buildContentSecurityPolicy({
    nonce,
    isDevelopment: process.env.NODE_ENV === 'development',
  })

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('Content-Security-Policy', csp)
  if (isStaffArea) {
    for (const { name, value, options } of sessionCookies)
      response.cookies.set(name, value, options)
    response.headers.set('Cache-Control', 'private, no-store')
  }
  return response
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon.ico|prototype-media|robots.txt).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
}
