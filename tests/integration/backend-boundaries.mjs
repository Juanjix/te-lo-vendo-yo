#!/usr/bin/env node
/**
 * Authorization and Storage boundaries through the REAL Supabase APIs (Auth, PostgREST, Storage).
 * Complements pgTAP, which only sees SQL. Requires the local stack with the synthetic seed:
 *   SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_PUBLISHABLE_KEY=… node tests/integration/backend-boundaries.mjs
 * Refuses to run against anything but localhost: it writes synthetic rows and files.
 */
import { randomUUID } from 'node:crypto'
import { accessToken, PASSWORD, STAFF } from '../support/local-accounts.ts'

const url = new URL(process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321')
const key = process.env.SUPABASE_PUBLISHABLE_KEY
if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
  console.error('Solo contra un Supabase local con el seed sintético.')
  process.exit(64)
}
if (!key) {
  console.error('Falta SUPABASE_PUBLISHABLE_KEY.')
  process.exit(64)
}

const OWNER_A = '00000000-0000-4000-8000-0000000000b1'
const ASSET_1 = '10000000-0000-4000-8000-000000000001'
const REV_1 = '20000000-0000-4000-8000-000000000011'
const REV_ASSET_3 = '20000000-0000-4000-8000-000000000031'
const REV_SUBMITTED = '20000000-0000-4000-8000-000000000021'

