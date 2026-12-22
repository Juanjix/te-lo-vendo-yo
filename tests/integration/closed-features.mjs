/**
 * RFC-005.1: with the switches closed, the public API (PostgREST and Storage) rejects the operations
 * even when nobody goes through the site. Local stack only; the switches are restored at the end.
 *
 *   SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_WORKDIR (optional: folder of another local stack)
 */
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { accessToken, STAFF } from '../support/local-accounts.ts'

const url = new URL(process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321')
const key = process.env.SUPABASE_PUBLISHABLE_KEY
if (!['127.0.0.1', 'localhost'].includes(url.hostname))
  throw new Error('Solo contra un Supabase local.')
if (!key) throw new Error('Falta SUPABASE_PUBLISHABLE_KEY.')

const ALL = [
  'owner_portal',
  'buyer_inquiries',
  'manual_contacts',
  'seller_requests',
  'commissions',
  'owner_acquisition',
]
let failed = 0
let total = 0
function check(name, ok, detail = '') {
  total++
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` → ${detail}`}`)
}
/** One call to the CLI for every switch: starting it is the slow part. */
function setFeatures(features, enabled) {
  const sql = `select private.set_feature(f, ${enabled}, 'integration test') from unnest(array['${features.join("','")}']) f`
  // Without --remote the CLI only reaches the local database.
  const workdir = process.env.SUPABASE_WORKDIR
  execFileSync('supabase', ['db', 'query', sql, ...(workdir ? ['--workdir', workdir] : [])], {
    stdio: 'pipe',
  })
}
async function call(path, { token, body, method = body ? 'POST' : 'GET', type } = {}) {
  const raw = body instanceof Uint8Array
  const response = await fetch(new URL(path, url), {
    method,
    headers: {
      apikey: key,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'content-type': type ?? 'application/json' } : {}),
    },
    ...(body ? { body: raw ? body : JSON.stringify(body) } : {}),
  })
  return { status: response.status, data: await response.json().catch(() => null) }
}
const inquiry = (phone) => ({
  p_slug: 'tlv-0001',
  p_idempotency_key: randomUUID(),
  p_interest: 'information',
  p_name: 'Compradora Sintética',
  p_phone: phone,
  p_message: 'Prueba',
  p_consent_version: 'consulta-1',
})
const phone = () => `+5730${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`

try {
  setFeatures(ALL, true)
  const signIn = await call('/auth/v1/token?grant_type=password', {
    body: { email: 'propietaria.a@tlv.test', password: 'TlvLocal-2026-Demo' },
  })
  const token = signIn.data.access_token
  const owner = signIn.data.user.id
  const start = () => ({
    p_client_key: randomUUID(),
    p_kind: 'vehicle',
    p_category_code: 'carros',
  })
  const asset = (await call('/rest/v1/rpc/start_owner_listing', { token, body: start() })).data
  const [revision] = (
    await call(`/rest/v1/asset_revisions?asset_id=eq.${asset}&select=id,updated_at`, { token })
  ).data
  const photoPath = () =>
    `/storage/v1/object/asset-drafts/${owner}/${asset}/${revision.id}/vehicle.left/${randomUUID()}.webp`
  const bytes = new Uint8Array(64).fill(7)
  const upload = () => call(photoPath(), { token, body: bytes, type: 'image/webp' })
  check('open: Storage accepts the photo of a draft', (await upload()).status === 200)

  setFeatures(ALL, false)
  const closed = (name, r) => check(name, r.data?.code === 'TLV08', JSON.stringify(r))
  closed(
    'closed: new listing',
    await call('/rest/v1/rpc/start_owner_listing', { token, body: start() }),
  )
  closed(
    'closed: direct insert',
    await call('/rest/v1/assets', {
      token,
      body: { kind: 'vehicle', category_code: 'carros', owner_id: owner },
    }),
  )
  closed(
    'closed: autosave',
    await call('/rest/v1/rpc/save_owner_draft', {
      token,
      body: {
        p_revision_id: revision.id,
        p_expected_version: revision.updated_at,
        p_patch: { brand: 'X' },
      },
    }),
  )
  closed(
    'closed: direct update',
    await call(`/rest/v1/asset_revisions?id=eq.${revision.id}`, {
      token,
      method: 'PATCH',
      body: { brand: 'X' },
    }),
  )
  closed(
    'closed: profile',
    await call(`/rest/v1/profiles?id=eq.${owner}`, {
      token,
      method: 'PATCH',
      body: { surname: 'X' },
    }),
  )
  const photo = await upload()
  check('closed: Storage rejects the photo', photo.status >= 400, JSON.stringify(photo))
  const secret = phone()
  closed(
    'closed: anonymous inquiry',
    await call('/rest/v1/rpc/submit_listing_inquiry', { body: inquiry(secret) }),
  )
  const features = await call('/rest/v1/rpc/open_features')
  check('closed: the API reports nothing open', JSON.stringify(features.data) === '[]')
  const forged = await call('/rest/v1/rpc/set_feature', {
    token,
    body: { p_feature: 'owner_portal', p_enabled: true, p_reason: 'yo quiero' },
  })
  check(
    'an account cannot reopen it through the API',
    forged.status === 404,
    JSON.stringify(forged),
  )

  setFeatures(['owner_portal', 'buyer_inquiries'], true)
  const again = await call('/rest/v1/rpc/submit_listing_inquiry', { body: inquiry(secret) })
  check('reopened: the same inquiry is received', /^CON-/.test(again.data), JSON.stringify(again))

  // RFC-006: the three commercial switches.
  const staff = await accessToken(url.href, key, STAFF, true)
  const request = {
    p_idempotency_key: randomUUID(),
    p_kind: 'vehicle',
    p_description: 'Camioneta sintética',
    p_name: 'Persona de Prueba',
    p_phone: phone(),
    p_city: '',
    p_consent_version: 'asesoria-1',
  }
  const advice = () => call('/rest/v1/rpc/submit_seller_request', { body: request })
  closed('closed: advisory request', await advice())
  closed(
    'closed: contact written by hand',
    await call('/rest/v1/rpc/create_manual_opportunity', {
      token: staff,
      body: {
        p_asset_id: '10000000-0000-4000-8000-000000000001',
        p_source: 'phone',
        p_name: 'Persona de Prueba',
        p_phone: phone(),
        p_basis: 'Llamó y lo pidió',
      },
    }),
  )
  closed(
    'closed: commission',
    await call('/rest/v1/rpc/record_commission', {
      token: staff,
      body: {
        p_sale_id: randomUUID(),
        p_status: 'agreed',
        p_method: 'fixed',
        p_rate_bp: null,
        p_base_amount: null,
        p_amount: 1000,
        p_currency: 'COP',
        p_terms_source: 'Prueba',
        p_note: '',
      },
    }),
  )
  // RFC-006.1: owner acquisition.
  closed(
    'closed: prospect written by hand',
    await call('/rest/v1/rpc/create_prospect', {
      token: staff,
      body: {
        p_party_type: 'person',
        p_name: 'Persona de Prueba',
        p_phone: phone(),
        p_source: 'direct',
        p_basis: 'Llamó y lo pidió',
        p_idempotency_key: randomUUID(),
      },
    }),
  )
  closed(
    'closed: request converted into a prospect',
    await call('/rest/v1/rpc/convert_seller_request', {
      token: staff,
      body: { p_request_id: randomUUID() },
    }),
  )
  closed(
    'closed: payment of a service',
    await call('/rest/v1/rpc/record_service_payment', {
      token: staff,
      body: {
        p_order_id: randomUUID(),
        p_amount: 1000000,
        p_paid_on: '2026-12-22',
        p_method: 'Transferencia',
        p_reference: '',
        p_note: '',
        p_idempotency_key: randomUUID(),
      },
    }),
  )
  closed(
    'closed: acceptance of a proposal',
    await call('/rest/v1/rpc/accept_proposal', {
      token: staff,
      body: {
        p_proposal_id: randomUUID(),
        p_contracted_on: '2026-12-22',
        p_idempotency_key: randomUUID(),
      },
    }),
  )
  setFeatures(['seller_requests'], true)
  const received = await advice()
  check('reopened: the request is received', /^ASE-/.test(received.data), JSON.stringify(received))
  check('and repeating it does not create another', (await advice()).data === received.data)
  await call('/rest/v1/rpc/discard_owner_draft', { token, body: { p_revision_id: revision.id } })
} finally {
  setFeatures(ALL, true)
}
console.log(`\n${total - failed}/${total} ok`)
if (failed) process.exitCode = 1
