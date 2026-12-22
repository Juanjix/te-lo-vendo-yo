/**
 * Checks the showcase dataset against what the guide promises (Addendum 02). Reads only.
 *
 *   node scripts/demo/verify-showcase.mjs [--json archivo.json]
 *
 * Exits with 1 if any check fails. Every figure is read from the database, never assumed.
 */
import { writeFileSync } from 'node:fs'
import { connect, datasetAssets, guardTarget, load } from './showcase/lib.mjs'

const args = process.argv.slice(2)
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null
const target = await guardTarget()
const db = await connect(target)
const checks = []
const check = (name, ok, detail = '') => {
  checks.push({ name, ok: Boolean(ok), detail: String(detail) })
  console.log(`${ok ? '✓' : '✗'} ${name}${detail === '' ? '' : ` — ${detail}`}`)
}
const tally = (rows, field) =>
  rows.reduce((acc, row) => ({ ...acc, [row[field]]: (acc[row[field]] ?? 0) + 1 }), {})
const DEMO_PHONES = 'like.%2B5760100001*'

// What a visitor sees: the anonymous view, without the team's session.
const visitor = async (table, query) => {
  const response = await fetch(`${target.url}/rest/v1/${table}?${query}`, {
    headers: { apikey: target.key },
  })
  return response.json()
}

const assets = datasetAssets()
const listed = assets.filter((a) => a.listed)
const historical = assets.filter((a) => !a.listed)
const inventory = await db.read('staff_inventory', 'title=like.Demo%20%C2%B7*&select=*')
const byTitle = Object.fromEntries(inventory.map((row) => [row.title, row]))

const publicRows = await visitor('public_listings', 'title=like.Demo%20%C2%B7*&select=*')
check(
  '20 publicaciones demo visibles para un visitante',
  publicRows.length === 20,
  publicRows.length,
)
check(
  '10 de maquinaria y 10 de vehículos',
  publicRows.filter((r) => r.kind === 'machinery').length === 10 &&
    publicRows.filter((r) => r.kind === 'vehicle').length === 10,
  JSON.stringify(tally(publicRows, 'kind')),
)
const missing = listed.filter((a) => !publicRows.some((r) => r.title === a.title))
check(
  'cada activo del dataset está publicado',
  missing.length === 0,
  missing.map((a) => a.key),
)
const media = await visitor('public_listing_media', 'select=*')
const photoCounts = publicRows.map((row) => media.filter((m) => m.slug === row.slug).length)
check(
  'cada publicación tiene de 3 a 5 fotos públicas',
  photoCounts.every((n) => n >= 3 && n <= 5),
  photoCounts.join(','),
)
const manifest = load('media-manifest').photos
check(
  'el manifiesto de medios cubre las 20 publicaciones con 3 a 5 fotos',
  listed.every((a) => {
    const n = manifest.filter((p) => p.asset === a.key).length
    return n >= 3 && n <= 5
  }),
  `${manifest.length} fotos`,
)
check(
  'ninguno de los 20 activos publicados está vendido',
  listed.every((a) => byTitle[a.title] && byTitle[a.title].availability !== 'sold'),
  JSON.stringify(
    tally(
      listed.map((a) => byTitle[a.title] ?? {}),
      'availability',
    ),
  ),
)
check(
  'las ventas usan activos adicionales que no se ven en el catálogo',
  historical.every(
    (a) =>
      byTitle[a.title]?.availability === 'sold' && !publicRows.some((r) => r.title === a.title),
  ),
  historical.map((a) => `${a.key}:${byTitle[a.title]?.availability}`).join(','),
)

const prospects = await db.read('owner_prospects', `phone_e164=${DEMO_PHONES}&select=*`)
check('20 prospectos (12 propietarios y 8 más)', prospects.length === 20, prospects.length)
check(
  'etapas variadas del embudo de captación',
  Object.keys(tally(prospects, 'stage')).length >= 5,
  JSON.stringify(tally(prospects, 'stage')),
)
const prospectIds = prospects.map((p) => p.id)
const inIds = (ids) => `in.(${ids.join(',')})`
const proposals = await db.read('service_proposals', `prospect_id=${inIds(prospectIds)}&select=*`)
check('8 propuestas', proposals.length === 8, JSON.stringify(tally(proposals, 'status')))
const orders = await db.read('service_order_board', `prospect_id=${inIds(prospectIds)}&select=*`)
check('5 órdenes de servicio', orders.length === 5, JSON.stringify(tally(orders, 'payment_status')))

