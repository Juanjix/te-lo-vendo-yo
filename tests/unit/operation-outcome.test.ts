import { afterEach, describe, expect, it, vi } from 'vitest'
import { commerceError } from '@/domain/commerce/labels'
import { isRejection } from '@/domain/workflow/outcome'
import { timedFetch } from '@/lib/supabase/timed-fetch'

describe('qué se sabe de una operación', () => {
  it.each(['TLV01', 'TLV09', '42501', '23505', '22P02', 'P0002', '57014', 'PGRST301'])(
    '%s es un no de la base: no se guardó nada',
    (code) => expect(isRejection({ code })).toBe(true),
  )
  it.each(['', undefined, null, 'EPIPE', 'ECONNRESET', '08006', 'PGRST000', 'PGRST003', '503'])(
    '%s no es una respuesta: no se sabe',
    (code) => expect(isRejection({ code })).toBe(false),
  )
  it('una clave usada con otros datos se explica', () => {
    expect(commerceError({ code: 'TLV09', details: 'key_reused' })?.message).toMatch(/ya se guardó/)
  })
})

describe('espera máxima a Supabase', () => {
  afterEach(() => vi.unstubAllGlobals())
  const signalFor = async (url: string) => {
    const spy = vi.fn(async () => new Response())
    vi.stubGlobal('fetch', spy)
    await timedFetch(url)
    return (spy.mock.calls[0] as unknown[])[1] as RequestInit | undefined
  }
  it('las consultas y la sesión tienen límite; los archivos, no', async () => {
    expect((await signalFor('http://127.0.0.1/rest/v1/sales'))?.signal).toBeInstanceOf(AbortSignal)
    expect((await signalFor('http://127.0.0.1/auth/v1/user'))?.signal).toBeInstanceOf(AbortSignal)
    expect((await signalFor('http://127.0.0.1/storage/v1/object/x'))?.signal).toBeUndefined()
  })
  it('una lectura fallida se repite una vez; una operación, nunca', async () => {
    const spy = vi.fn(async () => new Response(null, { status: 503 }))
    vi.stubGlobal('fetch', spy)
    const started = Date.now()
    expect((await timedFetch('http://127.0.0.1/rest/v1/sales')).status).toBe(503)
    expect(spy).toHaveBeenCalledTimes(2)
    expect(Date.now() - started).toBeLessThan(1_000)
    spy.mockClear()
    await timedFetch('http://127.0.0.1/rest/v1/rpc/confirm_sale', { method: 'POST' })
    expect(spy).toHaveBeenCalledTimes(1)
  })
})
