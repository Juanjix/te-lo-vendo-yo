import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { STAFF } from '../support/local-accounts'
import { api, API, must, publishedAsset, randomPhone, type Api } from '../support/local-api'

/**
 * RFC-006 through the real local API: who gets in, and what happens when two people press at once.
 * pgTAP runs in one connection, so it cannot see races; here every pair travels in parallel.
 */
if (!['127.0.0.1', 'localhost'].includes(new URL(API).hostname))
  throw new Error('Solo contra un Supabase local con el seed sintético.')

let staff: Api
const today = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10)

/** Opportunity already in negotiation, written down by hand. */
async function negotiating(asset: string) {
  const id = await must(staff, 'rpc/create_manual_opportunity', {
    p_asset_id: asset,
    p_source: 'phone',
    p_name: 'Persona de Prueba',
    p_phone: randomPhone(),
    p_basis: 'Llamó y pidió que la contacten',
  })
  await must(staff, 'rpc/record_activity', {
    p_opportunity_id: id,
    p_kind: 'call',
    p_body: '',
    p_reached: true,
  })
  await must(staff, 'rpc/move_opportunity', { p_opportunity_id: id, p_to: 'negotiating' })
  return id
}
const asset = (kind: 'machinery' | 'vehicle' = 'machinery') =>
  publishedAsset(staff, kind, `[Sintético] Concurrencia ${randomUUID().slice(0, 8)}`)
const sell = (opportunity: string, key: string = randomUUID(), price = 350_000_000) =>
  staff('rpc/confirm_sale', {
    p_opportunity_id: opportunity,
    p_final_price: price,
    p_currency: 'COP',
    p_closed_on: today,
    p_notes: '',
    p_withdraw_listing: false,
    p_idempotency_key: key,
  })
const ok = (r: { status: number }) => r.status < 300
const conflicts = (rs: { data: { code?: string } | null }[]) =>
  rs.filter((r) => r.data?.code === 'TLV09' || r.data?.code === 'TLV02').length

beforeAll(async () => {
  staff = await api(STAFF)
})

describe('quién entra', () => {
  const TABLES = [
    'opportunities',
    'follow_ups',
    'opportunity_activities',
    'offers',
    'reservations',
    'sales',
    'sale_corrections',
    'sale_attributions',
    'commission_terms',
    'commissions',
    'commission_payments',
    'seller_requests',
    'service_packages',
    'service_settings',
    'service_proposals',
    'service_proposal_machines',
    'service_orders',
    'service_order_items',
    'service_payments',
    'service_events',
    'service_order_board',
    'service_item_board',
    'prospect_contacts',
    'owner_prospects',
    'prospect_activities',
    'prospect_board',
    'opportunity_board',
    'follow_up_agenda',
    'sale_ledger',
    'team_notices',
  ]
  it.each([
    ['un visitante', null, false],
    ['una propietaria', 'propietaria.a@tlv.test', false],
    ['una cuenta sin permisos', 'sin.permisos@tlv.test', false],
    ['el equipo sin segundo factor', STAFF, false],
  ] as const)('%s no lee ni opera nada', async (_name, email, factor) => {
    // Something exists, so an empty answer means «hidden».
    const id = await negotiating((await asset()).id)
    const outsider = await api(email, factor)
    for (const table of TABLES) {
      const { status, data } = await outsider(`${table}?select=*&limit=1`)
      expect(status >= 400 || data.length === 0, `${table} ${status}`).toBe(true)
    }
    for (const [name, body] of [
      [
        'confirm_sale',
        {
          p_opportunity_id: id,
          p_final_price: 1,
          p_currency: 'COP',
          p_closed_on: today,
          p_notes: '',
          p_withdraw_listing: false,
          p_idempotency_key: randomUUID(),
        },
      ],
      ['reserve_asset', { p_opportunity_id: id }],
      ['move_opportunity', { p_opportunity_id: id, p_to: 'contacted' }],
      ['commercial_report', { p_from: today, p_to: today }],
      ['commercial_today', {}],
      ['mark_notices_read', { p_keys: ['x'] }],
    ] as const) {
      const { status, data } = await outsider(`rpc/${name}`, body)
      expect([401, 403], `${name}: ${JSON.stringify(data)}`).toContain(status)
    }
    const [row] = await must<{ stage: string }[]>(staff, `opportunities?id=eq.${id}&select=stage`)
    expect(row?.stage).toBe('negotiating')
  })
  it('ni el equipo escribe las tablas sin pasar por las funciones', async () => {
    const id = await negotiating((await asset()).id)
    for (const [path, body, method] of [
      [`opportunities?id=eq.${id}`, { stage: 'won' }, 'PATCH'],
      [`opportunity_activities?opportunity_id=eq.${id}`, undefined, 'DELETE'],
      ['commission_payments', { amount: 1 }, 'POST'],
      ['sales', { final_price: 1 }, 'POST'],
    ] as const)
      expect((await staff(path, body, method)).status, path).toBeGreaterThanOrEqual(400)
  })
})

