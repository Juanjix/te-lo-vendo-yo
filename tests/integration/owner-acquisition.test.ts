import { randomUUID } from 'node:crypto'
import { beforeAll, describe, expect, it } from 'vitest'
import { STAFF } from '../support/local-accounts'
import { api, API, must, randomPhone, type Api } from '../support/local-api'

/**
 * RFC-006.1 · acquisition and the professional service through the real local API, with requests
 * travelling in parallel: pgTAP runs in one connection and cannot see two people pressing at once.
 * «Two sessions» are two independent sign-ins, as two tabs or two devices of the team.
 */
if (!['127.0.0.1', 'localhost'].includes(new URL(API).hostname))
  throw new Error('Solo contra un Supabase local con el seed sintético.')

let staff: Api
let other: Api
let visitor: Api
const today = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10)

beforeAll(async () => {
  ;[staff, visitor] = await Promise.all([api(STAFF), api(null)])
  // One after the other: verifying the same factor in parallel makes Auth fail.
  other = await api(STAFF, true, 'segunda')
})

/** A request for help to sell, sent from the site by a synthetic visitor. */
async function request(phone: string, what: string) {
  await must(visitor, 'rpc/submit_seller_request', {
    p_idempotency_key: randomUUID(),
    p_kind: 'machinery',
    p_description: `[Sintético] ${what}`,
    p_name: 'Propietaria de Prueba',
    p_phone: phone,
    p_city: 'Medellín',
    p_consent_version: 'asesoria-prueba',
  })
  const [row] = await must<{ id: string }[]>(
    staff,
    `seller_requests?select=id&phone_e164=eq.${encodeURIComponent(phone)}&description=eq.${encodeURIComponent(`[Sintético] ${what}`)}`,
  )
  return row!.id
}
const manual = (phone: string, key: string = randomUUID(), client: Api = staff) =>
  client('rpc/create_prospect', {
    p_party_type: 'company',
    p_name: '[Sintético] Constructora de Prueba',
    p_phone: phone,
    p_source: 'facebook_marketplace',
    p_basis: 'Respondió a la publicación y pidió que lo llamen',
    p_idempotency_key: key,
    p_machine_count: 2,
    p_machine_types: 'Retroexcavadora',
  })
const count = async (path: string) => (await must<unknown[]>(staff, path)).length
const ids = (rs: { data: unknown }[]) => new Set(rs.map((r) => r.data))
const detail = (r: { data: unknown }) => (r.data as { details?: string } | null)?.details

/** A prospect already contacted, with a sent proposal of the catalog for `machines` machines. */
async function sentProposal(machines: number) {
  const prospect = await must<string>(staff, 'rpc/create_prospect', {
    p_party_type: 'person',
    p_name: '[Sintético] Propietario de Prueba',
    p_phone: randomPhone(),
    p_source: 'referral',
    p_basis: 'Lo recomendó un cliente y aceptó la llamada',
    p_idempotency_key: randomUUID(),
  })
  await must(staff, 'rpc/record_prospect_activity', {
    p_prospect_id: prospect,
    p_kind: 'call',
    p_body: 'Le interesa el servicio',
    p_reached: true,
    p_idempotency_key: randomUUID(),
  })
  const proposal = await must<string>(staff, 'rpc/create_proposal', {
    p_prospect_id: prospect,
    p_machine_count: machines,
    p_use_package: true,
    p_base_price: null,
    p_custom_reason: '',
    p_adjustment: 0,
    p_adjustment_reason: '',
    p_extra_costs: 0,
    p_extra_costs_detail: '',
    p_scope: 'Producción audiovisual y promoción de cada máquina.',
    p_valid_until: null,
    p_machines: Array.from({ length: machines }, (_, i) => ({
      description: `[Sintético] Máquina ${i + 1}`,
    })),
    p_idempotency_key: randomUUID(),
  })
  await must(staff, 'rpc/send_proposal', { p_proposal_id: proposal })
  return { prospect, proposal }
}
const pay = (client: Api, order: string, amount: number, key: string = randomUUID(), ref = '') =>
  client('rpc/record_service_payment', {
    p_order_id: order,
    p_amount: amount,
    p_paid_on: today,
    p_method: 'Transferencia',
    p_reference: ref,
    p_note: '',
    p_idempotency_key: key,
  })
