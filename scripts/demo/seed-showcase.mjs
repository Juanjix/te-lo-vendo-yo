/**
 * Showcase dataset (RFC-006.2A, Addendum 02): 20 published listings with licensed photos and a
 * working commercial week around them. Local database or a named Staging project; never production.
 * Guide: docs/operations/demo-dataset-guide.md
 *
 *   node scripts/demo/showcase/fetch-media.mjs            photos, once (outside Git)
 *   node scripts/demo/seed-showcase.mjs [--photos .demo-media/showcase] [--only assets|commerce]
 *
 * Idempotent: every step first reads what exists and only does what is missing, and every operation
 * that takes a key gets the same key on every run. Running it twice changes nothing the second time.
 */
/*
 * Production, catalog only (RFC «Production Deployment & Demo Catalog Migration», 2026-12-31):
 *
 *   TLV_DEMO_URL=https://te-lo-vendo-yo.vercel.app \
 *   TLV_SHOWCASE_PRODUCTION=solo-catalogo-demo-en-<ref> \
 *   node scripts/demo/seed-showcase.mjs --production-catalog --only assets [--dry-run]
 *
 * Only the 20 listed assets with their photos, through the team's screens and functions: no owners,
 * prospects, proposals, orders, payments, offers, reservations, sales or commissions, and none of
 * the historical (sold) assets. --dry-run reads and lists, and writes nothing.
 *
 * --manual-sign-in opens a visible browser where a person of the team signs in by hand (password
 * and code typed by them); the script then uses that session in memory: no password or TOTP key is
 * given to it or stored. With --dry-run and TLV_SHOWCASE_GO_FILE, it lists, then waits until that
 * file holds «cargar» and loads in the same session.
 */
import { existsSync, readFileSync } from 'node:fs'
import { INQUIRY_CONSENT } from '../../src/config/consents.ts'
import { staffSignIn } from './flows.mjs'
import {
  connect,
  datasetAssets,
  draftContent,
  eq,
  guardTarget,
  keyFor,
  load,
  photosOf,
  plus,
  sessionToken,
  today,
} from './showcase/lib.mjs'
import { DESKTOP, openStage } from './stage.mjs'
import { BASE } from './target.mjs'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const at = args.indexOf(name)
  return at < 0 ? fallback : args[at + 1]
}
const PHOTOS = option('--photos', '.demo-media/showcase')
const ONLY = option('--only', 'all')
// Only some assets, for a first try: --keys m01,v01 (skips the commercial part).
const KEYS = option('--keys', '').split(',').filter(Boolean)
const log = (...parts) => console.log('·', ...parts)
const counts = { created: 0, kept: 0 }
const did = (what) => {
  counts.created++
  log(what)
}

const PRODUCTION_CATALOG = args.includes('--production-catalog')
const DRY_RUN = args.includes('--dry-run')
const target = await guardTarget({ productionCatalog: PRODUCTION_CATALOG })
if (target.production && (ONLY !== 'assets' || KEYS.length))
  throw new Error('En producción solo se carga el catálogo completo: --only assets, sin --keys.')
if (DRY_RUN && !target.production) throw new Error('--dry-run es para la carga en producción.')
const MANUAL = args.includes('--manual-sign-in')
const GO_FILE = process.env.TLV_SHOWCASE_GO_FILE
let manualStage = null
if (MANUAL) {
  manualStage = await openStage({ ...DESKTOP, scale: 1 }, { pace: 0, headed: true })
  manualStage.page.on('close', () => console.log('La ventana del navegador se cerró.'))
  await manualStage.page.goto(`${BASE}/admin/ingresar`)
  console.log(
    'Ingresá con tu cuenta del equipo en la ventana del navegador: correo, contraseña y código. Espero hasta 20 minutos.',
  )
  await manualStage.page.getByTestId('staff-area').waitFor({ timeout: 20 * 60_000 })
  await sessionToken(manualStage.page.context(), BASE)
  console.log('Sesión del equipo con segundo factor: lista.')
}
const db = await connect(
  target,
  manualStage ? () => sessionToken(manualStage.page.context(), BASE) : undefined,
)
// Historical assets exist only to be sold in the commercial week: never in production.
const assets = datasetAssets().filter((a) => !target.production || a.listed)
const byKey = Object.fromEntries(assets.map((a) => [a.key, a]))
const owners = Object.fromEntries(load('owners').owners.map((o) => [o.key, o]))
const commercial = load('commercial')
const ids = {} // asset key -> asset id

