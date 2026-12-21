import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import sharp from 'sharp'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Database } from '@/lib/supabase/database.types'
import type { TypedSupabaseClient } from '@/lib/supabase/server'
import { removeStalePublicPhotos } from '@/server/media/promotion'
import { publishRevision } from '@/server/media/publication'

/**
 * RFC-004 closure: the real publication code against the real local APIs, with faults injected in
 * the network. Invariants checked every time, from outside and without a session:
 *   published ⇒ every photo variant can be downloaded;  not published ⇒ none can.
 *   SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_PUBLISHABLE_KEY=… pnpm test:integration
 */
const url = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321'
const key = process.env.SUPABASE_PUBLISHABLE_KEY ?? ''
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname))
  throw new Error('Solo contra un Supabase local con el seed sintético.')

type Hook = (path: string, send: () => Promise<Response>) => Promise<Response>
const broken = () => new Response('{"message":"injected"}', { status: 500 })

let token = ''
/** A signed-in staff session whose requests can be intercepted. */
function session(hook: Hook = (_path, send) => send()): TypedSupabaseClient {
  return createClient<Database>(url, key, {
    accessToken: async () => token,
    global: {
      fetch: (input, init) =>
        hook(new URL(input instanceof Request ? input.url : input).pathname, () =>
          fetch(input, init),
        ),
    },
  })
}
const db = session()

let master: Buffer
async function approvedAsset(photos = 3) {
  const must = <T>({ data, error }: { data: T; error: unknown }) => {
    if (error) throw new Error(JSON.stringify(error))
    return data as NonNullable<T>
  }
  const title = `[Sintético] Recuperación ${randomUUID().slice(0, 8)}`
  const asset = must(
    await db.rpc('create_managed_asset', {
      p_kind: 'vehicle',
      p_category_code: 'carros',
      p_title: title,
    }),
  )
  const open = async () =>
    must(
      await db
        .from('asset_revisions')
        .select('id, updated_at')
        .eq('asset_id', asset)
        .order('revision_number', { ascending: false })
        .limit(1)
        .single(),
    )
  const revision = (await open()).id
  const media: string[] = []
  for (let i = 0; i < photos; i++) {
    const path = `staff/${asset}/${revision}/photos/${randomUUID()}.webp`
    must(await db.storage.from('asset-drafts').upload(path, master, { contentType: 'image/webp' }))
    media.push(
      must(
        await db.rpc('attach_managed_media', {
          p_revision_id: revision,
          p_object_path: path,
          p_byte_size: master.length,
          p_width: 1600,
          p_height: 1000,
        }),
      ),
    )
  }
  const approve = async () => {
    const { id, updated_at } = await open()
    must(
      await db.rpc('save_managed_draft', {
        p_revision_id: id,
        p_expected_version: updated_at,
        p_content: {
          title,
          brand: 'Marca de ejemplo',
          model: 'Demo',
          year: 2020,
          condition: 'good',
          location_department: 'Antioquia',
          location_city: 'Medellín',
          mileage_km: 10,
          transmission: 'manual',
          fuel: 'diesel',
        },
      }),
    )
    must(await db.rpc('submit_revision', { p_revision_id: id }))
    must(await db.rpc('approve_revision', { p_revision_id: id }))
    return id
  }
  await approve()
  const authorize = async () =>
    must(
      await db.rpc('record_commercial_authorization', {
        p_asset_id: asset,
        p_agreement_reference: 'SINTETICO',
      }),
    )
  await authorize()

  /** What a stranger with the exact URL gets, and whether the catalogue lists the asset. */
  const outside = async () => {
    const anonymous = createClient<Database>(url, key)
    const listed = must(await anonymous.from('public_listings').select('slug').eq('title', title))
    const codes = await Promise.all(
      media.flatMap((m) =>
        [480, 960, 1600].map(async (w) => {
          const file = `${url}/storage/v1/object/public/listing-media/${asset}/${m}/${w}.webp`
          return (await fetch(`${file}?t=${randomUUID()}`)).ok
        }),
      ),
    )
    return { listed: listed.length, reachable: codes.filter(Boolean).length }
  }
  return { asset, revision, media, outside, approve, authorize }
}
const NOTHING = { listed: 0, reachable: 0 }

beforeAll(async () => {
  const signIn = await createClient(url, key).auth.signInWithPassword({
    email: 'personal.demo@tlv.test',
    password: 'TlvLocal-2026-Demo',
  })
  if (!signIn.data.session) throw new Error('No se pudo ingresar: ¿está cargado el seed?')
  token = signIn.data.session.access_token
  master = await sharp({
    create: { width: 1600, height: 1000, channels: 3, background: '#c08020' },
  })
    .webp()
    .toBuffer()
})