describe('dos personas a la vez', () => {
  it('un activo se vende una sola vez, y los dos historiales quedan', async () => {
    const { id } = await asset()
    const buyers = [await negotiating(id), await negotiating(id)]
    const results = await Promise.all(buyers.map((b) => sell(b)))
    expect(results.filter(ok)).toHaveLength(1)
    expect(conflicts(results)).toBe(1)
    const rows = await must<{ stage: string; lost_reason: string | null }[]>(
      staff,
      `opportunities?asset_id=eq.${id}&select=stage,lost_reason&order=stage`,
    )
    expect(rows.map((r) => r.stage).sort()).toEqual(['lost', 'won'])
    expect(rows.find((r) => r.stage === 'lost')?.lost_reason).toBe('asset_sold')
    for (const b of buyers)
      expect(
        (await must<unknown[]>(staff, `opportunity_activities?opportunity_id=eq.${b}&select=id`))
          .length,
      ).toBeGreaterThan(2)
    expect(await must<unknown[]>(staff, `sales?asset_id=eq.${id}&select=id`)).toHaveLength(1)
  })
  it('el doble envío de una venta es la misma venta', async () => {
    const buyer = await negotiating((await asset('vehicle')).id)
    const key = randomUUID()
    const [a, b] = await Promise.all([sell(buyer, key), sell(buyer, key)])
    expect([a.status, b.status]).toEqual([200, 200])
    expect(a.data).toBe(b.data)
  })
  it('un activo se reserva para una sola persona', async () => {
    const { id } = await asset()
    const buyers = [await negotiating(id), await negotiating(id), await negotiating(id)]
    const results = await Promise.all(
      buyers.map((b) => staff('rpc/reserve_asset', { p_opportunity_id: b })),
    )
    expect(results.filter(ok)).toHaveLength(1)
    expect(conflicts(results)).toBe(2)
  })
  it('reservar para una y vender a otra no pueden pasar juntas', async () => {
    const { id } = await asset()
    const [a, b] = [await negotiating(id), await negotiating(id)]
    const results = await Promise.all([
      staff('rpc/reserve_asset', { p_opportunity_id: a }),
      sell(b),
    ])
    expect(results.filter(ok)).toHaveLength(1)
  })
  it('la misma persona no queda con dos oportunidades por el mismo activo', async () => {
    const { id } = await asset()
    const body = {
      p_asset_id: id,
      p_source: 'phone',
      p_name: 'Persona de Prueba',
      p_phone: randomPhone(),
      p_basis: 'Llamó y pidió que la contacten',
    }
    const results = await Promise.all(
      [1, 2].map(() => staff('rpc/create_manual_opportunity', body)),
    )
    expect(results.filter(ok).length).toBeGreaterThanOrEqual(1)
    expect(await must<unknown[]>(staff, `opportunities?asset_id=eq.${id}&select=id`)).toHaveLength(
      1,
    )
  })
  it('los cobros simultáneos no superan la comisión', async () => {
    const buyer = await negotiating((await asset()).id)
    const sale = (await sell(buyer)).data as string
    await must(staff, 'rpc/set_sale_attribution', {
      p_sale_id: sale,
      p_attribution: 'tlv',
      p_reason: 'Llamada sintética registrada',
    })
    const commission = await must(staff, 'rpc/record_commission', {
      p_sale_id: sale,
      p_status: 'agreed',
      p_method: 'fixed',
      p_rate_bp: null,
      p_base_amount: null,
      p_amount: 1_000_000,
      p_currency: 'COP',
      p_terms_source: 'Acuerdo sintético',
      p_note: 'Excepción sintética',
    })
    await must(staff, 'rpc/confirm_commission', { p_commission_id: commission })
    const results = await Promise.all(
      [1, 2, 3].map((n) =>
        staff('rpc/record_commission_payment', {
          p_commission_id: commission,
          p_amount: 600_000,
          p_paid_on: today,
          p_reference: `Recibo sintético ${n}`,
          p_idempotency_key: randomUUID(),
        }),
      ),
    )
    expect(results.filter(ok)).toHaveLength(1)
    const [row] = await must<{ commission_collected: number }[]>(
      staff,
      `sale_ledger?id=eq.${sale}&select=commission_collected`,
    )
    expect(row?.commission_collected).toBe(600_000)
  })
  it('atribuir al propietario y registrar la comisión no pueden quedar juntas', async () => {
    const buyer = await negotiating((await asset()).id)
    const sale = (await sell(buyer)).data as string
    const attribute = (p_attribution: string) =>
      staff('rpc/set_sale_attribution', {
        p_sale_id: sale,
        p_attribution,
        p_reason: 'Decisión sintética',
      })
    expect(ok(await attribute('tlv'))).toBe(true)
    const results = await Promise.all([
      attribute('owner'),
      staff('rpc/record_commission', {
        p_sale_id: sale,
        p_status: 'agreed',
        p_method: 'percentage',
        p_rate_bp: 400,
        p_base_amount: null,
        p_amount: null,
        p_currency: 'COP',
        p_terms_source: 'Modelo comercial v2',
        p_note: '',
      }),
    ])
    expect(results.filter(ok)).toHaveLength(1)
    expect(conflicts(results)).toBe(1)
  })
  it('la venta del propietario y la del equipo no pueden pasar juntas', async () => {
    const { id } = await asset()
    const buyer = await negotiating(id)
    const results = await Promise.all([
      sell(buyer),
      staff('rpc/record_owner_sale', {
        p_asset_id: id,
        p_final_price: null,
        p_currency: null,
        p_closed_on: today,
        p_notes: '',
        p_idempotency_key: randomUUID(),
      }),
    ])
    expect(results.filter(ok)).toHaveLength(1)
    expect(await must<unknown[]>(staff, `sales?asset_id=eq.${id}&select=id`)).toHaveLength(1)
  })
})