// ------------------------------------------------------------------ inventory

const inventoryOf = (asset) => db.one('staff_inventory', `title=${eq(asset.title)}&select=*`)

async function ensureAsset(asset, stage) {
  let row = await inventoryOf(asset)
  if (!row) {
    await db.rpc('create_managed_asset', {
      p_kind: asset.kind,
      p_category_code: asset.category,
      p_title: asset.title,
    })
    did(`activo creado: ${asset.title}`)
    row = await inventoryOf(asset)
  }
  ids[asset.key] = row.asset_id
  const revision = row.latest_revision_id

  if (row.revision_status === 'draft') {
    const { updated_at } = await db.one('asset_revisions', `id=${eq(revision)}&select=updated_at`)
    await db.rpc('save_managed_draft', {
      p_revision_id: revision,
      p_expected_version: updated_at,
      p_content: draftContent(asset),
    })
    if (asset.listed) await uploadPhotos(asset, row.asset_id, revision, stage)
    await db.rpc('submit_revision', { p_revision_id: revision })
    did(`enviado a revisión: ${asset.title}`)
    row = await inventoryOf(asset)
  }
  if (row.revision_status === 'submitted') {
    await db.rpc('approve_revision', {
      p_revision_id: revision,
      p_internal_note: 'Dataset de demostración (Addendum 02).',
    })
    did(`aprobado: ${asset.title}`)
  }
  const authorized = await db.one(
    'commercial_authorizations',
    `asset_id=${eq(row.asset_id)}&status=eq.active&select=id`,
  )
  if (!authorized) {
    await db.rpc('record_commercial_authorization', {
      p_asset_id: row.asset_id,
      p_agreement_reference: `DEMO-AUT-${asset.key.toUpperCase()} (sin valor comercial)`,
      p_valid_until: null,
    })
    did(`autorización comercial de demostración: ${asset.title}`)
  }
  if (asset.listed && !row.published_revision_id) await publish(asset, row.asset_id, stage)
  else counts.kept++
}

async function uploadPhotos(asset, assetId, revision, stage) {
  const photos = photosOf(asset.key)
  // The target is 3 to 5 views of the same unit. Free-licensed sets of left-hand-drive units often have
  // only front and rear (Product Experience V1, milestone 2), so 2 is the floor; never a single photo.
  if (photos.length < 2) throw new Error(`${asset.title}: el manifiesto tiene menos de 2 fotos.`)
  const present = await db.read('revision_media', `revision_id=${eq(revision)}&select=media_id`)
  for (const photo of photos.slice(present.length)) {
    const file = `${PHOTOS}/${photo.id}.jpg`
    if (!existsSync(file))
      throw new Error(`Falta ${file}. Corré antes: node scripts/demo/showcase/fetch-media.mjs`)
    const response = await stage.page.request.post(
      `${BASE}/admin/inventario/${assetId}/fotos?version=${revision}`,
      {
        data: readFileSync(file),
        headers: { origin: BASE, 'content-type': 'image/jpeg' },
        timeout: 60_000,
      },
    )
    if (response.status() !== 201)
      throw new Error(`Foto ${photo.id}: ${response.status()} ${await response.text()}`)
  }
  did(`${photos.length - present.length} fotos subidas: ${asset.title}`)
}

/** Publishing promotes the photos to public storage: it is done from the screen, like the team does. */
async function publish(asset, assetId, stage) {
  const { page } = stage
  await page.goto(`${BASE}/admin/inventario/${assetId}`)
  const panel = page.getByTestId('workflow')
  await panel.getByRole('button', { name: 'Publicar', exact: true }).click()
  await panel.getByRole('status').filter({ hasText: 'Publicado' }).waitFor({ timeout: 60_000 })
  did(`publicado: ${asset.title}`)
}

