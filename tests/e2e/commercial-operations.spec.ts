import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { must, randomPhone } from '../support/local-api'
import { isMobile, watchConsole } from './helpers'
import {
  api,
  healthy,
  NO_STACK,
  ownerSignIn,
  publishedAsset,
  STAFF,
  staffPassword,
  staffSignIn,
} from './support/local'

/**
 * RFC-006 against the REAL local Supabase stack: from an inquiry to a collected commission, two
 * buyers for one asset, and what happens when things go wrong. Everything is synthetic.
 */
test.skip(NO_STACK, 'requiere el stack local de Supabase')
test.use({ actionTimeout: 8_000 })

type Api = Awaited<ReturnType<typeof api>>
const today = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10)
const plus = (days: number) =>
  new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10)

const done = (page: Page, text: string | RegExp) =>
  expect(page.getByTestId('commerce-notice')).toContainText(text)
const stage = (page: Page) => page.getByTestId('stage').first()
async function panel(page: Page, title: string) {
  const button = page.getByRole('button', { name: title, exact: true, expanded: false }).first()
  await button.click()
}
async function inquire(asset: { slug: string }, name: string, message: string) {
  const visitor = await api(null)
  const phone = randomPhone()
  await must(visitor, 'rpc/submit_listing_inquiry', {
    p_slug: asset.slug,
    p_idempotency_key: randomUUID(),
    p_interest: 'offer',
    p_name: name,
    p_phone: phone,
    p_message: message,
    p_consent_version: 'consulta-prueba',
  })
  return phone
}
const leadId = async (staff: Api, name: string) =>
  (
    await must<{ id: string }[]>(
      staff,
      `leads?name=eq.${encodeURIComponent(name)}&select=id&order=created_at.desc`,
    )
  )[0]!.id
/** Opportunity in negotiation, through the API: the steps before are covered by scenario A. */
async function negotiating(staff: Api, asset: { slug: string }, name: string) {
  await inquire(asset, name, 'Me interesa.')
  const id = await must(staff, 'rpc/open_opportunity', { p_lead_id: await leadId(staff, name) })
  await must(staff, 'rpc/record_activity', {
    p_opportunity_id: id,
    p_kind: 'call',
    p_body: 'Habló con el equipo.',
    p_reached: true,
  })
  await must(staff, 'rpc/move_opportunity', { p_opportunity_id: id, p_to: 'negotiating' })
  return id
}
async function sell(page: Page, price: string) {
  await panel(page, 'Confirmar la venta')
  const form = page.locator('form').filter({ hasText: 'No registra pagos ni comisiones' })
  await form.getByLabel(/^Precio final/).fill(price)
  await form.getByRole('button', { name: 'Confirmar la venta' }).click()
  await form.getByRole('button', { name: 'Sí, confirmar la venta' }).click()
}

