#!/usr/bin/env node
/**
 * NEGATIVE-PATH stub of the Supabase Auth API, for E2E runs without Docker.
 *
 * It can only REJECT, the way GoTrue rejects (same status codes and error codes):
 *   POST /auth/v1/token?grant_type=password       → 400 invalid_credentials
 *                                                    (429 for limite@tlv.test, to test rate limiting)
 *   POST /auth/v1/token?grant_type=refresh_token  → 400 refresh_token_not_found
 *   GET  /auth/v1/user                            → 403 bad_jwt
 *   POST /auth/v1/logout                          → 204
 *   GET  /rest/v1/public_*                        → 200 [] (empty catalogue), or 503 when the
 *                                                    search contains «falla»
 *   anything else (REST, Storage)                 → 503
 * It never issues a session, so it cannot make a test pass by accepting something.
 * Successful sign-in, refresh and logout are covered by staff-auth-supabase.spec.ts
 * against the real local Supabase stack (TLV_E2E_SUPABASE=1).
 */
import http from 'node:http'

const port = Number(process.env.STUB_PORT ?? 54399)

/** Request counters, so tests can prove the app really asked the Auth server. */
const seen = {}

const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body))
}

http
  .createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`)
    let body = ''
    req.on('data', (chunk) => (body += chunk))
    req.on('end', () => {
      if (url.pathname === '/health') return json(res, 200, { ok: true })
      if (url.pathname === '/__requests') return json(res, 200, seen)
      const key = `${req.method} ${url.pathname}${url.searchParams.get('grant_type') ? `?${url.searchParams.get('grant_type')}` : ''}`
      seen[key] = (seen[key] ?? 0) + 1
      if (req.method === 'POST' && url.pathname === '/auth/v1/token') {
        if (url.searchParams.get('grant_type') === 'password') {
          const email = (() => {
            try {
              return JSON.parse(body).email
            } catch {
              return ''
            }
          })()
          if (email === 'limite@tlv.test') {
            return json(res, 429, {
              code: 429,
              error_code: 'over_request_rate_limit',
              msg: 'Request rate limit reached',
            })
          }
          return json(res, 400, {
            code: 400,
            error_code: 'invalid_credentials',
            msg: 'Invalid login credentials',
          })
        }
        return json(res, 400, {
          code: 400,
          error_code: 'refresh_token_not_found',
          msg: 'Invalid Refresh Token: Refresh Token Not Found',
        })
      }
      if (req.method === 'GET' && url.pathname.startsWith('/rest/v1/public_')) {
        if (url.search.includes('falla')) return json(res, 503, { message: 'unavailable' })
        res.setHeader('content-range', '*/0')
        return json(res, 200, [])
      }
      if (req.method === 'GET' && url.pathname === '/auth/v1/user') {
        return json(res, 403, {
          code: 403,
          error_code: 'bad_jwt',
          msg: 'invalid JWT: unable to parse or verify signature',
        })
      }
      if (req.method === 'POST' && url.pathname === '/auth/v1/logout') {
        res.writeHead(204)
        return res.end()
      }
      return json(res, 503, { message: 'stub: not available' })
    })
  })
  .listen(port, '127.0.0.1', () => console.log(`supabase auth negative stub on :${port}`))