// ------------------------------------------------------------------ owners and service

const prospectByPhone = (phone) => db.one('owner_prospects', `phone_e164=${eq(phone)}&select=*`)

async function ensureProspect(p, stage) {
  let row = await prospectByPhone(p.phone)
  if (!row) {
    await db.rpc('create_prospect', {
      p_party_type: p.party,
      p_name: p.name,
      p_phone: p.phone,
      p_source: p.source,
      p_basis: 'Pidió que lo contactemos (dato de demostración)',
      p_idempotency_key: keyFor(`prospect:${p.key}`),
      p_contact_name: p.contact ?? null,
      p_email: p.email ?? null,
      p_location: p.location,
      p_machine_count: p.machine_count ?? null,
      p_machine_types: p.machine_types,
    })
    did(`prospecto: ${p.name}`)
    row = await prospectByPhone(p.phone)
  }
  if (stage === 'new') return row
  if (row.stage === 'new') {
    await db.rpc('record_prospect_activity', {
      p_prospect_id: row.id,
      p_kind: 'call',
      p_body: 'Primera llamada (dato de demostración).',
      p_reached: true,
      p_occurred_at: null,
      p_idempotency_key: keyFor(`first-call:${p.key}`),
    })
    did(`primera llamada: ${p.name}`)
    row = await prospectByPhone(p.phone)
  }
  if (['interested', 'proposal_sent', 'contracted'].includes(stage) && row.stage === 'contacted') {
    await db.rpc('move_prospect', { p_prospect_id: row.id, p_to: 'interested' })
    did(`interesado: ${p.name}`)
    row = await prospectByPhone(p.phone)
  }
  return row
}

const machineName = (item) => (byKey[item] ? byKey[item].title.replace(/^Demo · /, '') : item)

async function ensureProposal(key, prospect, machines) {
  let proposal = await db.one(
    'service_proposals',
    `prospect_id=${eq(prospect.id)}&order=created_at.asc&select=*`,
  )
  if (!proposal) {
    await db.rpc('create_proposal', {
      p_prospect_id: prospect.id,
      p_machine_count: machines.length,
      p_use_package: true,
      p_base_price: null,
      p_custom_reason: '',
      p_adjustment: 0,
      p_adjustment_reason: '',
      p_extra_costs: 0,
      p_extra_costs_detail: '',
      p_scope: 'Servicio profesional de demostración: fotos, ficha, publicación y seguimiento.',
      p_valid_until: plus(15),
      p_machines: machines.map((m) => ({ description: machineName(m) })),
      p_idempotency_key: keyFor(`proposal:${key}`),
    })
    did(`propuesta: ${prospect.name}`)
    proposal = await db.one('service_proposals', `prospect_id=${eq(prospect.id)}&select=*`)
  }
  if (proposal.status === 'draft') {
    await db.rpc('send_proposal', { p_proposal_id: proposal.id })
    did(`propuesta enviada: ${prospect.name}`)
    proposal = await db.one('service_proposals', `id=${eq(proposal.id)}&select=*`)
  }
  return proposal
}

