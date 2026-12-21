import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { must } from '../support/local-api'
import {
  api,
  capture,
  healthy,
  NO_STACK,
  publishedAsset,
  STAFF,
  staffSignIn,
} from './support/local'

/**
 * Visual evidence of RFC-006, on a freshly reset local database. Not a gate: it only runs with
 * TLV_EVIDENCE=<folder>. Three steps in order, so an overdue date can be prepared in between:
 *   -g vacío · -g datos · -g pantallas
 */
test.skip(NO_STACK || !process.env.TLV_EVIDENCE, 'solo para generar evidencia')
test.setTimeout(120_000)
const today = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10)
const plus = (days: number) =>
  new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10)

test('vacío: sin consultas ni operaciones', async ({ page }) => {
  await staffSignIn(page)
  for (const [path, name] of [
    ['/admin', 'panel'],
    ['/admin/consultas', 'bandeja'],
    ['/admin/oportunidades', 'oportunidades'],
    ['/admin/seguimientos', 'agenda'],
    ['/admin/ventas', 'ventas'],
    ['/admin/reportes', 'reportes'],
    ['/admin/asesorias', 'asesorias'],
  ] as const) {
    await page.goto(path)
    await healthy(page, name)
    await capture(page, `12-vacio-${name}`)
  }
})