const order = async (id: string) =>
  (
    await must<{ amount: number; collected: number; balance: number; payment_status: string }[]>(
      staff,
      `service_order_board?select=amount,collected,balance,payment_status&id=eq.${id}`,
    )
  )[0]!

describe('captación con pedidos simultáneos', () => {
  it('dos pedidos de la misma persona convertidos a la vez dan un solo prospecto', async () => {
    const phone = randomPhone()
    const [a, b] = await Promise.all([request(phone, 'Excavadora'), request(phone, 'Volqueta')])
    const results = await Promise.all(
      [a, b, a, b, a, b].map((id) => staff('rpc/convert_seller_request', { p_request_id: id })),
    )
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200, 200])
    expect(ids(results).size).toBe(1)
    const phoneEq = `phone_e164=eq.${encodeURIComponent(phone)}`
    expect(await count(`owner_prospects?select=id&${phoneEq}&source=eq.web`)).toBe(1)
    expect(await count(`seller_requests?select=id&${phoneEq}&prospect_id=not.is.null`)).toBe(2)
    const prospect = results[0]!.data as string
    expect(
      await count(`prospect_activities?select=id&prospect_id=eq.${prospect}&kind=eq.request`),
    ).toBe(2)
  })

  it('el mismo propietario anotado cinco veces con la misma clave queda una vez', async () => {
    const phone = randomPhone()
    const key = randomUUID()
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => manual(phone, key)))
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200])
    expect(ids(results).size).toBe(1)
    expect(
      await count(`owner_prospects?select=id&phone_e164=eq.${encodeURIComponent(phone)}`),
    ).toBe(1)
  })

  it('desde dos sesiones con claves distintas, la segunda se entera de que ya existe', async () => {
    const phone = randomPhone()
    const results = await Promise.all(
      [staff, other, staff, other].map((client) => manual(phone, randomUUID(), client)),
    )
    expect(results.filter((r) => r.status === 200)).toHaveLength(1)
    expect(results.filter((r) => detail(r) === 'prospect_open')).toHaveLength(3)
  })

  it('la misma clave con otros datos se rechaza', async () => {
    const key = randomUUID()
    expect((await manual(randomPhone(), key)).status).toBe(200)
    const reused = await manual(randomPhone(), key)
    expect(reused.status).toBe(400)
    expect(detail(reused)).toBe('key_reused')
  })

  it('un contacto repetido, un cierre y una reapertura a la vez', async () => {
    const prospect = (await manual(randomPhone())).data as string
    const contact = {
      p_prospect_id: prospect,
      p_kind: 'call',
      p_body: 'Quiere vender en enero',
      p_reached: true,
      p_idempotency_key: randomUUID(),
    }
    const calls = await Promise.all(
      [1, 2, 3, 4, 5].map(() => staff('rpc/record_prospect_activity', contact)),
    )
    expect(calls.map((r) => r.status)).toEqual([200, 200, 200, 200, 200])
    expect(ids(calls).size).toBe(1)
    const changes = `prospect_activities?select=detail&prospect_id=eq.${prospect}&kind=eq.stage_change`
    expect(await must<{ detail: string }[]>(staff, changes)).toEqual([{ detail: 'new>contacted' }])

    const closes = await Promise.all(
      [1, 2, 3].map(() =>
        staff('rpc/close_prospect', {
          p_prospect_id: prospect,
          p_reason: 'unresponsive',
          p_note: '',
        }),
      ),
    )
    expect(closes.map((r) => r.status)).toEqual([204, 204, 204])
    const reopens = await Promise.all(
      [1, 2, 3].map(() =>
        staff('rpc/reopen_prospect', { p_prospect_id: prospect, p_note: 'Volvió a escribir' }),
      ),
    )
    expect(reopens.map((r) => r.status)).toEqual([204, 204, 204])
    expect(await must<{ detail: string }[]>(staff, `${changes}&order=id`)).toEqual([
      { detail: 'new>contacted' },
      { detail: 'contacted>lost' },
      { detail: 'lost>contacted' },
    ])
  })
})

