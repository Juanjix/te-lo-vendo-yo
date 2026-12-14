import { describe, expect, it } from 'vitest'
import { arePrototypesEnabled, isDesignLabEnabled, isIndexingAllowed } from '@/config/flags'
import { buildContentSecurityPolicy, createNonce } from '@/security/csp'
import { buildStaticSecurityHeaders } from '@/security/headers'

const directive = (csp: string, name: string) =>
  csp.split('; ').find((part) => part.startsWith(`${name} `)) ?? ''

describe('Content Security Policy', () => {
  const nonce = createNonce()
  const prod = buildContentSecurityPolicy({ nonce, isDevelopment: false })
  const dev = buildContentSecurityPolicy({ nonce, isDevelopment: true })

  it('production script-src has nonce + strict-dynamic and never unsafe-inline/unsafe-eval', () => {
    const scripts = directive(prod, 'script-src')
    expect(scripts).toContain(`'nonce-${nonce}'`)
    expect(scripts).toContain("'strict-dynamic'")
    expect(scripts).not.toMatch(/unsafe-inline|unsafe-eval/)
  })
  it('production style-src has no unsafe-inline', () => {
    expect(directive(prod, 'style-src')).not.toContain('unsafe-inline')
  })
  it('locks object-src, base-uri, form-action and frame-ancestors', () => {
    expect(prod).toContain("object-src 'none'")
    expect(prod).toContain("base-uri 'self'")
    expect(prod).toContain("form-action 'self'")
    expect(prod).toContain("frame-ancestors 'none'")
    expect(prod).toContain('upgrade-insecure-requests')
  })
  it('development relaxations stay out of production', () => {
    expect(directive(dev, 'script-src')).toContain("'unsafe-eval'")
    expect(prod).not.toContain('ws:')
  })
  it('nonces are random, base64 and at least 128 bits', () => {
    const a = createNonce()
    const b = createNonce()
    expect(a).not.toBe(b)
    expect(atob(a)).toHaveLength(16)
  })
  it('rejects malformed nonces (header injection guard)', () => {
    expect(() =>
      buildContentSecurityPolicy({ nonce: "abc'; script-src *", isDevelopment: false }),
    ).toThrow()
  })
})

describe('static security headers', () => {
  it('adds HSTS only in production and noindex unless indexing is allowed', () => {
    const preview = buildStaticSecurityHeaders({ isProduction: true, indexingAllowed: false })
    expect(preview.find((h) => h.key === 'Strict-Transport-Security')?.value).toBe(
      'max-age=31536000',
    )
    expect(preview.find((h) => h.key === 'X-Robots-Tag')?.value).toBe('noindex, nofollow')
    const production = buildStaticSecurityHeaders({ isProduction: true, indexingAllowed: true })
    expect(production.some((h) => h.key === 'X-Robots-Tag')).toBe(false)
    const local = buildStaticSecurityHeaders({ isProduction: false, indexingAllowed: false })
    expect(local.some((h) => h.key === 'Strict-Transport-Security')).toBe(false)
  })
})

describe('internal route flags', () => {
  it('are always on in development and off by default in production', () => {
    expect(isDesignLabEnabled({ NODE_ENV: 'development' })).toBe(true)
    expect(isDesignLabEnabled({ NODE_ENV: 'production' })).toBe(false)
    expect(isDesignLabEnabled({ NODE_ENV: 'production', TLV_ENABLE_DESIGN_LAB: 'true' })).toBe(true)
    expect(arePrototypesEnabled({ NODE_ENV: 'production' })).toBe(false)
  })
  it('indexing requires the explicit "allow" value', () => {
    expect(isIndexingAllowed({})).toBe(false)
    expect(isIndexingAllowed({ TLV_INDEXING: 'true' })).toBe(false)
    expect(isIndexingAllowed({ TLV_INDEXING: 'allow' })).toBe(true)
  })
})