const packages = await db.read('service_packages', 'active=eq.true&select=*')
check(
  'el precio de cada orden es el del catálogo de la base',
  orders.every(
    (o) =>
      Number(packages.find((p) => p.machine_count === o.machine_count)?.price) === Number(o.amount),
  ),
  orders.map((o) => `${o.machine_count}→${o.amount}`).join(' · '),
)
const items = await db.read(
  'service_order_items',
  `order_id=${inIds(orders.map((o) => o.id))}&select=*`,
)
const vehicleIds = inventory.filter((r) => r.kind === 'vehicle').map((r) => r.asset_id)
check(
  'ningún vehículo lleva el precio del servicio de maquinaria',
  items.every((i) => !vehicleIds.includes(i.asset_id)),
  `${items.filter((i) => i.asset_id).length} máquinas vinculadas`,
)
check(
  'solo arrancan máquinas de órdenes cobradas completas',
  items
    .filter((i) => i.status !== 'waiting')
    .every((i) => orders.find((o) => o.id === i.order_id)?.payment_status === 'paid'),
  JSON.stringify(tally(items, 'status')),
)

const leads = await db.read('leads', `phone_e164=${DEMO_PHONES}&select=*`)
const buyerPhones = new Set(leads.map((l) => l.phone_e164))
check('30 consultas', leads.length === 30, JSON.stringify(tally(leads, 'status')))
check('15 compradores', buyerPhones.size === 15, buyerPhones.size)
const opportunities = await db.read('opportunities', `buyer_phone_e164=${DEMO_PHONES}&select=*`)
const stages = tally(opportunities, 'stage')
check(
  '6 negociaciones (una con reserva)',
  (stages.negotiating ?? 0) + (stages.reserved ?? 0) === 6 && stages.reserved === 1,
  JSON.stringify(stages),
)
const followUps = await db.read('follow_ups', 'action=like.*(demo)&status=eq.pending&select=*')
check('15 seguimientos pendientes', followUps.length === 15, followUps.length)

const sales = await db.read(
  'sales',
  `asset_id=${inIds(historical.map((a) => byTitle[a.title]?.asset_id).filter(Boolean))}&select=*`,
)
check('3 ventas cerradas', sales.length === 3, JSON.stringify(tally(sales, 'attribution')))
const commissions = await db.read(
  'commissions',
  `sale_id=${inIds(sales.map((s) => s.id))}&status=neq.void&select=*`,
)
const terms = await db.read('commission_terms', 'select=*&order=effective_from.desc')
const commissionOk = commissions.every((c) => {
  const sale = sales.find((s) => s.id === c.sale_id)
  const rate = terms.find((t) => t.effective_from <= sale.closed_on)?.rate_bp
  return (
    sale.attribution === 'tlv' &&
    c.rate_bp === rate &&
    Number(c.amount) === (Number(sale.final_price) * rate) / 10_000
  )
})
check(
  'comisión solo en la venta atribuida a TE LO VENDO YO, con la tasa de commission_terms',
  commissions.length === sales.filter((s) => s.attribution === 'tlv').length && commissionOk,
  commissions.map((c) => `${c.rate_bp} pb · ${c.amount}`).join(','),
)
check(
  'ningún correo o teléfono fuera de los rangos sintéticos',
  prospects.every((p) => !p.email || p.email.endsWith('@tlv.test')),
)

const indexed = await fetch(`${process.env.TLV_DEMO_URL ?? 'http://localhost:3000'}/robots.txt`)
check('la app de demo no se deja indexar', (await indexed.text()).includes('Disallow: /'))

const failed = checks.filter((c) => !c.ok)
if (jsonOut)
  writeFileSync(jsonOut, JSON.stringify({ at: new Date().toISOString(), checks }, null, 2))
console.log(failed.length ? `${failed.length} comprobaciones fallaron.` : 'Todo en orden.')
process.exit(failed.length ? 1 : 0)