describe('la misma operación varias veces a la vez', () => {
  /** Same key, five requests in parallel: one record and five equal answers. */
  const five = async (path: string, body: Record<string, unknown>) => {
    const sent = { ...body, p_idempotency_key: randomUUID() }
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => staff(`rpc/${path}`, sent)))
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200])
    expect(new Set(results.map((r) => r.data)).size).toBe(1)
    const changed = await staff(`rpc/${path}`, { ...sent, ...CHANGED[path] })
    expect(changed.data).toMatchObject({ code: 'TLV09', details: 'key_reused' })
    return results[0]!.data as string
  }
  const CHANGED: Record<string, Record<string, unknown>> = {
    record_activity: { p_body: 'Otra cosa' },
    add_lead_note: { p_note: 'Otra cosa' },
    record_offer: { p_amount: 1 },
    record_commission: { p_note: 'Otra cosa' },
    record_commission_payment: { p_amount: 1 },
  }
  const count = async (path: string) => (await must<unknown[]>(staff, path)).length

  it('contacto y oferta', async () => {
    const id = await negotiating((await asset()).id)
    await five('record_activity', {
      p_opportunity_id: id,
      p_kind: 'visit',
      p_body: 'Vio la máquina',
    })
    expect(await count(`opportunity_activities?opportunity_id=eq.${id}&kind=eq.visit`)).toBe(1)
    await five('record_offer', {
      p_opportunity_id: id,
      p_side: 'buyer',
      p_amount: 300_000_000,
      p_currency: 'COP',
      p_offered_on: today,
      p_note: '',
    })
    expect(await count(`offers?opportunity_id=eq.${id}&select=id`)).toBe(1)
  })
  it('comisión y cobro', async () => {
    const sale = (await sell(await negotiating((await asset()).id))).data as string
    await must(staff, 'rpc/set_sale_attribution', {
      p_sale_id: sale,
      p_attribution: 'tlv',
      p_reason: 'Consulta del sitio',
    })
    const commission = await five('record_commission', {
      p_sale_id: sale,
      p_status: 'agreed',
      p_method: 'percentage',
      p_rate_bp: 400,
      p_base_amount: null,
      p_amount: null,
      p_currency: 'COP',
      p_terms_source: 'Modelo comercial v2',
      p_note: '',
    })
    expect(await count(`commissions?sale_id=eq.${sale}&select=id`)).toBe(1)
    await staff('rpc/confirm_commission', { p_commission_id: commission })
    await five('record_commission_payment', {
      p_commission_id: commission,
      p_amount: 4_000_000,
      p_paid_on: today,
      p_reference: 'Recibo sintético',
    })
    expect(await count(`commission_payments?commission_id=eq.${commission}&select=id`)).toBe(1)
  })
  it('nota de una consulta', async () => {
    const { slug } = await asset()
    const name = `Notas ${randomUUID().slice(0, 8)}`
    await must(await api(null), 'rpc/submit_listing_inquiry', {
      p_slug: slug,
      p_idempotency_key: randomUUID(),
      p_interest: 'offer',
      p_name: name,
      p_phone: randomPhone(),
      p_message: '',
      p_consent_version: 'consulta-prueba',
    })
    const [lead] = await must<{ id: string }[]>(
      staff,
      `leads?name=eq.${encodeURIComponent(name)}&select=id`,
    )
    await five('add_lead_note', { p_lead_id: lead!.id, p_note: 'Pide factura' })
    expect(await count(`lead_notes?lead_id=eq.${lead!.id}&select=id`)).toBe(1)
  })
})