test.describe('A. de la consulta a la comisión cobrada', () => {
  test('el equipo lleva una consulta hasta el cobro y el panel lo refleja', async ({ page }) => {
    test.setTimeout(150_000)
    const run = `${Date.now().toString(36)}a`
    const buyer = `Compradora ${run}`
    const staff = await api(STAFF)
    const asset = await publishedAsset(staff, 'machinery', `[Sintético] Excavadora ${run}`)
    await inquire(asset, buyer, '¿Aceptan una oferta de contado?')
    const problems = watchConsole(page)
    await staffSignIn(page)

    // Inbox: search, original message, start of the opportunity.
    await expect(page.getByTestId('pending-work')).toContainText('Consultas nuevas')
    await page.goto(`/admin/consultas?q=${run}`)
    await expect(page.getByTestId('leads').getByRole('listitem')).toHaveCount(1)
    await healthy(page, 'bandeja')
    await page.goto(`/admin/consultas?q=${run}`)
    await page.getByRole('link', { name: buyer }).click()
    await page.getByRole('button', { name: 'Abrir una oportunidad' }).click()
    await expect(page).toHaveURL(/\/admin\/oportunidades\/[0-9a-f-]{36}$/)
    const opportunity = new URL(page.url()).pathname
    await expect(stage(page)).toHaveText('Por contactar')
    await expect(page.getByText('¿Aceptan una oferta de contado?')).toBeVisible()

    // Opening WhatsApp or the phone is not a contact, and an unanswered call is not one either.
    await expect(page.getByRole('link', { name: /Abrir WhatsApp/ })).toHaveAttribute(
      'href',
      /^https:\/\/wa\.me\/57\d{10}$/,
    )
    await page.getByLabel(/¿Pudieron hablar\?/).selectOption('no')
    await page.getByRole('button', { name: 'Guardar en el historial' }).click()
    await done(page, 'Contacto registrado')
    await expect(page.getByTestId('history')).toContainText('Llamada: sin respuesta')
    await expect(stage(page)).toHaveText('Por contactar')
    // Missing answer: the form says which field and stores nothing.
    await page.getByRole('button', { name: 'Guardar en el historial' }).click()
    await expect(page.getByText('Indicá si la persona respondió.')).toBeVisible()
    await page.getByLabel(/¿Pudieron hablar\?/).selectOption('yes')
    await page
      .locator('form')
      .filter({ hasText: 'Qué pasó' })
      .getByLabel(/^Detalle/)
      .fill('Quiere ver la máquina esta semana.')
    await page.getByRole('button', { name: 'Guardar en el historial' }).click()
    await expect(stage(page)).toHaveText('Contactada')

    // Follow-up.
    await panel(page, 'Programar un seguimiento')
    const schedule = page.locator('form').filter({ hasText: 'Qué hay que hacer' })
    await schedule.getByLabel(/Qué hay que hacer/).selectOption('visit')
    await schedule.getByLabel(/^Detalle/).fill('Mostrar la máquina')
    await schedule.getByLabel(/^Fecha/).fill(today)
    await schedule.getByLabel(/^Hora/).fill('15:30')
    await schedule.getByRole('button', { name: 'Programar' }).click()
    await done(page, 'Seguimiento programado')
    await expect(page.getByTestId('follow-ups')).toContainText('Hoy, 15:30')
    await healthy(page, 'oportunidad')
    await page.goto('/admin/seguimientos')
    await expect(page.getByRole('list', { name: 'Para hoy' })).toContainText(buyer)
    await healthy(page, 'agenda')

    // What the buyer said, and the presentation to the owner.
    await page.goto(opportunity)
    await panel(page, 'Calificar')
    const qualify = page.locator('form').filter({ hasText: 'Cómo lo ves' })
    await qualify.getByLabel(/Cómo lo ves/).selectOption('qualified')
    await qualify.getByLabel(/Para qué la quiere/).fill('Una obra propia')
    await qualify.getByLabel(/Cuándo compraría/).selectOption('this_month')
    await qualify.getByLabel(/Hasta cuánto/).fill('370.000.000')
    await qualify.getByRole('button', { name: 'Guardar la calificación' }).click()
    await expect(page.getByTestId('qualification')).toHaveText('Interés serio')
    await page.getByLabel(/^Qué pasó/).selectOption('presentation')
    await page.getByRole('button', { name: 'Guardar en el historial' }).click()
    await expect(page.getByTestId('history')).toContainText('Se presentó la persona al propietario')

    // Negotiation and offer.
    await page.goto(opportunity)
    await page.getByRole('button', { name: 'Pasar a negociación' }).click()
    await expect(stage(page)).toHaveText('En negociación')
    await panel(page, 'Registrar una oferta')
    const offer = page.locator('form').filter({ hasText: 'De quién es' })
    await offer.getByLabel(/^Importe/).fill('360,5')
    await offer.getByRole('button', { name: 'Registrar la oferta' }).click()
    await expect(page.getByText(/Escribí el importe en pesos enteros/)).toBeVisible()
    await offer.getByLabel(/^Importe/).fill('360.000.000')
    await offer.getByRole('button', { name: 'Registrar la oferta' }).click()
    await done(page, 'Oferta registrada')
    await expect(page.getByTestId('offers')).toContainText('360.000.000')
    await page.getByRole('button', { name: 'Aceptar', exact: true }).click()
    await done(page, 'Todavía no es una reserva ni una venta')
    await expect(stage(page)).toHaveText('En negociación')

    // Reservation: visible outside at once.
    await panel(page, 'Reservar el activo')
    await page.getByLabel(/^Vence el/).fill(plus(5))
    await page.getByRole('button', { name: 'Reservar para esta persona' }).click()
    await expect(stage(page)).toHaveText('Reservada')
    await expect(page.getByTestId('reservation')).toContainText('Vence el')
    await healthy(page, 'reservada')

    // Sale: a question first, the price of the accepted offer already filled in.
    await panel(page, 'Confirmar la venta')
    const sale = page.locator('form').filter({ hasText: 'No registra pagos ni comisiones' })
    await expect(sale.getByLabel(/^Precio final/)).toHaveValue('360.000.000')
    await sale.getByRole('button', { name: 'Confirmar la venta' }).click()
    await expect(sale.getByText('¿El trato ya está cerrado?')).toBeVisible()
    await healthy(page, 'confirmar venta')
    await sale.getByRole('button', { name: 'Sí, confirmar la venta' }).dblclick()
    await expect(stage(page)).toHaveText('Ganada')
    await expect(page.getByTestId('history')).toContainText('Se confirmó la venta')
    await page.goto(asset.path)
    await expect(page.locator('main')).toContainText(/Vendid[oa]/)
    await page.goto(opportunity)
    await page.getByRole('link', { name: /Ver la venta VEN-/ }).click()
    await expect(page.getByTestId('final-price')).toContainText('360.000.000')
    await healthy(page, 'venta')

    // Attribution first: a person decides, looking at what was recorded.
    await expect(page.getByTestId('attribution-status')).toHaveText('Atribución por revisar')
    await expect(page.getByTestId('evidence')).toContainText(/Consulta CON-\d+/)
    await expect(page.getByTestId('evidence')).toContainText('Llamada: hablaron')
    await expect(page.getByTestId('attribution-first')).toBeVisible()
    await page.getByLabel(/Quién lo trajo/).selectOption('tlv')
    await page.getByLabel(/^Por qué/).fill('Escribió desde la publicación')
    await page.getByRole('button', { name: 'Guardar la atribución' }).click()
    await done(page, 'Atribución guardada')

    // Commission: the terms in force over the closing price, not over the published one.
    await panel(page, 'Registrar la comisión')
    const commission = page.locator('form').filter({ hasText: 'Qué tan firme es' })
    await expect(commission.getByLabel(/Cómo se calcula/)).toHaveValue('standard')
    await expect(commission).toContainText('4% del precio final')
    await commission.getByLabel(/Cómo se calcula/).selectOption('percentage')
    await commission.getByLabel(/^Porcentaje/).fill('2,75')
    await commission.getByRole('button', { name: 'Registrar la comisión' }).click()
    await expect(commission.getByText(/explicá la excepción/)).toBeVisible()
    await commission.getByLabel(/Cómo se calcula/).selectOption('standard')
    await commission.getByRole('button', { name: 'Registrar la comisión' }).click()
    await expect(page.getByTestId('commission-status')).toHaveText('Acordada')
    await expect(page.getByTestId('commission')).toContainText('14.400.000')
    await page.getByRole('button', { name: 'Confirmar que ya corresponde cobrarla' }).click()
    await page.getByRole('button', { name: /^Sí, confirmar que ya corresponde/ }).click()
    await expect(page.getByTestId('commission-status')).toHaveText('Pendiente de cobro')
    await panel(page, 'Registrar un cobro')
    const payment = page.locator('form').filter({ hasText: 'Importe recibido' })
    await payment.getByLabel(/Importe recibido/).fill('15.000.000')
    await payment.getByLabel(/Cómo identificarlo/).fill('Recibo sintético 1')
    await payment.getByRole('button', { name: 'Registrar el cobro' }).click()
    await expect(payment.getByRole('alert')).toContainText('supera lo que falta cobrar')
    await payment.getByLabel(/Importe recibido/).fill('4.000.000')
    await payment.getByRole('button', { name: 'Registrar el cobro' }).click()
    await expect(page.getByTestId('commission-status')).toHaveText('Cobrada en parte')
    await expect(page.getByTestId('outstanding')).toContainText('10.400.000')
    await healthy(page, 'comisión')
    await panel(page, 'Registrar un cobro')
    await payment.getByLabel(/Importe recibido/).fill('10.400.000')
    await payment.getByLabel(/Cómo identificarlo/).fill('Recibo sintético 2')
    await payment.getByRole('button', { name: 'Registrar el cobro' }).click()
    await expect(page.getByTestId('commission-status')).toHaveText('Cobrada')

    // The panel and the report show it, without confusing prices.
    await page.goto('/admin')
    await expect(page.getByTestId('business')).toContainText('Ventas del equipo')
    await healthy(page, 'panel')
    const report = await must<{ sales: { total: number } }>(staff, 'rpc/commercial_report', {
      p_from: today,
      p_to: today,
    })
    expect(report.sales.total).toBeGreaterThanOrEqual(1)
    await page.goto('/admin/reportes?periodo=7&tipo=maquinaria')
    await expect(page.getByTestId('report-commissions')).toContainText('Cobradas')
    await healthy(page, 'reportes')
    await page.goto('/admin/ventas')
    await expect(page.getByTestId('sales')).toContainText(run)
    await healthy(page, 'ventas')
    expect(problems).toEqual([])
  })
})