let failures = 0
let total = 0
function check(name, ok, detail) {
  total += 1
  if (!ok) failures += 1
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` → ${JSON.stringify(detail).slice(0, 300)}`}`,
  )
}

async function call(path, { token, method = 'GET', body, headers = {}, raw } = {}) {
  const response = await fetch(new URL(path, url), {
    method,
    headers: {
      apikey: key,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(raw ? {} : { 'content-type': 'application/json' }),
      ...headers,
    },
    body: raw ?? (body === undefined ? undefined : JSON.stringify(body)),
  })
  const text = await response.text()
  let data = text
  try {
    data = JSON.parse(text)
  } catch {}
  return { status: response.status, data }
}
const signIn = (email) =>
  call('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: { email, password: PASSWORD },
  })
const rpc = (token, name, body) => call(`/rest/v1/rpc/${name}`, { token, method: 'POST', body })
const isEmpty = (r) => r.status === 200 && Array.isArray(r.data) && r.data.length === 0
const denied = (r) => r.status >= 400 && r.status < 500

// --- Auth ---------------------------------------------------------------------------------
const [staffS, aS, bS, noneS] = await Promise.all(
  ['personal.demo', 'propietaria.a', 'propietario.b', 'sin.permisos'].map((u) =>
    signIn(`${u}@tlv.test`),
  ),
)
check(
  'auth: valid sign-in for the four synthetic users',
  [staffS, aS, bS, noneS].every((s) => s.status === 200 && s.data.access_token),
  staffS,
)
const [passwordOnly, a, b, none] = [staffS, aS, bS, noneS].map((s) => s.data.access_token)
check(
  'mfa: staff with only the password reads nothing internal',
  isEmpty(await call('/rest/v1/staff_inventory?select=asset_id', { token: passwordOnly })) &&
    isEmpty(await call('/rest/v1/audit_events?select=id', { token: passwordOnly })),
  'rows',
)
const weak = await rpc(passwordOnly, 'approve_revision', { p_revision_id: REV_SUBMITTED })
check('mfa: staff with only the password cannot approve', weak.data.code === '42501', weak)
const staff = await accessToken(url.href, key, STAFF, true)
check(
  'mfa: with the second factor the staff reads the inventory',
  (await call('/rest/v1/staff_inventory?select=asset_id&limit=1', { token: staff })).data.length ===
    1,
  'rows',
)

const renewed = await call('/auth/v1/token?grant_type=refresh_token', {
  method: 'POST',
  body: { refresh_token: noneS.data.refresh_token },
})
check(
  'auth: refresh token renews the session',
  renewed.status === 200 &&
    renewed.data.access_token &&
    renewed.data.refresh_token !== noneS.data.refresh_token,
  renewed,
)
const out = await call('/auth/v1/logout?scope=local', {
  method: 'POST',
  token: renewed.data.access_token,
})
const afterLogout = await call('/auth/v1/token?grant_type=refresh_token', {
  method: 'POST',
  body: { refresh_token: renewed.data.refresh_token },
})
check(
  'auth: after logout the refresh token is dead',
  out.status === 204 && denied(afterLogout),
  afterLogout,
)
const userAfter = await call('/auth/v1/user', { token: renewed.data.access_token })
check(
  'auth: after logout the access token is no longer accepted by Auth',
  denied(userAfter),
  userAfter,
)

// --- Data isolation -----------------------------------------------------------------------
check(
  'rls: owner B cannot read assets of A',
  isEmpty(await call(`/rest/v1/assets?id=eq.${ASSET_1}`, { token: b })),
  'rows',
)
check(
  'rls: owner B cannot read revisions of A',
  isEmpty(await call(`/rest/v1/asset_revisions?asset_id=eq.${ASSET_1}`, { token: b })),
  'rows',
)
check(
  'rls: owner B cannot read private details of A',
  isEmpty(await call(`/rest/v1/asset_private_details?asset_id=eq.${ASSET_1}`, { token: b })),
  'rows',
)
const patchOther = await call(`/rest/v1/asset_revisions?asset_id=eq.${ASSET_1}`, {
  token: b,
  method: 'PATCH',
  body: { title: 'intruso' },
  headers: { prefer: 'return=representation' },
})
check(
  'rls: owner B cannot modify revisions of A',
  isEmpty(patchOther) || denied(patchOther),
  patchOther,
)
const steal = await call('/rest/v1/assets', {
  token: b,
  method: 'POST',
  body: { kind: 'vehicle', category_code: 'carros', owner_id: OWNER_A },
})
check('rls: owner B cannot create an asset owned by A', denied(steal), steal)
const ownRead = await call(`/rest/v1/assets?id=eq.${ASSET_1}`, { token: a })
check('rls: owner A does read their own asset', ownRead.data.length === 1, ownRead)
const anonRead = await call('/rest/v1/asset_revisions?select=id')
check('rls: anonymous cannot read revisions', denied(anonRead), anonRead)

// --- Privilege escalation -----------------------------------------------------------------
const grant = await call('/rest/v1/staff_members', {
  token: a,
  method: 'POST',
  body: { user_id: OWNER_A, granted_by: 'yo' },
})
check('staff: owner cannot insert their own membership', denied(grant), grant)
await call('/auth/v1/user', {
  token: a,
  method: 'PUT',
  body: { data: { role: 'staff', is_staff: true } },
})
const relogged = (await signIn('propietaria.a@tlv.test')).data.access_token
check(
  'staff: editable metadata grants nothing',
  isEmpty(await call('/rest/v1/audit_events?select=id', { token: relogged })),
  'rows',
)
for (const [name, token] of [
  ['owner of another asset', a],
  ['owner of the asset', b],
  ['user without role', none],
]) {
  const approve = await rpc(token, 'approve_revision', { p_revision_id: REV_SUBMITTED })
  check(
    `workflow: ${name} cannot approve`,
    denied(approve) && approve.data.code === '42501',
    approve,
  )
}
const ownPublish = await rpc(a, 'publish_revision', { p_revision_id: REV_ASSET_3 })
check(
  'workflow: owner cannot publish their own asset',
  ownPublish.data.code === '42501',
  ownPublish,
)
const ownAuth = await rpc(a, 'record_commercial_authorization', {
  p_asset_id: ASSET_1,
  p_agreement_reference: 'x',
})
check(
  'workflow: owner cannot record commercial authorization',
  ownAuth.data.code === '42501',
  ownAuth,
)
const noAuth = await rpc(staff, 'publish_revision', { p_revision_id: REV_ASSET_3 })
check(
  'workflow: publishing requires commercial authorization',
  noAuth.data.code === 'TLV04',
  noAuth,
)
const notApproved = await rpc(staff, 'publish_revision', { p_revision_id: REV_SUBMITTED })
check(
  'workflow: an unapproved revision cannot be published',
  notApproved.data.code === 'TLV02',
  notApproved,
)
const rewrite = await call(`/rest/v1/asset_revisions?id=eq.${REV_1}`, {
  token: a,
  method: 'PATCH',
  body: { asking_price_cop: 1000000 },
  headers: { prefer: 'return=representation' },
})
check(
  'workflow: an approved revision cannot be rewritten',
  isEmpty(rewrite) || denied(rewrite),
  rewrite,
)
const force = await call(`/rest/v1/asset_revisions?id=eq.${REV_SUBMITTED}`, {
  token: b,
  method: 'PATCH',
  body: { status: 'approved' },
})
check('workflow: status is not writable through the API', denied(force), force)

// --- Public projection --------------------------------------------------------------------
const listings = await call('/rest/v1/public_listings?select=*')
const row = listings.data.find?.((l) => l.title.includes('Excavadora'))
check('public: the approved listing is visible', Boolean(row), listings)
check('public: pending price change is not visible', row?.price_cop === 385000000, row)
check(
  'public: no owner, private or internal field is projected',
  row &&
    !Object.keys(row).some((k) =>
      /owner|serial|plate|address|created_by|published_by|note|asset_id|revision/.test(k),
    ),
  row && Object.keys(row),
)

// --- Storage ------------------------------------------------------------------------------
const draft = (
  await call(`/rest/v1/asset_revisions?asset_id=eq.${ASSET_1}&status=eq.draft&select=id`, {
    token: a,
  })
).data[0].id
const jpeg = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.alloc(2000, 1),
  Buffer.from([0xff, 0xd9]),
])
const path = `${OWNER_A}/${ASSET_1}/${draft}/machinery.side/${randomUUID()}.jpg`
const put = (token, bucket, p, raw = jpeg, type = 'image/jpeg', extra = {}) =>
  call(`/storage/v1/object/${bucket}/${p}`, {
    token,
    method: 'POST',
    raw,
    headers: { 'content-type': type, ...extra },
  })
const fresh = (ext = 'jpg') => path.replace(/[^/]+$/, `${randomUUID()}.${ext}`)

const upload = await put(a, 'asset-drafts', path)
check('storage: owner uploads to their open draft', upload.status === 200, upload)
check(
  'storage: owner reads their file',
  (await call(`/storage/v1/object/authenticated/asset-drafts/${path}`, { token: a })).status ===
    200,
)
check(
  'storage: staff reads it for moderation',
  (await call(`/storage/v1/object/authenticated/asset-drafts/${path}`, { token: staff })).status ===
    200,
)
check(
  'mfa: staff with only the password cannot read the file',
  denied(
    await call(`/storage/v1/object/authenticated/asset-drafts/${path}`, { token: passwordOnly }),
  ),
)
check(
  'storage: another owner cannot read it',
  denied(await call(`/storage/v1/object/authenticated/asset-drafts/${path}`, { token: b })),
)
check(
  'storage: anonymous cannot read it',
  denied(await call(`/storage/v1/object/asset-drafts/${path}`)),
)
check(
  'storage: not reachable through a public URL',
  denied(await call(`/storage/v1/object/public/asset-drafts/${path}`)),
)
const cross = await put(b, 'asset-drafts', fresh())
check('storage: another owner cannot upload into it', denied(cross), cross)
const anonPut = await put(undefined, 'asset-drafts', fresh())
check('storage: anonymous cannot upload', denied(anonPut), anonPut)
const locked = await put(
  a,
  'asset-drafts',
  path.replace(draft, REV_1).replace(/[^/]+$/, `${randomUUID()}.jpg`),
)
check('storage: no uploads into an approved revision', denied(locked), locked)
const over = await put(a, 'asset-drafts', path, jpeg, 'image/jpeg', { 'x-upsert': 'true' })
check('storage: overwriting in place is rejected', denied(over), over)
const big = await put(a, 'asset-drafts', fresh(), Buffer.alloc(15 * 1024 * 1024 + 1024, 1))
check('storage: files over 15 MiB are rejected', denied(big), big)
const svg = await put(a, 'asset-drafts', fresh('jpg'), Buffer.from('<svg/>'), 'image/svg+xml')
check('storage: SVG is rejected', denied(svg), svg)
for (const [who, token] of [
  ['owner', a],
  ['staff session', staff],
  ['anonymous', undefined],
]) {
  const pub = await put(token, 'listing-media', `${ASSET_1}/${randomUUID()}.jpg`)
  check(`storage: ${who} cannot write to the public bucket`, denied(pub), pub)
}
await call(`/storage/v1/object/asset-drafts/${path}`, {
  token: b,
  method: 'DELETE',
  raw: undefined,
  headers: {},
})
await call('/storage/v1/object/asset-drafts', {
  token: b,
  method: 'DELETE',
  body: { prefixes: [path] },
})
check(
  'storage: another owner cannot delete it',
  (await call(`/storage/v1/object/authenticated/asset-drafts/${path}`, { token: a })).status ===
    200,
)
await call('/storage/v1/object/asset-drafts', {
  token: a,
  method: 'DELETE',
  body: { prefixes: [path] },
})
check(
  'storage: owner deletes from an open draft',
  denied(await call(`/storage/v1/object/authenticated/asset-drafts/${path}`, { token: a })),
)

// --- Public sign-up (open locally, closed on the hosted project until it is authorised) -------
{
  const signUp = (email, data) =>
    call('/auth/v1/signup', { method: 'POST', body: { email, password: PASSWORD, data } })
  const email = `intruso-${randomUUID()}@tlv.test`
  const fresh = await signUp(email, { display_name: 'Prueba', role: 'staff', is_staff: true })
  check(
    'auth: signing up gives no session until the e-mail is confirmed',
    fresh.status === 200 && !fresh.data.access_token,
    fresh,
  )
  const early = await signIn(email)
  check('auth: an unconfirmed account cannot sign in', denied(early), early)
  const known = await signUp('propietaria.a@tlv.test', {})
  check(
    'auth: signing up with a known e-mail does not reveal it',
    known.status === 200 && !known.data.access_token,
    known,
  )
}

console.log(`\n${total - failures}/${total} ok`)
process.exit(failures ? 1 : 0)