test('datos: operaciones sintéticas de ejemplo', async () => {
  const staff = await api(STAFF)
  const visitor = await api(null)
  const [excavator, loader, pickup, roller] = [
    await publishedAsset(staff, 'machinery', '[Sintético] Excavadora de ejemplo 20 t'),
    await publishedAsset(staff, 'machinery', '[Sintético] Minicargador de ejemplo'),
    await publishedAsset(staff, 'vehicle', '[Sintético] Camioneta de ejemplo 4x4'),
    await publishedAsset(staff, 'machinery', '[Sintético] Vibrocompactador de ejemplo'),
  ]
  let n = 0
  const inquire = async (slug: string, name: string, message: string, interest = 'information') => {
    n += 1
    await must(visitor, 'rpc/submit_listing_inquiry', {
      p_slug: slug,
      p_idempotency_key: randomUUID(),
      p_interest: interest,
      p_name: name,
      p_phone: `+5730000001${String(n).padStart(2, '0')}`,
      p_message: message,
      p_consent_version: 'consulta-prueba',
    })
    const [lead] = await must<{ id: string }[]>(
      staff,
      `leads?name=eq.${encodeURIComponent(name)}&select=id`,
    )
    return lead!.id
  }
  const open = async (lead: string) => must(staff, 'rpc/open_opportunity', { p_lead_id: lead })
  const me = (
    await must<{ user_id: string }[]>(staff, 'staff_members?select=user_id&active=eq.true')
  )[0]!.user_id
  const contact = async (id: string, body: string) => {
    await must(staff, 'rpc/assign_opportunity', { p_opportunity_id: id, p_user_id: me })
    await must(staff, 'rpc/record_activity', {
      p_opportunity_id: id,
      p_kind: 'call',
      p_body: body,
      p_reached: true,
    })
  }
  const move = (id: string) =>
    must(staff, 'rpc/move_opportunity', { p_opportunity_id: id, p_to: 'negotiating' })
  const plan = (id: string, kind: string, action: string, day: string, time?: string) =>
    must(staff, 'rpc/schedule_follow_up', {
      p_opportunity_id: id,
      p_kind: kind,
      p_action: action,
      p_due_on: day,
      ...(time ? { p_due_time: time } : {}),
    })
  const offer = (id: string, amount: number, currency = 'COP', side = 'buyer') =>
    must(staff, 'rpc/record_offer', {
      p_opportunity_id: id,
      p_side: side,
      p_amount: amount,
      p_currency: currency,
      p_offered_on: today,
      p_note: '',
      p_idempotency_key: randomUUID(),
    })

  await inquire(excavator.slug, 'Persona de Prueba Uno', '¿Sigue disponible?')
  await inquire(pickup.slug, 'Persona de Prueba Dos', 'Quiero verla el sábado.', 'visit')
  await open(await inquire(loader.slug, 'Persona de Prueba Tres', '¿Trabaja en finca?'))

  const contacted = await open(
    await inquire(pickup.slug, 'Persona de Prueba Cuatro', '¿Tiene los papeles al día?'),
  )
  await contact(contacted, 'Pregunta por los documentos.')
  await plan(contacted, 'call', '[vencido] Confirmar si recibió los documentos', today)

  const a = await open(
    await inquire(excavator.slug, 'Persona de Prueba Cinco', 'Ofrezco de contado.', 'offer'),
  )
  await contact(a, 'Trabaja en una obra en Rionegro. Quiere verla.')
  await plan(a, 'visit', 'Mostrar la máquina', today, '15:30')
  await must(staff, 'rpc/qualify_buyer', {
    p_opportunity_id: a,
    p_qualification: 'qualified',
    p_timeframe: 'this_month',
    p_intent: 'Una obra propia en Rionegro',
    p_budget_max: 365_000_000,
    p_budget_currency: 'COP',
  })
  await must(staff, 'rpc/record_activity', {
    p_opportunity_id: a,
    p_kind: 'presentation',
    p_body: '',
  })
  await move(a)
  await offer(a, 350_000_000)
  await offer(a, 372_000_000, 'COP', 'owner')
  const b = await open(
    await inquire(excavator.slug, 'Persona de Prueba Seis', '¿Reciben un usado en parte de pago?'),
  )
  await contact(b, 'No recibimos usados. Lo va a pensar.')
  await move(b)
  await offer(b, 340_000_000)

  const c = await open(await inquire(pickup.slug, 'Persona de Prueba Siete', 'La quiero.', 'offer'))
  await contact(c, 'Vino a verla y le gustó.')
  await move(c)
  const accepted = await offer(c, 138_000_000)
  await must(staff, 'rpc/set_offer_status', { p_offer_id: accepted, p_status: 'accepted' })
  await must(staff, 'rpc/reserve_asset', {
    p_opportunity_id: c,
    p_offer_id: accepted,
    p_expires_on: plus(2),
    p_note: 'Espera la aprobación del crédito.',
  })
  await plan(c, 'whatsapp', 'Preguntar por el crédito', plus(2))

  const d = await open(
    await inquire(roller.slug, 'Persona de Prueba Ocho', 'Me interesa.', 'offer'),
  )
  await contact(d, 'Cierra esta semana.')
  await move(d)
  await offer(d, 280_000_000)
  const sale = await must(staff, 'rpc/confirm_sale', {
    p_opportunity_id: d,
    p_final_price: 280_000_000,
    p_currency: 'COP',
    p_closed_on: today,
    p_notes: 'Venta sintética de ejemplo.',
    p_withdraw_listing: false,
    p_idempotency_key: randomUUID(),
  })
  await must(staff, 'rpc/set_sale_attribution', {
    p_sale_id: sale,
    p_attribution: 'tlv',
    p_reason: 'Escribió desde la publicación (ejemplo).',
  })
  const commission = await must(staff, 'rpc/record_commission', {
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
  await must(staff, 'rpc/confirm_commission', { p_commission_id: commission })
  await must(staff, 'rpc/record_commission_payment', {
    p_commission_id: commission,
    p_amount: 5_000_000,
    p_paid_on: today,
    p_reference: 'Recibo sintético 1',
    p_idempotency_key: randomUUID(),
  })
  const bulldozer = await publishedAsset(staff, 'machinery', '[Sintético] Bulldozer de ejemplo')
  const f = await open(await inquire(bulldozer.slug, 'Persona de Prueba Once', '¿Dónde está?'))
  await contact(f, 'Dice que hablará con el propietario.')
  await must(staff, 'rpc/record_owner_sale', {
    p_asset_id: bulldozer.id,
    p_final_price: null,
    p_currency: null,
    p_closed_on: today,
    p_notes: '',
    p_idempotency_key: randomUUID(),
  })
  const lost = await open(await inquire(loader.slug, 'Persona de Prueba Nueve', '¿Precio final?'))
  await contact(lost, 'Se sale de su presupuesto.')
  await must(staff, 'rpc/close_opportunity', { p_opportunity_id: lost, p_reason: 'price' })
  await must(visitor, 'rpc/submit_seller_request', {
    p_idempotency_key: randomUUID(),
    p_kind: 'machinery',
    p_description: 'Retroexcavadora de ejemplo, 2016',
    p_name: 'Persona de Prueba Diez',
    p_phone: '+573000000199',
    p_city: 'Rionegro',
    p_consent_version: 'asesoria-prueba',
  })
})

test('pantallas con datos', async ({ page }) => {
  await staffSignIn(page)
  const staff = await api(STAFF)
  const find = async (name: string) =>
    (
      await must<{ id: string }[]>(
        staff,
        `opportunity_board?buyer_name=eq.${encodeURIComponent(name)}&select=id`,
      )
    )[0]!.id
  const sales = await must<{ id: string; attribution: string }[]>(
    staff,
    'sales?select=id,attribution',
  )
  const sale = sales.find((x) => x.attribution === 'tlv')
  const review = sales.find((x) => x.attribution === 'pending')
  const shots = [
    ['/admin', '01-panel'],
    ['/admin/consultas', '02-bandeja'],
    ['/admin/oportunidades', '03-oportunidades'],
    [`/admin/oportunidades/${await find('Persona de Prueba Siete')}`, '04-oportunidad-reservada'],
    [`/admin/oportunidades/${await find('Persona de Prueba Cinco')}`, '05-historial-y-ofertas'],
    ['/admin/seguimientos', '06-agenda'],
    [`/admin/ventas/${sale!.id}`, '08-venta-y-comision'],
    ['/admin/ventas', '08-ventas'],
    [`/admin/ventas/${review!.id}`, '15-atribucion-por-revisar'],
    ['/admin/reportes', '10-reportes'],
    ['/admin/notificaciones', '11-avisos'],
    ['/admin/asesorias', '13-asesorias'],
    ['/vender/asesoria', '14-pedir-asesoria'],
  ] as const
  for (const [path, name] of shots) {
    await page.goto(path)
    await expect(page.locator('h1')).toBeVisible()
    await healthy(page, name)
    await capture(page, name)
  }
  await page.goto(`/admin/oportunidades/${await find('Persona de Prueba Seis')}`)
  await page.getByRole('button', { name: 'Registrar una oferta' }).click()
  const offer = page.locator('form').filter({ hasText: 'De quién es' })
  await offer.getByLabel(/^Importe/).fill('360,5')
  await offer.getByRole('button', { name: 'Registrar la oferta' }).click()
  await expect(offer.getByRole('alert')).toBeVisible()
  await healthy(page, 'oferta con error')
  await capture(page, '07-oferta-con-error')
  await page.goto(`/admin/ventas/${sale!.id}`)
  await page.getByRole('button', { name: 'Registrar un cobro' }).click()
  await capture(page, '09-comision-cobro')
})