async function ensureOrder(order) {
  const owner = owners[order.owner]
  const prospect = await ensureProspect(owner, 'contracted')
  const proposal = await ensureProposal(order.key, prospect, order.items)
  if (proposal.status === 'sent') {
    await db.rpc('accept_proposal', {
      p_proposal_id: proposal.id,
      p_contracted_on: today,
      p_idempotency_key: keyFor(`accept:${order.key}`),
    })
    did(`orden de servicio: ${owner.name}`)
  }
  const row = await db.one('service_orders', `proposal_id=${eq(proposal.id)}&select=*`)
  // The amount comes from the order (the catalog in the database), never from this script.
  const paid = await db.read('service_payments', `order_id=${eq(row.id)}&select=id`)
  const amount = Number(row.amount)
  let left = amount
  for (const [n, share] of order.payments.entries()) {
    const last = n === order.payments.length - 1 && order.payments.reduce((a, b) => a + b, 0) === 1
    const value = last ? left : Math.round((amount * share) / 1000) * 1000
    left -= value
    if (n < paid.length) continue
    await db.rpc('record_service_payment', {
      p_order_id: row.id,
      p_amount: String(value),
      p_paid_on: today,
      p_method: order.method,
      p_reference: `DEMO-PAGO-${order.key.toUpperCase()}-${n + 1}`,
      p_note: 'Pago de demostración: no hubo dinero real.',
      p_idempotency_key: keyFor(`payment:${order.key}:${n}`),
    })
    did(`pago ${n + 1} de la orden de ${owner.name}`)
  }
  const board = await db.one('service_order_board', `id=${eq(row.id)}&select=payment_status`)
  const items = await db.read('service_order_items', `order_id=${eq(row.id)}&order=position.asc`)
  for (const [n, item] of items.entries()) {
    const assetKey = order.items[n]
    if (byKey[assetKey] && !item.asset_id) {
      await db.rpc('set_service_item', {
        p_item_id: item.id,
        p_description: item.description,
        p_asset_id: ids[assetKey],
      })
      did(`máquina vinculada a la orden: ${machineName(assetKey)}`)
    }
    if (byKey[assetKey] && item.status === 'waiting' && board.payment_status === 'paid') {
      await db.rpc('start_service_item', { p_item_id: item.id, p_starts_on: today, p_reason: null })
      did(`servicio iniciado: ${machineName(assetKey)}`)
    }
  }
  // Read again: the links made above are what a sale later looks for.
  return {
    order: row,
    items: await db.read('service_order_items', `order_id=${eq(row.id)}&order=position.asc`),
  }
}

async function ensureOwnersAndService() {
  const orders = {}
  for (const order of commercial.orders) orders[order.key] = await ensureOrder(order)
  for (const owner of Object.values(owners).filter((o) => o.modality !== 'service'))
    await ensureProspect(owner, owner.stage === 'proposal_sent' ? 'interested' : owner.stage)
  for (const p of commercial.prospects)
    await ensureProspect(p, p.stage === 'lost' ? 'contacted' : p.stage)
  for (const open of commercial.open_proposals) {
    const who = owners[open.owner] ?? commercial.prospects.find((p) => p.key === open.owner)
    const prospect = await ensureProspect(who, 'interested')
    const proposal = await ensureProposal(open.key, prospect, open.machines)
    if (open.close && proposal.status === 'sent') {
      await db.rpc('close_proposal', {
        p_proposal_id: proposal.id,
        p_to: open.close,
        p_note: 'El precio no le sirvió (dato de demostración).',
      })
      did(`propuesta rechazada: ${who.name}`)
    }
  }
  for (const p of commercial.prospects.filter((x) => x.stage === 'lost')) {
    const row = await prospectByPhone(p.phone)
    if (row.stage !== 'lost') {
      await db.rpc('close_prospect', {
        p_prospect_id: row.id,
        p_reason: p.lost,
        p_note: 'Dato de demostración.',
      })
      did(`prospecto perdido: ${p.name}`)
    }
  }
  return orders
}

// ------------------------------------------------------------------ buyers

const buyers = Object.fromEntries(commercial.buyers.map((b) => [b.key, b]))
const leadOf = (q) =>
  db.one(
    'leads',
    `asset_id=${eq(ids[q.asset])}&phone_e164=${eq(buyers[q.buyer].phone)}&message=${eq(q.message)}&select=*`,
  )

