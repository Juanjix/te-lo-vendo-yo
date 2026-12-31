import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { totp } from '../../../tests/support/local-accounts.ts'
import { accounts, assertDemoTarget, BASE } from '../target.mjs'

/**
 * Shared pieces of the showcase dataset (Addendum 02): where it may run, the team's session and the
 * dataset files. Everything goes through the same database functions the screens call, with the
 * team's session and its second factor: no service key, no direct SQL, no switched-off rule.
 */
export const PRODUCTION_PROJECT = 'bzggkesckrblfwgtwidt'
const LOCAL_HOSTS = ['localhost', '127.0.0.1']
const here = new URL('../dataset/', import.meta.url)
export const load = (name) => JSON.parse(readFileSync(new URL(`${name}.json`, here), 'utf8'))

/** Bogotá's date, plus some days. Every date of the dataset is relative to the day it is loaded. */
export const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(
  new Date(),
)
export const plus = (days) =>
  new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10)

/** Same name, same key: a second run repeats no operation. */
export function keyFor(name) {
  const h = createHash('sha1').update(`tlv-showcase-v1:${name}`).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}

/**
 * Refuses production with three independent checks, and Staging unless it is named twice:
 *  1. the app's security policy names its database: never the production project;
 *  2. SUPABASE_URL must be that same database, and never the production project;
 *  3. outside this computer, TLV_DEMO_STAGING_PROJECT and TLV_SHOWCASE_CONFIRM must name it.
 * NODE_ENV is not trusted for any of this.
 *
 * The only way into production is `productionCatalog`, which the caller passes when the operator
 * asked for the catalog-only load (--production-catalog). Then the app must be the official URL,
 * its policy and SUPABASE_URL must both name the production project, and TLV_SHOWCASE_PRODUCTION
 * must confirm it (see ../target.mjs). The result says `production: true`, and the caller must
 * restrict itself to the catalog.
 */
export async function guardTarget({ productionCatalog = false } = {}) {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) throw new Error('Faltan SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY.')
  if (url.includes(PRODUCTION_PROJECT) && !productionCatalog)
    throw new Error('SUPABASE_URL es PRODUCCIÓN. No se carga.')
  const where = await assertDemoTarget({ productionCatalog })
  const policy = (await fetch(`${BASE}/`, { redirect: 'manual' })).headers.get(
    'content-security-policy',
  )
  const appOrigin = /img-src[^;]*?(https?:\/\/[^/;\s]+)\/storage/.exec(policy ?? '')?.[1]
  const database = new URL(url)
  if (!appOrigin || new URL(appOrigin).host !== database.host)
    throw new Error(`La app usa ${appOrigin ?? 'otra base'} y SUPABASE_URL es ${database.host}.`)
  const local = LOCAL_HOSTS.includes(database.hostname)
  if (!local) {
    const ref = database.hostname.split('.')[0]
    if (ref === PRODUCTION_PROJECT) {
      if (where !== 'production') throw new Error('Es PRODUCCIÓN. No se carga.')
      return { url, key, local, production: true }
    }
    if (where === 'production') throw new Error('La app es producción y SUPABASE_URL no.')
    if (process.env.TLV_DEMO_STAGING_PROJECT !== ref)
      throw new Error(`Para Staging, nombrá el proyecto: TLV_DEMO_STAGING_PROJECT=${ref}.`)
    if (process.env.TLV_SHOWCASE_CONFIRM !== `cargar-demo-en-${ref}`)
      throw new Error(`Confirmá el destino: TLV_SHOWCASE_CONFIRM=cargar-demo-en-${ref}.`)
  }
  return { url, key, local, production: false }
}

