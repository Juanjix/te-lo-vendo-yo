/**
 * Takes the showcase dataset out of sight (Addendum 02), touching only its own records: titles that
 * start with «Demo · » and the synthetic phones +57 601 000 01NN. Without --yes it only lists.
 *
 *   node scripts/demo/cleanup-showcase.mjs          what it would do
 *   node scripts/demo/cleanup-showcase.mjs --yes    does it
 *
 * It deletes nothing: histories only grow (sales, payments, events), and no TRUNCATE or reset is
 * ever run on a shared database. It withdraws the listings, archives the assets, closes the open
 * conversations and cancels pending follow-ups. A fully empty database is a local reset
 * (scripts/demo/reset.sh) or, in Staging, a new project or branch.
 */
import { ApiError, connect, guardTarget } from './showcase/lib.mjs'

const doIt = process.argv.includes('--yes')
// Production holds only the demonstration catalog: --production-catalog withdraws it (RFC «Production
// Deployment & Demo Catalog Migration»). The same double confirmation as the load is required.
const target = await guardTarget({
  productionCatalog: process.argv.includes('--production-catalog'),
})
const db = await connect(target)
const DEMO_PHONES = 'like.%2B5760100001*'
const NOTE = 'Limpieza del dataset de demostración.'
let planned = 0
let failed = 0

async function step(label, fn, body) {
  planned++
  if (!doIt) return console.log(`(simulación) ${label}`)
  try {
    await db.rpc(fn, body)
    console.log(`· ${label}`)
  } catch (error) {
    failed++
    console.log(`✗ ${label}: ${error instanceof ApiError ? error.message : error}`)
  }
}

const inventory = await db.read('staff_inventory', 'title=like.Demo%20%C2%B7*&select=*')
const demoAssets = new Set(inventory.map((row) => row.asset_id))

for (const reservation of await db.read('reservations', 'status=eq.active&select=*'))
  if (demoAssets.has(reservation.asset_id))
    await step('reserva terminada', 'end_reservation', {
      p_reservation_id: reservation.id,
      p_reason: NOTE,
    })

for (const f of await db.read('follow_ups', 'action=like.*(demo)&status=eq.pending&select=id'))
  await step('seguimiento cancelado', 'cancel_follow_up', { p_follow_up_id: f.id })

const open = await db.read(
  'opportunities',
  `buyer_phone_e164=${DEMO_PHONES}&stage=not.in.(won,lost)&select=id,asset_id`,
)
for (const o of open.filter((x) => demoAssets.has(x.asset_id)))
  await step('oportunidad cerrada', 'close_opportunity', {
    p_opportunity_id: o.id,
    p_reason: 'other',
    p_note: NOTE,
  })

for (const row of inventory.filter((r) => r.listing_status === 'published'))
  await step(`publicación retirada: ${row.title}`, 'withdraw_listing', { p_asset_id: row.asset_id })
for (const row of inventory.filter((r) => ['available', 'reserved'].includes(r.availability)))
  await step(`activo archivado: ${row.title}`, 'set_asset_availability', {
    p_asset_id: row.asset_id,
    p_availability: 'withdrawn',
  })

const prospects = await db.read(
  'owner_prospects',
  `phone_e164=${DEMO_PHONES}&stage=not.in.(contracted,lost)&select=id,name`,
)
for (const p of prospects)
  await step(`prospecto cerrado: ${p.name}`, 'close_prospect', {
    p_prospect_id: p.id,
    p_reason: 'other',
    p_note: NOTE,
  })

const leads = await db.read(
  'leads',
  `phone_e164=${DEMO_PHONES}&status=neq.archived&opportunity_id=is.null&select=id`,
)
for (const lead of leads)
  await step('consulta archivada', 'set_lead_status', { p_lead_id: lead.id, p_status: 'archived' })

console.log(
  doIt
    ? `Listo: ${planned - failed} pasos hechos, ${failed} rechazados por la base.`
    : `${planned} pasos. Para hacerlos: --yes. Para vaciar la base local: scripts/demo/reset.sh.`,
)
process.exit(failed ? 1 : 0)