describe('publication failures', () => {
  it('a variant that cannot be uploaded leaves nothing public, and a retry works', async () => {
    const a = await approvedAsset()
    let failed = 0
    const faulty = session((path, send) => {
      if (path.includes(`${a.media[1]}/960.webp`)) {
        failed++
        return Promise.resolve(broken())
      }
      return send()
    })
    const result = await publishRevision(faulty, a.asset, a.revision)
    expect(failed).toBeGreaterThan(0)
    expect(result).toMatchObject({ error: { code: 'TLV05' }, cleaned: true })
    expect(await a.outside()).toEqual(NOTHING)
    expect(await publishRevision(db, a.asset, a.revision)).toEqual({ error: null, cleaned: true })
    expect(await a.outside()).toEqual({ listed: 1, reachable: 9 })
  })

  it('a failing publish_revision leaves nothing public', async () => {
    const a = await approvedAsset()
    let during = NOTHING
    const faulty = session(async (path, send) => {
      if (!path.endsWith('/publish_revision')) return send()
      during = await a.outside()
      return broken()
    })
    const result = await publishRevision(faulty, a.asset, a.revision)
    expect(during).toEqual({ listed: 0, reachable: 9 }) // the known, short window
    expect(result.error).not.toBeNull()
    expect(result.cleaned).toBe(true)
    expect(await a.outside()).toEqual(NOTHING)
  })

  it('a publication whose answer is lost keeps its photos', async () => {
    const a = await approvedAsset()
    const faulty = session(async (path, send) => {
      const response = await send()
      return path.endsWith('/publish_revision') ? broken() : response
    })
    expect((await publishRevision(faulty, a.asset, a.revision)).error).not.toBeNull()
    expect(await a.outside()).toEqual({ listed: 1, reachable: 9 })
  })

  it('a process killed halfway is recovered later without a record of its files', async () => {
    const a = await approvedAsset()
    let uploads = 0
    const killed = session((path, send) => {
      if (path.includes('/listing-media/')) uploads++
      return uploads > 4 ? Promise.reject(new Error('killed')) : send()
    })
    expect((await publishRevision(killed, a.asset, a.revision)).cleaned).toBe(false)
    const left = await a.outside()
    expect(left.listed).toBe(0)
    expect(left.reachable).toBeGreaterThan(0)
    // The general sweep respects files that may belong to a publication in progress…
    expect(await removeStalePublicPhotos(db)).toBe(true)
    expect(await a.outside()).toEqual(left)
    // …and the clean-up of the asset removes them, as many times as it runs.
    expect(await removeStalePublicPhotos(db, a.asset)).toBe(true)
    expect(await removeStalePublicPhotos(db, a.asset)).toBe(true)
    expect(await a.outside()).toEqual(NOTHING)
  })
})

describe('competing changes', () => {
  it('an authorization revoked during the publication stops it', async () => {
    const a = await approvedAsset()
    let revoked = false
    const racing = session(async (path, send) => {
      if (path.endsWith('/publish_revision') && !revoked) {
        revoked = true
        await db.rpc('revoke_commercial_authorization', { p_asset_id: a.asset })
      }
      return send()
    })
    const result = await publishRevision(racing, a.asset, a.revision)
    expect(result).toMatchObject({ error: { code: 'TLV04' }, cleaned: true })
    expect(await a.outside()).toEqual(NOTHING)
  })

  it('photos deleted by somebody else before publishing: it fails instead of showing them broken', async () => {
    const a = await approvedAsset()
    let raced = false
    const racing = session(async (path, send) => {
      if (path.endsWith('/publish_revision') && !raced) {
        raced = true
        await removeStalePublicPhotos(db, a.asset)
      }
      return send()
    })
    expect((await publishRevision(racing, a.asset, a.revision)).error).toMatchObject({
      code: 'TLV05',
    })
    expect(await a.outside()).toEqual(NOTHING)
  })

  it('two sessions publishing and a third one cleaning never break the invariant', async () => {
    for (let round = 0; round < 6; round++) {
      const a = await approvedAsset(2)
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
      const results = await Promise.all([
        publishRevision(session(), a.asset, a.revision),
        publishRevision(session(), a.asset, a.revision),
        ...[20, 60, 100, 140, 180].map((ms) =>
          wait(ms + round * 7).then(() => removeStalePublicPhotos(session(), a.asset)),
        ),
      ])
      expect(results).toHaveLength(7)
      const state = await a.outside()
      expect([NOTHING, { listed: 1, reachable: 6 }]).toContainEqual(state)
      expect(await publishRevision(db, a.asset, a.revision)).toEqual({ error: null, cleaned: true })
      expect(await a.outside()).toEqual({ listed: 1, reachable: 6 })
    }
  })

  it('an old tab cannot replace a newer approved version', async () => {
    const a = await approvedAsset(1)
    await publishRevision(db, a.asset, a.revision)
    await db.rpc('create_revision_from_latest', { p_asset_id: a.asset })
    const newer = await a.approve()
    expect(await publishRevision(db, a.asset, newer)).toEqual({ error: null, cleaned: true })
    expect((await publishRevision(db, a.asset, a.revision)).error).toMatchObject({ code: 'TLV02' })
    expect(await a.outside()).toEqual({ listed: 1, reachable: 3 })
  })
})

describe('withdrawal', () => {
  it('hides the listing at once, deletes the public copies and allows publishing again', async () => {
    const a = await approvedAsset()
    await publishRevision(db, a.asset, a.revision)
    expect(
      (await db.rpc('revoke_commercial_authorization', { p_asset_id: a.asset })).error,
    ).toBeNull()
    expect((await a.outside()).listed).toBe(0)
    expect(await removeStalePublicPhotos(db, a.asset)).toBe(true)
    expect(await a.outside()).toEqual(NOTHING)
    await a.authorize()
    expect(await publishRevision(db, a.asset, a.revision)).toEqual({ error: null, cleaned: true })
    expect(await a.outside()).toEqual({ listed: 1, reachable: 9 })
  })
})
