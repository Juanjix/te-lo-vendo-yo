import { accessToken, STAFF } from './local-accounts'

/** Direct client of the local API: fixtures and manipulation attempts. */
export const API = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321'
export const KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? ''

/** One token per account and process: verifying the same factor in parallel makes Auth fail. */
const tokens = new Map<string, Promise<string>>()
function tokenFor(email: string, secondFactor: boolean, session: string): Promise<string> {
  const id = `${email} ${secondFactor} ${session}`
  const open = async () => {
    for (let attempt = 1; ; attempt++)
      try {
        return await accessToken(API, KEY, email, secondFactor)
      } catch (error) {
        if (attempt === 4) throw error
        await new Promise((resolve) => setTimeout(resolve, 300 * attempt))
      }
  }
  if (!tokens.has(id)) tokens.set(id, open())
  return tokens.get(id)!
}

/** `session` opens another independent sign-in of the same account: a second tab or device. */
export async function api(email: string | null, secondFactor = email === STAFF, session = '') {
  const token = email ? await tokenFor(email, secondFactor, session) : null
  return async (path: string, body?: unknown, method = body ? 'POST' : 'GET') => {
    const response = await fetch(`${API}/rest/v1/${path}`, {
      method,
      headers: {
        apikey: KEY,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        'content-type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    return { status: response.status, data: await response.json().catch(() => null) }
  }
}
export type Api = Awaited<ReturnType<typeof api>>

/** Runs an operation that has to work: fixtures. */
export async function must<T = string>(client: Api, path: string, body?: unknown): Promise<T> {
  const { status, data } = await client(path, body)
  if (status >= 300) throw new Error(`${path}: ${JSON.stringify(data)}`)
  return data as T
}

/** A published synthetic asset without photos, through the same functions the panel uses. */
export async function publishedAsset(staff: Api, kind: 'machinery' | 'vehicle', title: string) {
  const id = await must(staff, 'rpc/create_managed_asset', {
    p_kind: kind,
    p_category_code: kind === 'machinery' ? 'excavadoras-orugas' : 'camionetas',
    p_title: title,
  })
  const [revision] = await must<{ id: string; updated_at: string }[]>(
    staff,
    `asset_revisions?asset_id=eq.${id}&select=id,updated_at`,
  )
  await must(staff, 'rpc/save_managed_draft', {
    p_revision_id: revision!.id,
    p_expected_version: revision!.updated_at,
    p_content: {
      title,
      brand: 'Marca de ejemplo',
      model: 'Demo',
      year: 2020,
      condition: 'good',
      asking_price_cop: 385_000_000,
      price_visibility: 'shown',
      location_department: 'Antioquia',
      location_city: 'Medellín',
      ...(kind === 'machinery'
        ? { hours_used: 6200 }
        : { mileage_km: 88_000, transmission: 'manual', fuel: 'diesel' }),
    },
  })
  await must(staff, 'rpc/submit_revision', { p_revision_id: revision!.id })
  await must(staff, 'rpc/approve_revision', { p_revision_id: revision!.id })
  await must(staff, 'rpc/record_commercial_authorization', {
    p_asset_id: id,
    p_agreement_reference: 'ACUERDO-SINTETICO',
  })
  const slug = await must(staff, 'rpc/publish_revision', { p_revision_id: revision!.id })
  return { id, slug, path: `/${kind === 'machinery' ? 'maquinaria' : 'vehiculos'}/${slug}` }
}

export const randomPhone = () => `+5731${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`