test.describe('B. dos interesados, una venta', () => {
  test('se vende a uno, el otro queda cerrado con su historial', async ({ page }, testInfo) => {
    test.setTimeout(90_000)
    const run = `${Date.now().toString(36)}b`
    const staff = await api(STAFF)
    const asset = await publishedAsset(staff, 'vehicle', `[Sintético] Camioneta ${run}`)
    const first = await negotiating(staff, asset, `Primera ${run}`)
    const second = await negotiating(staff, asset, `Segundo ${run}`)
    await staffSignIn(page)
    await page.goto(`/admin/oportunidades?q=${run}`)
    if (isMobile(testInfo)) await expect(page.getByTestId('board')).toBeHidden()
    else
      await expect(
        page
          .getByTestId('board')
          .getByRole('region', { name: /En negociación/ })
          .getByRole('listitem'),
      ).toHaveCount(2)
    await healthy(page, 'tablero')
    await page.goto(`/admin/oportunidades/${second}`)
    await expect(page.getByTestId('rivals')).toContainText(`Primera ${run}`)

    // The first one reserves: nobody can reserve nor sell to the other.
    await must(staff, 'rpc/reserve_asset', { p_opportunity_id: first })
    await panel(page, 'Reservar el activo') // page loaded before the reservation
    await page.getByRole('button', { name: 'Reservar para esta persona' }).click()
    await expect(page.locator('form [role="alert"]')).toContainText('El activo está reservado')
    await page.reload()
    await expect(page.getByText(/reservado para otra persona/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Confirmar la venta' })).toHaveCount(0)

    await page.goto(`/admin/oportunidades/${first}`)
    await sell(page, '140.000.000')
    await expect(stage(page)).toHaveText('Ganada')
    await page.goto(`/admin/oportunidades/${second}`)
    await expect(stage(page)).toHaveText('Perdida')
    await expect(page.getByText('El activo se vendió').first()).toBeVisible()
    await expect(page.getByTestId('history')).toContainText('Llamada: hablaron')
    await expect(page.getByText(/No se puede reabrir/)).toBeVisible()
    await healthy(page, 'perdida')
  })
})

test.describe('C. seguridad', () => {
  const ROUTES = [
    '/admin/oportunidades',
    '/admin/oportunidades/nueva',
    '/admin/seguimientos',
    '/admin/ventas',
    '/admin/reportes',
    '/admin/notificaciones',
    '/admin/asesorias',
  ]
  test('sin sesión, como propietaria o sin segundo factor no se ve nada', async ({ page }) => {
    for (const route of ROUTES) {
      await page.goto(route)
      await expect(page, route).toHaveURL(/\/admin\/ingresar/)
    }
    await expect(async () => {
      await staffPassword(page)
      await expect(page).toHaveURL(/\/admin\/verificacion/)
    }).toPass({ timeout: 20_000 })
    await page.goto('/admin/ventas')
    // Another suite that enters the code closes this half-open session: then it asks to sign in.
    await expect(page).toHaveURL(/\/admin\/(verificacion|ingresar)/)
    await expect(page.getByTestId('sales')).toHaveCount(0)
    await page.context().clearCookies()
    await ownerSignIn(page, 'propietaria.a@tlv.test')
    await page.goto('/admin/oportunidades')
    await expect(page.getByTestId('staff-denied')).toBeVisible()
    await expect(page.getByTestId('pipeline-list')).toHaveCount(0)
  })
  test('por la API: transiciones inválidas y venta repetida se rechazan', async () => {
    const run = `${Date.now().toString(36)}c`
    const staff = await api(STAFF)
    const asset = await publishedAsset(staff, 'machinery', `[Sintético] Reglas ${run}`)
    const id = await negotiating(staff, asset, `Reglas ${run}`)
    const code = async (name: string, body: unknown) =>
      (await staff(`rpc/${name}`, body)).data?.code
    expect(await code('move_opportunity', { p_opportunity_id: id, p_to: 'won' })).toBe('TLV02')
    const sale = {
      p_opportunity_id: id,
      p_final_price: 300_000_000,
      p_currency: 'COP',
      p_closed_on: today,
      p_notes: '',
      p_withdraw_listing: false,
      p_idempotency_key: randomUUID(),
    }
    expect(await code('confirm_sale', { ...sale, p_final_price: -1 })).toBe('TLV03')
    expect(await code('confirm_sale', { ...sale, p_closed_on: plus(2) })).toBe('TLV03')
    await must(staff, 'rpc/confirm_sale', sale)
    expect(['TLV02', 'TLV09']).toContain(
      await code('confirm_sale', { ...sale, p_idempotency_key: randomUUID() }),
    )
    expect(await code('reopen_opportunity', { p_opportunity_id: id, p_note: 'Porque sí' })).toBe(
      'TLV02',
    )
  })
})

test.describe('D. cuando algo cambia', () => {
  test('reserva cancelada, venta corregida en dólares, anulada y oportunidad perdida', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const run = `${Date.now().toString(36)}d`
    const staff = await api(STAFF)
    const asset = await publishedAsset(staff, 'machinery', `[Sintético] Cargador ${run}`)
    const id = await negotiating(staff, asset, `Cambios ${run}`)
    await must(staff, 'rpc/reserve_asset', { p_opportunity_id: id })
    await must(staff, 'rpc/schedule_follow_up', {
      p_opportunity_id: id,
      p_kind: 'call',
      p_action: 'Llamar para confirmar',
      p_due_on: today,
    })
    await staffSignIn(page)
    await page.goto(`/admin/oportunidades/${id}`)

    await panel(page, 'Reprogramar')
    await page
      .getByTestId('follow-ups')
      .getByLabel(/^Fecha/)
      .fill(plus(3))
    await page.getByRole('button', { name: 'Guardar la fecha nueva' }).click()
    await done(page, 'Seguimiento reprogramado')
    await expect(page.getByTestId('history')).toContainText('Se reprogramó un seguimiento')
    await panel(page, 'Completar')
    await page.getByLabel(/Cómo salió/).fill('Pidió más tiempo.')
    await page.getByRole('button', { name: 'Marcar como completado' }).click()
    await done(page, 'Seguimiento completado')

    await panel(page, 'Terminar la reserva')
    const end = page.getByTestId('reservation')
    await end.getByLabel(/^Motivo/).fill('No consiguió la plata a tiempo')
    await end.locator('form').getByRole('button', { name: 'Terminar la reserva' }).click()
    await end.getByRole('button', { name: 'Sí, terminar la reserva' }).click()
    await done(page, 'Reserva terminada')
    await expect(stage(page)).toHaveText('En negociación')

    // Sale in dollars, corrected: both figures remain.
    await panel(page, 'Confirmar la venta')
    const sale = page.locator('form').filter({ hasText: 'No registra pagos ni comisiones' })
    await sale.getByLabel(/^Precio final/).fill('88.000,50')
    await sale.getByLabel(/^Moneda/).selectOption('USD')
    await sale.getByRole('button', { name: 'Confirmar la venta' }).click()
    await sale.getByRole('button', { name: 'Sí, confirmar la venta' }).click()
    await expect(stage(page)).toHaveText('Ganada')
    await page.getByRole('link', { name: /Ver la venta/ }).click()
    await expect(page.getByTestId('final-price')).toHaveText(/US\$\s88\.000,50/)
    await panel(page, 'Corregir los datos')
    const correct = page.locator('form').filter({ hasText: 'Motivo de la corrección' })
    await correct.getByLabel(/^Precio final/).fill('87.500')
    await correct.getByLabel(/Motivo de la corrección/).fill('Se había escrito mal el importe')
    await correct.getByRole('button', { name: 'Guardar la corrección' }).click()
    await expect(page.getByTestId('final-price')).toHaveText(/US\$\s87\.500/)
    await expect(page.getByTestId('corrections')).toContainText('88.000,50')
    await healthy(page, 'venta corregida')
    // Dollars and pesos never add up.
    await page.goto('/admin/reportes')
    await expect(page.getByTestId('report-sales')).toContainText('US$')

    await page.goBack()
    await panel(page, 'Anular la venta')
    const annul = page.locator('form').filter({ hasText: 'Para cuando el trato se cayó' })
    await annul.getByLabel(/^Motivo/).fill('El comprador se arrepintió')
    await annul.getByRole('button', { name: 'Anular la venta' }).click()
    await annul.getByRole('button', { name: 'Sí, anular la venta' }).click()
    await expect(page.getByTestId('sale-status')).toHaveText('Anulada')
    const visitor = await api(null)
    const { data } = await visitor(`public_listings?slug=eq.${asset.slug}&select=slug`)
    expect(data).toEqual([]) // nothing is republished by itself
    await page.goto(`/admin/oportunidades/${id}`)
    await expect(stage(page)).toHaveText('En negociación')
    await panel(page, 'Marcar como perdida')
    const lose = page.locator('form').filter({ hasText: 'Por qué' })
    await lose.getByLabel(/Por qué/).selectOption('financing')
    await lose.getByRole('button', { name: 'Marcar como perdida' }).click()
    await expect(stage(page)).toHaveText('Perdida')
    await panel(page, 'Reabrir la oportunidad')
    await page.getByLabel(/Por qué se reabre/).fill('Volvió a llamar')
    await page.getByRole('button', { name: 'Reabrir', exact: true }).click()
    await done(page, 'Oportunidad reabierta')
    const audit = await must<{ action: string }[]>(
      staff,
      `audit_events?select=action&order=id.desc&limit=60`,
    )
    expect(audit.length).toBeGreaterThan(0)
  })
})

test.describe('E. pedidos para vender y avisos', () => {
  test('alguien pide asesoría, el equipo recibe el aviso y responde', async ({ page }) => {
    test.setTimeout(60_000)
    const run = `${Date.now().toString(36)}e`
    await page.goto('/vender')
    await page.getByRole('link', { name: 'Pedir asesoría' }).click()
    await expect(page).toHaveURL(/\/vender\/asesoria$/)
    await healthy(page, 'pedido')
    await page.getByLabel(/Qué querés vender/).selectOption('machinery')
    await page.getByLabel(/Contanos qué es/).fill('Minicargador de ejemplo, 2019')
    await page.getByLabel(/Tu nombre/).fill(`Vendedora ${run}`)
    await page.getByLabel(/^Celular/).fill(randomPhone().slice(3))
    await page.getByLabel(/Autorizo/).check()
    await page.getByRole('button', { name: 'Pedir que me llamen' }).click()
    await expect(page.getByTestId('request-received')).toContainText(/ASE-\d{5}/)
    await healthy(page, 'pedido recibido')

    await staffSignIn(page)
    await page.getByTestId('notices-link').click()
    await expect(page.getByTestId('notices')).toContainText('Pedido de asesoría')
    await healthy(page, 'avisos')
    await page.goto('/admin/asesorias')
    const item = page.getByRole('listitem').filter({ hasText: run })
    await item.getByRole('button', { name: 'Actualizar' }).click()
    await item.getByLabel(/^Estado/).selectOption('contacted')
    await item.getByLabel(/Nota del equipo/).fill('Pasa las fotos el lunes.')
    await item.getByRole('button', { name: 'Guardar' }).click()
    await done(page, 'Pedido actualizado')
    await expect(item).toContainText('Contactado')
    await healthy(page, 'asesorías')
  })
  test('un interesado que llamó se anota a mano, una sola vez', async ({ page }) => {
    const run = `${Date.now().toString(36)}f`
    const staff = await api(STAFF)
    const asset = await publishedAsset(staff, 'vehicle', `[Sintético] Carro ${run}`)
    const phone = randomPhone().slice(3)
    await staffSignIn(page)
    for (const attempt of [1, 2]) {
      await page.goto(`/admin/oportunidades/nueva?activo=${asset.id}`)
      if (attempt === 1) await healthy(page, 'anotar interesado')
      await page.getByLabel(/^Nombre/).fill(`Llamada ${run}`)
      await page.getByLabel(/^Teléfono/).fill(phone)
      await page.getByLabel(/Cómo llegó/).selectOption('phone')
      await page.getByLabel(/Cómo autorizó/).fill('Llamó y pidió que le escriban')
      await page.getByRole('button', { name: 'Abrir la oportunidad' }).click()
      if (attempt === 1) await expect(page).toHaveURL(/\/admin\/oportunidades\/[0-9a-f-]{36}$/)
      else
        await expect(page.locator('form [role="alert"]')).toContainText(
          'ya tiene una oportunidad abierta',
        )
    }
  })
})

test.describe('F. quién trajo al comprador', () => {
  const ownerSale = async (page: Page) => {
    await panel(page, 'La vendió el propietario')
    const form = page.locator('form').filter({ hasText: 'por su cuenta' })
    await form.getByRole('button', { name: 'Registrar la venta' }).click()
    await form.getByRole('button', { name: 'Sí, registrar la venta' }).click()
    await expect(page.locator('main')).toContainText('Es un estado final')
  }
  const saleOf = async (staff: Api, asset: string) =>
    (
      await must<{ id: string; attribution: string }[]>(
        staff,
        `sales?asset_id=eq.${asset}&status=eq.confirmed&select=id,attribution`,
      )
    )[0]!

  test('venta independiente: comisión cero y se cuenta aparte', async ({ page }) => {
    const run = `${Date.now().toString(36)}g`
    const staff = await api(STAFF)
    const asset = await publishedAsset(staff, 'machinery', `[Sintético] Independiente ${run}`)
    await staffSignIn(page)
    await page.goto(`/admin/inventario/${asset.id}`)
    await ownerSale(page)
    const sale = await saleOf(staff, asset.id)
    expect(sale.attribution).toBe('owner')
    await page.goto(`/admin/ventas/${sale.id}`)
    await expect(page.getByTestId('final-price')).toHaveText('Sin precio informado')
    await expect(page.getByTestId('no-commission')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Registrar la comisión' })).toHaveCount(0)
    await healthy(page, 'venta del propietario')
    const { data } = await staff('rpc/record_commission', {
      p_sale_id: sale.id,
      p_status: 'agreed',
      p_method: 'fixed',
      p_rate_bp: null,
      p_base_amount: null,
      p_amount: 1_000_000,
      p_currency: 'COP',
      p_terms_source: 'Por la API',
      p_note: 'Intento sintético',
    })
    expect(data.code).toBe('TLV09')
  })

  test('venta directa después de una presentación: queda para revisar y se puede corregir', async ({
    page,
  }) => {
    test.setTimeout(90_000)
    const run = `${Date.now().toString(36)}h`
    const staff = await api(STAFF)
    const asset = await publishedAsset(staff, 'vehicle', `[Sintético] Directa ${run}`)
    const id = await negotiating(staff, asset, `Presentado ${run}`)
    await must(staff, 'rpc/record_activity', {
      p_opportunity_id: id,
      p_kind: 'presentation',
      p_body: 'Se lo presentamos al propietario.',
    })
    await staffSignIn(page)
    await page.goto(`/admin/inventario/${asset.id}`)
    await ownerSale(page)
    const sale = await saleOf(staff, asset.id)
    expect(sale.attribution).toBe('pending')
    await page.goto('/admin')
    await expect(page.getByTestId('pending-work')).toContainText('Ventas por atribuir')
    await page.goto('/admin/ventas?estado=por-revisar')
    await expect(page.getByTestId('sales')).toContainText(run)
    await page.goto(`/admin/ventas/${sale.id}`)
    await expect(page.getByTestId('attribution')).toContainText('atendidos por el equipo')
    await healthy(page, 'por atribuir')

    // It was that buyer: the record is undone and made again from the opportunity.
    await panel(page, 'Anular la venta')
    const annul = page.locator('form').filter({ hasText: 'Para cuando el trato se cayó' })
    await annul.getByLabel(/^Motivo/).fill('La compró quien presentamos nosotros')
    await annul.getByRole('button', { name: 'Anular la venta' }).click()
    await annul.getByRole('button', { name: 'Sí, anular la venta' }).click()
    await expect(page.getByTestId('sale-status')).toHaveText('Anulada')
    await page.goto(`/admin/oportunidades/${id}`)
    await panel(page, 'Reabrir la oportunidad')
    await page.getByLabel(/Por qué se reabre/).fill('Compró directo después de la presentación')
    await page.getByRole('button', { name: 'Reabrir', exact: true }).click()
    await done(page, 'Oportunidad reabierta')
    await sell(page, '120.000.000')
    await expect(stage(page)).toHaveText('Ganada')
    await page.getByRole('link', { name: /Ver la venta/ }).click()
    await expect(page.getByTestId('evidence')).toContainText(
      'Se presentó la persona al propietario',
    )
    await expect(page.getByTestId('attribution-status')).toHaveText('Atribución por revisar')
  })
})