async function ensureInquiry(q) {
  let lead = await leadOf(q)
  if (!lead) {
    const { slug } = await db.one('listings', `asset_id=${eq(ids[q.asset])}&select=slug`)
    // As a visitor, through the public form's database function.
    await db.visitor('submit_listing_inquiry', {
      p_slug: slug,
      p_idempotency_key: keyFor(`inquiry:${q.key}`),
      p_interest: q.interest,
      p_name: buyers[q.buyer].name,
      p_phone: buyers[q.buyer].phone,
      p_message: q.message,
      p_consent_version: INQUIRY_CONSENT.version,
    })
    did(`consulta ${q.key} de ${buyers[q.buyer].name}`)
    lead = await leadOf(q)
  }
  return lead
}

const opportunityById = (id) => db.one('opportunities', `id=${eq(id)}&select=*`)

async function ensureOpportunity(o, inquiries) {
  let opportunity
  if (o.from) {
    const q = inquiries[o.from]
    let lead = await leadOf(q)
    if (!lead.opportunity_id) {
      if (o.stage !== 'new' && lead.status === 'new')
        await db.rpc('set_lead_status', { p_lead_id: lead.id, p_status: 'contacted' })
      await db.rpc('open_opportunity', { p_lead_id: lead.id })
      did(`oportunidad abierta desde ${q.key}`)
      lead = await leadOf(q)
    }
    opportunity = await opportunityById(lead.opportunity_id)
  } else {
    const m = o.manual
    const phone = buyers[m.buyer].phone
    const query = `asset_id=${eq(ids[m.asset])}&buyer_phone_e164=${eq(phone)}&select=*`
    opportunity = await db.one('opportunities', query)
    if (!opportunity) {
      await db.rpc('create_manual_opportunity', {
        p_asset_id: ids[m.asset],
        p_source: m.source,
        p_name: buyers[m.buyer].name,
        p_phone: phone,
        p_basis: m.basis,
      })
      did(`oportunidad manual: ${buyers[m.buyer].name}`)
      opportunity = await db.one('opportunities', query)
    }
  }
  if (['negotiating', 'reserved'].includes(o.stage) && opportunity.stage === 'contacted') {
    await db.rpc('move_opportunity', { p_opportunity_id: opportunity.id, p_to: 'negotiating' })
    did(`en negociación: ${opportunity.buyer_name}`)
  }
  const price = byKey[o.from ? inquiries[o.from].asset : o.manual.asset].price
  const offers = await db.read(
    'offers',
    `opportunity_id=${eq(opportunity.id)}&order=created_at.asc&select=*`,
  )
  for (const [n, offer] of (o.offers ?? []).entries()) {
    let id = offers[n]?.id
    if (!id) {
      id = await db.rpc('record_offer', {
        p_opportunity_id: opportunity.id,
        p_side: offer.side,
        p_amount: String(Math.round((price * offer.pct) / 1_000_000) * 1_000_000),
        p_currency: 'COP',
        p_offered_on: today,
        p_note: 'Oferta de demostración.',
        p_idempotency_key: keyFor(`offer:${o.key}:${n}`),
      })
      did(`oferta ${n + 1} en ${o.key}`)
    }
    const status = offers[n]?.status ?? 'received'
    if (offer.reject && status === 'received') {
      await db.rpc('set_offer_status', { p_offer_id: id, p_status: 'rejected' })
      did(`oferta rechazada en ${o.key}`)
    }
    if (offer.accept && status === 'received') {
      await db.rpc('set_offer_status', { p_offer_id: id, p_status: 'accepted' })
      did(`oferta aceptada en ${o.key}`)
    }
    if (offer.accept && o.stage === 'reserved') {
      const current = await opportunityById(opportunity.id)
      if (current.stage !== 'reserved') {
        await db.rpc('reserve_asset', {
          p_opportunity_id: opportunity.id,
          p_offer_id: id,
          p_expires_on: plus(o.reserve_days),
          p_note: 'Reserva de demostración.',
        })
        did(`reservado: ${o.key}`)
      }
    }
  }
  if (o.stage === 'lost' && !['lost', 'won'].includes(opportunity.stage)) {
    await db.rpc('close_opportunity', {
      p_opportunity_id: opportunity.id,
      p_reason: o.lost,
      p_note: o.note,
    })
    did(`oportunidad perdida: ${o.key}`)
  }
  return opportunity
}

