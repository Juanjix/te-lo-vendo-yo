import { PASSWORD, totp } from '../../tests/support/local-accounts.ts'

/**
 * Where the demo runs. What matters is the database behind the app, and the app declares it in its
 * security policy. Local by default; Staging only when its project is named. Production only for
 * the demonstration catalog (listings and their photos, nothing commercial), and only when the
 * calling script allows it AND the operator names it: the written exception of the RFC «Production
 * Deployment & Demo Catalog Migration» (2026-12-31). Every other demo script refuses production.
 */
const PRODUCTION_PROJECT = 'bzggkesckrblfwgtwidt'
export const PRODUCTION_APP = 'https://te-lo-vendo-yo.vercel.app'
export const PRODUCTION_CATALOG_CONFIRM = `solo-catalogo-demo-en-${PRODUCTION_PROJECT}`
export const BASE = (process.env.TLV_DEMO_URL ?? 'http://localhost:3000').replace(/\/$/, '')
let local = false

/** Returns 'production' only in the catalog-only exception; otherwise 'local' or 'staging'. */
export async function assertDemoTarget({ productionCatalog = false } = {}) {
  const response = await fetch(`${BASE}/`, { redirect: 'manual' })
  const policy = response.headers.get('content-security-policy') ?? ''
  const origin = /img-src[^;]*?(https?:\/\/[^/;\s]+)\/storage/.exec(policy)?.[1]
  if (!origin) throw new Error('No se pudo saber qué base usa la app. La demo no se carga.')
  const { hostname } = new URL(origin)
  if (policy.includes(PRODUCTION_PROJECT)) {
    if (!productionCatalog)
      throw new Error('Esta app usa la base de PRODUCCIÓN. La demo no se carga ahí.')
    if (process.env.TLV_SHOWCASE_PRODUCTION !== PRODUCTION_CATALOG_CONFIRM)
      throw new Error(
        `Es PRODUCCIÓN. Solo el catálogo, y confirmándolo: TLV_SHOWCASE_PRODUCTION=${PRODUCTION_CATALOG_CONFIRM}.`,
      )
    if (BASE !== PRODUCTION_APP) throw new Error(`En producción, la app es ${PRODUCTION_APP}.`)
    if (hostname.split('.')[0] !== PRODUCTION_PROJECT)
      throw new Error('La política de la app no coincide con el proyecto de producción.')
    local = false
    console.log(`Destino: PRODUCCIÓN (${hostname}), solo el catálogo de demostración.`)
    return 'production'
  }
  local = ['localhost', '127.0.0.1'].includes(hostname)
  if (!local && process.env.TLV_DEMO_STAGING_PROJECT !== hostname.split('.')[0])
    throw new Error(
      `La app usa la base ${hostname}. Si es Staging, repetí con TLV_DEMO_STAGING_PROJECT=<su referencia>.`,
    )
  console.log(local ? 'Destino: base local.' : `Destino: Staging (${hostname}).`)
  return local ? 'local' : 'staging'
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