describe('servicio con pedidos simultáneos', () => {
  it('aceptar a la vez desde dos sesiones crea una sola orden', async () => {
    const { proposal, prospect } = await sentProposal(5)
    const results = await Promise.all(
      [staff, other, staff, other].map((client) =>
        client('rpc/accept_proposal', {
          p_proposal_id: proposal,
          p_contracted_on: today,
          p_idempotency_key: randomUUID(),
        }),
      ),
    )
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200])
    expect(ids(results).size).toBe(1)
    expect(await count(`service_orders?select=id&proposal_id=eq.${proposal}`)).toBe(1)
    const id = results[0]!.data as string
    const items = await must<{ allocated_amount: number }[]>(
      staff,
      `service_order_items?select=allocated_amount&order_id=eq.${id}`,
    )
    expect(items).toHaveLength(5)
    expect(items.reduce((sum, i) => sum + Number(i.allocated_amount), 0)).toBe(4_000_000)
    const [p] = await must<{ stage: string }[]>(
      staff,
      `owner_prospects?select=stage&id=eq.${prospect}`,
    )
    expect(p!.stage).toBe('contracted')
  })

  it('un doble clic y un reintento tras perder la respuesta guardan un solo cobro', async () => {
    const { proposal } = await sentProposal(1)
    const id = await must<string>(staff, 'rpc/accept_proposal', {
      p_proposal_id: proposal,
      p_contracted_on: today,
      p_idempotency_key: randomUUID(),
    })
    const key = randomUUID()
    const results = await Promise.all([1, 2, 3, 4].map(() => pay(staff, id, 400_000, key)))
    expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200])
    expect(ids(results).size).toBe(1)
    // The answer was lost: the same session asks with the key, as the panel does after a reload.
    const asked = await staff('rpc/operation_result', { p_idempotency_key: key })
    expect(asked.data).toBe(results[0]!.data)
    expect(await order(id)).toMatchObject({ collected: 400_000, payment_status: 'partial' })
    // Same key, other amount: a different operation, never a second record.
    const reused = await pay(staff, id, 600_000, key)
    expect(detail(reused)).toBe('key_reused')
    expect(await count(`service_payments?select=id&order_id=eq.${id}`)).toBe(1)
  })

  it('dos cobros por el saldo completo a la vez: uno entra y el otro no pasa del total', async () => {
    const { proposal } = await sentProposal(2)
    const id = await must<string>(staff, 'rpc/accept_proposal', {
      p_proposal_id: proposal,
      p_contracted_on: today,
      p_idempotency_key: randomUUID(),
    })
    const results = await Promise.all([pay(staff, id, 1_800_000), pay(other, id, 1_800_000)])
    expect(results.map((r) => r.status).sort()).toEqual([200, 400])
    expect(results.map(detail)).toContain('payment_exceeds')
    expect(await order(id)).toMatchObject({
      collected: 1_800_000,
      balance: 0,
      payment_status: 'paid',
    })
  })

  it('la misma referencia de pago en dos sesiones se registra una vez', async () => {
    const { proposal } = await sentProposal(1)
    const id = await must<string>(staff, 'rpc/accept_proposal', {
      p_proposal_id: proposal,
      p_contracted_on: today,
      p_idempotency_key: randomUUID(),
    })
    const ref = `SINT-${randomUUID().slice(0, 8)}`
    const results = await Promise.all([
      pay(staff, id, 300_000, randomUUID(), ref),
      pay(other, id, 300_000, randomUUID(), ref),
    ])
    expect(results.map((r) => r.status).sort()).toEqual([200, 400])
    expect(results.map(detail)).toContain('payment_duplicate')
    expect(await order(id)).toMatchObject({ collected: 300_000 })
  })

  it('revertir a la vez deja una sola reversión', async () => {
    const { proposal } = await sentProposal(1)
    const id = await must<string>(staff, 'rpc/accept_proposal', {
      p_proposal_id: proposal,
      p_contracted_on: today,
      p_idempotency_key: randomUUID(),
    })
    const payment = (await pay(staff, id, 1_000_000)).data as string
    const results = await Promise.all(
      [staff, other, staff].map((client) =>
        client('rpc/reverse_service_payment', {
          p_payment_id: payment,
          p_reason: 'Se registró en la orden equivocada',
          p_idempotency_key: randomUUID(),
        }),
      ),
    )
    expect(results.filter((r) => r.status === 200)).toHaveLength(1)
    expect(await count(`service_payments?select=id&reverses_id=eq.${payment}`)).toBe(1)
    expect(await order(id)).toMatchObject({ collected: 0, payment_status: 'unpaid' })
  })

  it('sin sesión del equipo no se lee el resultado de una operación', async () => {
    const answer = await visitor('rpc/operation_result', { p_idempotency_key: randomUUID() })
    expect(answer.status).not.toBe(200)
  })
})