async function ensureCommerce(orders) {
  const inquiries = Object.fromEntries(commercial.inquiries.map((q) => [q.key, q]))
  for (const q of commercial.inquiries) await ensureInquiry(q)
  const opportunities = {}
  for (const o of commercial.opportunities)
    opportunities[o.key] = await ensureOpportunity(o, inquiries)
  for (const [status, keys] of Object.entries(commercial.inbox))
    for (const key of keys) {
      const lead = await leadOf(inquiries[key])
      if (lead.status === 'new' && !lead.opportunity_id) {
        await db.rpc('set_lead_status', { p_lead_id: lead.id, p_status: status })
        did(`consulta ${key}: ${status}`)
      }
    }
  for (const f of commercial.follow_ups) await ensureFollowUp(f, opportunities)
  for (const s of commercial.sales) await ensureSale(s, orders)
}

async function ensureFollowUp(f, opportunities) {
  const action = `${f.action} (demo)`
  if (f.on) {
    const id = opportunities[f.on].id
    const found = await db.one(
      'follow_ups',
      `opportunity_id=${eq(id)}&action=${eq(action)}&select=id`,
    )
    if (found) return
    await db.rpc('schedule_follow_up', {
      p_opportunity_id: id,
      p_kind: f.kind,
      p_action: action,
      p_due_on: plus(f.days),
      p_due_time: f.time ?? null,
    })
  } else {
    const who = owners[f.prospect] ?? commercial.prospects.find((p) => p.key === f.prospect)
    const { id } = await prospectByPhone(who.phone)
    const found = await db.one('follow_ups', `prospect_id=${eq(id)}&action=${eq(action)}&select=id`)
    if (found) return
    await db.rpc('schedule_prospect_follow_up', {
      p_prospect_id: id,
      p_kind: f.kind,
      p_action: action,
      p_due_on: plus(f.days),
      p_due_time: f.time ?? null,
    })
  }
  did(`seguimiento: ${action}`)
}

// ------------------------------------------------------------------ closed sales

async function ensureSale(s, orders) {
  const assetId = ids[s.asset]
  const asset = byKey[s.asset]
  const buyer = buyers[s.buyer]
  let sale = await db.one('sales', `asset_id=${eq(assetId)}&status=eq.confirmed&select=*`)
  if (!sale) {
    const query = `asset_id=${eq(assetId)}&buyer_phone_e164=${eq(buyer.phone)}&select=*`
    let opportunity = await db.one('opportunities', query)
    if (!opportunity) {
      await db.rpc('create_manual_opportunity', {
        p_asset_id: assetId,
        p_source: s.source,
        p_name: buyer.name,
        p_phone: buyer.phone,
        p_basis: 'Contacto de demostración para una venta cerrada',
      })
      opportunity = await db.one('opportunities', query)
    }
    await db.rpc('confirm_sale', {
      p_opportunity_id: opportunity.id,
      p_final_price: String(Math.round((asset.price * s.price_pct) / 1_000_000) * 1_000_000),
      p_currency: 'COP',
      p_closed_on: plus(-s.days_ago),
      p_notes: 'Venta de demostración: no ocurrió.',
      p_withdraw_listing: true,
      p_idempotency_key: keyFor(`sale:${s.key}`),
    })
    did(`venta registrada: ${asset.title}`)
    sale = await db.one('sales', `asset_id=${eq(assetId)}&status=eq.confirmed&select=*`)
  }
  // Who brought the buyer is a person's decision: the dataset records one, as a person would.
  if (s.attribution !== 'pending' && sale.attribution === 'pending') {
    await db.rpc('set_sale_attribution', {
      p_sale_id: sale.id,
      p_attribution: s.attribution,
      p_reason: s.reason,
    })
    did(`atribución ${s.attribution}: ${asset.title}`)
  }
  if (s.commission) {
    let commission = await db.one('commissions', `sale_id=${eq(sale.id)}&status=neq.void&select=*`)
    if (!commission) {
      // The rate and its source come from commission_terms, never from this script.
      const terms = await db.one(
        'commission_terms',
        `effective_from=lte.${sale.closed_on}&order=effective_from.desc&select=*`,
      )
      await db.rpc('record_commission', {
        p_sale_id: sale.id,
        p_status: 'agreed',
        p_method: 'percentage',
        p_rate_bp: terms.rate_bp,
        p_base_amount: sale.final_price,
        p_amount: null,
        p_currency: sale.currency,
        p_terms_source: terms.source,
        p_note: 'Comisión de demostración.',
        p_idempotency_key: keyFor(`commission:${s.key}`),
      })
      did(`comisión acordada: ${asset.title}`)
      commission = await db.one('commissions', `sale_id=${eq(sale.id)}&status=neq.void&select=*`)
    }
    if (commission.status === 'agreed') {
      await db.rpc('confirm_commission', { p_commission_id: commission.id })
      did(`comisión confirmada: ${asset.title}`)
    }
  }
  const order = Object.values(orders).find(({ items }) => items.some((i) => i.asset_id === assetId))
  if (order) {
    const item = (
      await db.read('service_order_items', `order_id=${eq(order.order.id)}&asset_id=${eq(assetId)}`)
    )[0]
    if (item.status !== 'ended' && s.attribution !== 'pending') {
      await db.rpc('end_service_item', {
        p_item_id: item.id,
        p_reason: s.attribution === 'tlv' ? 'sold_tlv' : 'sold_owner',
        p_sale_id: sale.id,
        p_note: 'Cierre de demostración.',
      })
      did(`servicio cerrado por venta: ${asset.title}`)
    }
  }
}

