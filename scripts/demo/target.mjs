import { PASSWORD, totp } from '../../tests/support/local-accounts.ts'

/**
 * Where the demo runs. What matters is the database behind the app, and the app declares it in its
 * security policy. Local by default; Staging only when its project is named; production never.
 */
const PRODUCTION_PROJECT = 'bzggkesckrblfwgtwidt'
export const BASE = (process.env.TLV_DEMO_URL ?? 'http://localhost:3000').replace(/\/$/, '')
let local = false

export async function assertDemoTarget() {
  const response = await fetch(`${BASE}/`, { redirect: 'manual' })
  const policy = response.headers.get('content-security-policy') ?? ''
  const origin = /img-src[^;]*?(https?:\/\/[^/;\s]+)\/storage/.exec(policy)?.[1]
  if (!origin) throw new Error('No se pudo saber qué base usa la app. La demo no se carga.')
  const { hostname } = new URL(origin)
  if (policy.includes(PRODUCTION_PROJECT))
    throw new Error('Esta app usa la base de PRODUCCIÓN. La demo no se carga ahí.')
  local = ['localhost', '127.0.0.1'].includes(hostname)
  if (!local && process.env.TLV_DEMO_STAGING_PROJECT !== hostname.split('.')[0])
    throw new Error(
      `La app usa la base ${hostname}. Si es Staging, repetí con TLV_DEMO_STAGING_PROJECT=<su referencia>.`,
    )
  console.log(local ? 'Destino: base local.' : `Destino: Staging (${hostname}).`)
}

const value = (name, localValue) => {
  const found = process.env[name] ?? (local ? localValue : undefined)
  if (!found) throw new Error(`Falta la variable ${name}.`)
  return found
}
/** Read when used: the showcase load signs in only as the team, so Staging needs no owner account. */
export const accounts = () => ({
  get owner() {
    return {
      email: value('TLV_DEMO_OWNER_EMAIL', 'propietaria.demo@tlv.test'),
      password: value('TLV_DEMO_OWNER_PASSWORD', PASSWORD),
    }
  },
  get staff() {
    return {
      email: value('TLV_DEMO_STAFF_EMAIL', 'equipo.demo@tlv.test'),
      password: value('TLV_DEMO_STAFF_PASSWORD', PASSWORD),
    }
  },
  code: () => (local ? totp() : totp(value('TLV_DEMO_STAFF_TOTP_SECRET'))),
})