/** The team member's session through the real Auth API, raised to aal2 with the second factor. */
async function staffToken({ url, key, local }) {
  const { staff, code } = accounts()
  const post = async (path, body, token) => {
    const response = await fetch(new URL(`/auth/v1/${path}`, url), {
      method: 'POST',
      headers: {
        apikey: key,
        'content-type': 'application/json',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(`No se pudo ingresar como equipo (${path}).`)
    return data
  }
  const session = await post('token?grant_type=password', {
    email: staff.email,
    password: staff.password,
  })
  const factor = session.user.factors?.find((f) => f.status === 'verified')
  if (!factor) throw new Error('La cuenta del equipo no tiene segundo factor.')
  const challenge = await post(`factors/${factor.id}/challenge`, {}, session.access_token)
  const raised = await post(
    `factors/${factor.id}/verify`,
    { challenge_id: challenge.id, code: local ? totp() : code() },
    session.access_token,
  )
  return raised.access_token
}

export class ApiError extends Error {
  constructor(fn, data) {
    super(`${fn}: ${data?.message ?? JSON.stringify(data)}`)
    this.code = data?.code
    this.details = data?.details
  }
}

/** Database access with the team's session (`team`) or as an anonymous visitor (`visitor`). */
/**
 * `tokenSource`, when given, returns the team's current access token (a session a person opened by
 * hand in the browser, see sessionToken); otherwise the script signs in with the account variables.
 */
export async function connect(target, tokenSource) {
  const fixed = tokenSource ? null : await staffToken(target)
  const current = async () => fixed ?? (await tokenSource())
  const call = (staff) => async (fn, body) => {
    const bearer = staff ? await current() : null
    const response = await fetch(`${target.url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: {
        apikey: target.key,
        ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new ApiError(fn, data)
    return data
  }
  const read = async (table, query) => {
    const response = await fetch(`${target.url}/rest/v1/${table}?${query}`, {
      headers: { apikey: target.key, authorization: `Bearer ${await current()}` },
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) throw new ApiError(table, data)
    return data
  }
  return {
    rpc: call(true),
    visitor: call(false),
    read,
    one: async (table, query) => (await read(table, `${query}&limit=2`))[0] ?? null,
  }
}

/**
 * The access token of the session a person opened by hand in this browser context: read from the
 * app's session cookie in memory, never written anywhere. It must carry the second factor (aal2).
 * Close to expiring, a page of the panel is opened so the app's proxy refreshes the cookie.
 */
export async function sessionToken(context, base) {
  const read = async () => {
    const parts = (await context.cookies(base))
      .filter((c) => /^sb-[a-z0-9]+-auth-token(\.\d+)?$/.test(c.name))
      .sort((a, b) => Number(a.name.split('.')[1] ?? 0) - Number(b.name.split('.')[1] ?? 0))
    if (!parts.length) throw new Error('No hay sesión del equipo en el navegador.')
    const raw = parts.map((c) => c.value).join('')
    const json = raw.startsWith('base64-')
      ? Buffer.from(raw.slice(7), 'base64url').toString('utf8')
      : decodeURIComponent(raw)
    const token = JSON.parse(json).access_token
    const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))
    if (claims.aal !== 'aal2') throw new Error('La sesión no tiene el segundo factor (aal2).')
    return { token, exp: claims.exp }
  }
  let session = await read()
  if (session.exp - Date.now() / 1000 < 300) {
    const page = await context.newPage()
    await page.goto(`${base}/admin/inventario`)
    await page.close()
    session = await read()
    if (session.exp - Date.now() / 1000 < 60) throw new Error('La sesión del equipo venció.')
  }
  return session.token
}

export const eq = (value) => `eq.${encodeURIComponent(value)}`

/** Every asset of the dataset, machinery first, with its kind. */
export function datasetAssets() {
  const machinery = load('machinery')
  const vehicles = load('vehicles')
  return [
    ...machinery.assets.map((a) => ({ ...a, kind: 'machinery', listed: true })),
    ...vehicles.assets.map((a) => ({ ...a, kind: 'vehicle', listed: true })),
    ...machinery.historical.map((a) => ({ ...a, listed: false })),
    ...vehicles.historical.map((a) => ({ ...a, listed: false })),
  ]
}

/** Draft content in the shape of the editor (save_managed_draft). Plates and serials stay private. */
export function draftContent(asset) {
  const content = {
    title: asset.title,
    description: asset.description,
    known_defects: asset.known_defects ?? '',
    brand: asset.brand,
    model: asset.model,
    year: asset.year,
    condition: asset.condition,
    operating_state: asset.operating_state,
    maintenance: asset.maintenance,
    location_department: asset.department,
    location_city: asset.city,
    asking_price_cop: asset.price,
    price_visibility: asset.price_visibility,
    serial_or_vin: `DEMO-${asset.key.toUpperCase()}-0000`,
    plate: asset.kind === 'vehicle' ? `DEM${asset.key.slice(1).padStart(3, '0')}` : null,
    private_address: null,
  }
  if (asset.kind === 'machinery') {
    content.hours_used = asset.hours_used ?? null
    content.usage_unknown = asset.hours_used == null
    content.operating_weight_kg = asset.operating_weight_kg ?? null
    content.attachments = asset.attachments ?? ''
    // Optional technical data: only what the dataset verified; missing stays empty.
    content.engine_model = asset.engine_model ?? ''
    content.net_power_kw = asset.net_power_kw ?? null
  } else {
    content.mileage_km = asset.mileage_km
    content.transmission = asset.transmission
    content.fuel = asset.fuel
    content.documents_up_to_date = asset.documents_up_to_date
    content.drivetrain = asset.drivetrain ?? null
    content.engine_cc = asset.engine_cc ?? null
    content.color = asset.color ?? ''
  }
  return content
}

/** Photos of one asset, in gallery order, from the media manifest. */
export function photosOf(assetKey) {
  return load('media-manifest')
    .photos.filter((p) => p.asset === assetKey)
    .sort((a, b) => a.order - b.order)
}