// ------------------------------------------------------------------ run

if (DRY_RUN) {
  let missingPhotos = 0
  for (const asset of assets) {
    const row = await inventoryOf(asset)
    const photos = photosOf(asset.key)
    const absent = photos.filter((p) => !existsSync(`${PHOTOS}/${p.id}.jpg`)).length
    missingPhotos += absent
    const state = !row
      ? 'se crea'
      : row.published_revision_id
        ? 'ya publicado: no se toca'
        : `existe (${row.revision_status}): se completa`
    console.log(
      `(simulación) ${asset.key} ${asset.title}: ${state}; ${photos.length} fotos${absent ? `, faltan ${absent}` : ''}`,
    )
  }
  const others = await db.read('staff_inventory', 'title=not.like.Demo%20%C2%B7*&select=asset_id')
  console.log(
    `(simulación) ${assets.length} publicaciones de demostración; ${others.length} activos que no son de demostración (no se tocan).`,
  )
  if (missingPhotos) throw new Error(`Faltan ${missingPhotos} fotos en ${PHOTOS}.`)
  if (!GO_FILE || !manualStage) process.exit(0)
  console.log(`(simulación) Espero «cargar» en ${GO_FILE} para cargar.`)
  const deadline = Date.now() + 30 * 60_000
  while (!(existsSync(GO_FILE) && readFileSync(GO_FILE, 'utf8').trim() === 'cargar')) {
    if (Date.now() > deadline) throw new Error('Sin confirmación: no se carga nada.')
    await new Promise((resolve) => setTimeout(resolve, 2000))
  }
  console.log('Confirmado: carga del catálogo.')
}

if (ONLY !== 'commerce') {
  const stage = manualStage ?? (await openStage(DESKTOP, { pace: 0 }))
  try {
    if (!manualStage) await staffSignIn(stage)
    for (const asset of assets.filter((a) => !KEYS.length || KEYS.includes(a.key)))
      await ensureAsset(asset, stage)
  } finally {
    await stage.close()
  }
} else {
  for (const asset of assets) ids[asset.key] = (await inventoryOf(asset))?.asset_id
}
if (ONLY !== 'assets' && !KEYS.length) {
  const orders = await ensureOwnersAndService()
  await ensureCommerce(orders)
}
console.log(`Listo. Operaciones nuevas: ${counts.created}.`)
process.exit(0)
