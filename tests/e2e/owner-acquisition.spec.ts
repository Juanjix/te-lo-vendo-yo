import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { must, randomPhone } from '../support/local-api'
import { api, capture, healthy, NO_STACK, STAFF, staffSignIn } from './support/local'

/**
 * RFC-006.1: from a request of the site or a call to a client with a paid service. Real local
 * database, synthetic people. Screenshots (TLV_EVIDENCE) at 390, 768 and 1440 px.
 */
test.skip(NO_STACK, 'requiere el stack local de Supabase')
test.use({ actionTimeout: 8_000 })
test.setTimeout(90_000)

type Api = Awaited<ReturnType<typeof api>>
const today = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10)
const done = (page: Page, text: string | RegExp) =>
  expect(page.getByTestId('commerce-notice')).toContainText(text)
const stage = (page: Page) => page.getByTestId('prospect-stage').first()
const panel = (page: Page, title: string) =>
  page.getByRole('button', { name: title, exact: true, expanded: false }).first().click()
const count = async (staff: Api, path: string) => (await must<unknown[]>(staff, path)).length
const run = () => Date.now().toString(36)

async function request(name: string, phone: string, what: string) {
  const visitor = await api(null)
  await must(visitor, 'rpc/submit_seller_request', {
    p_idempotency_key: randomUUID(),
    p_kind: 'machinery',
    p_description: what,
    p_name: name,
    p_phone: phone,
    p_city: 'Bucaramanga',
    p_consent_version: 'asesoria-prueba',
  })
}

test('un pedido de asesoría llega a captación sin volver a escribir los datos', async ({
  page,
}) => {
  const staff = await api(STAFF)
  const name = `Propietaria ${run()}`
  const phone = randomPhone()
  const what = `[Sintético] Retroexcavadora ${run()}`
  await request(name, phone, what)
  await staffSignIn(page)

  await page.goto('/admin/asesorias')
  const row = page.getByRole('listitem').filter({ hasText: what })
  await row.getByRole('button', { name: 'Pasar a captación' }).click()
  await expect(page).toHaveURL(/\/admin\/captacion\/[0-9a-f-]{36}$/)
  const prospect = new URL(page.url()).pathname.split('/').pop()!
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
  await expect(stage(page)).toHaveText('Por contactar')
  await expect(page.getByTestId('prospect-requests')).toContainText(what)
  await expect(page.getByText('Con el pedido de asesoría del sitio')).toBeVisible()

  await page.goto('/admin/asesorias')
  await expect(row.getByRole('link', { name: 'Se sigue en Captación' })).toHaveAttribute(
    'href',
    `/admin/captacion/${prospect}`,
  )
  await expect(row.getByRole('button', { name: 'Pasar a captación' })).toHaveCount(0)

  // An unanswered call is not a contact; an answered one is.
  await page.goto(`/admin/captacion/${prospect}`)
  await page.getByLabel(/¿Pudieron hablar\?/).selectOption('no')
  await page.getByRole('button', { name: 'Guardar en el historial' }).click()
  await done(page, 'Contacto registrado')
  await expect(stage(page)).toHaveText('Por contactar')
  await page.getByLabel(/¿Pudieron hablar\?/).selectOption('yes')
  await page.getByRole('button', { name: 'Guardar en el historial' }).click()
  await expect(stage(page)).toHaveText('Contactado')
  expect(
    await must<{ status: string }[]>(
      staff,
      `seller_requests?select=status&prospect_id=eq.${prospect}`,
    ),
  ).toEqual([{ status: 'contacted' }])

  // One agenda for buyers and owners.
  await panel(page, 'Programar un seguimiento')
  const schedule = page.locator('form').filter({ hasText: 'Qué hay que hacer' })
  await schedule.getByLabel(/Qué hay que hacer/).selectOption('visit')
  await schedule.getByLabel(/^Detalle/).fill('Ver la máquina en la obra')
  await schedule.getByLabel(/^Fecha/).fill(today)
  await schedule.getByLabel(/^Hora/).fill('10:00')
  await schedule.getByRole('button', { name: 'Programar' }).click()
  await done(page, 'Seguimiento programado')
  await expect(page.getByTestId('follow-ups')).toContainText('Hoy, 10:00')
  await healthy(page, 'prospecto')
  await capture(page, '44-captacion-prospecto')
  await page.goto('/admin/seguimientos')
  const agenda = page.getByRole('list', { name: 'Para hoy' })
  await expect(agenda.getByRole('link', { name })).toHaveAttribute(
    'href',
    `/admin/captacion/${prospect}`,
  )

  // The board, then lost and reopened with their reasons.
  await page.goto('/admin/captacion')
  if (page.viewportSize()!.width >= 1024)
    await expect(page.getByRole('region', { name: /Contactado/ })).toContainText(name)
  else await expect(page.getByTestId('prospects')).toContainText(name)
  await healthy(page, 'captacion')
  await capture(page, '45-captacion-tablero')
  await page.goto(`/admin/captacion/${prospect}`)
  await panel(page, 'Marcar como perdido')
  const lose = page.locator('form').filter({ hasText: 'Por qué' })
  await lose.getByLabel(/Por qué/).selectOption('sells_alone')
  await lose.getByRole('button', { name: 'Marcar como perdido' }).click()
  await expect(stage(page)).toHaveText('Perdido')
  await expect(page.getByText('Prefiere vender por su cuenta')).toBeVisible()
  await panel(page, 'Volver a abrir')
  await page.getByLabel(/Por qué se reabre/).fill('Volvió a escribir')
  await page.getByRole('button', { name: 'Reabrir', exact: true }).click()
  await done(page, 'Prospecto reabierto')
  await expect(stage(page)).toHaveText('Contactado')
  expect(
    await count(staff, `owner_prospects?select=id&phone_e164=eq.${encodeURIComponent(phone)}`),
  ).toBe(1)
})

test('anotar a mano: si la respuesta se pierde, al recargar se sabe que se guardó', async ({
  page,
}) => {
  const staff = await api(STAFF)
  const name = `Propietario ${run()}`
  const digits = `31${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`
  await staffSignIn(page)
  await page.goto('/admin/captacion/nuevo')
  const fill = async () => {
    await page.getByLabel(/^Nombre/).fill(name)
    await page.getByLabel(/^Teléfono/).fill(digits)
    await page.getByLabel(/^Cómo llegó/).selectOption('tiktok')
    await page.getByLabel(/^Cómo aceptó/).fill('Respondió al video y pidió la llamada')
  }
  // The answer never reaches the browser, and the person reloads instead of trying again.
  let lost = false
  await page.route('**/admin/captacion/nuevo', async (route) => {
    if (lost || route.request().method() !== 'POST') return route.fallback()
    lost = true
    await route.fetch()
    await route.abort('connectionreset')
  })
  await fill()
  await page.getByRole('button', { name: 'Anotar' }).click()
  await expect(page.getByTestId('commerce-notice')).toHaveAttribute('data-state', 'unconfirmed')
  await page.unroute('**/admin/captacion/nuevo')
  const stored = await page.evaluate(() => sessionStorage.getItem('tlv:pending-operations'))
  // Only the key and the kind of operation: nothing the person typed.
  expect(stored).toContain('acq-create')
  expect(stored).not.toContain(digits)
  expect(stored).not.toContain(name)
  await page.reload()
  const pending = page.getByTestId('pending-operations')
  await expect(pending.locator('[data-state="saved"]')).toContainText('sí se guardó')
  await pending.getByRole('link', { name: 'Abrirlo' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
  expect(await count(staff, `owner_prospects?select=id&phone_e164=eq.%2B57${digits}`)).toBe(1)
  await page.reload()
  await expect(page.getByTestId('pending-operations')).toHaveCount(0)

  // Somebody else in the team tries to write the same person down: the screen says where to look.
  await page.goto('/admin/captacion/nuevo')
  await fill()
  await page.getByRole('button', { name: 'Anotar' }).click()
  await expect(
    page.getByRole('alert').filter({ hasText: 'ya tiene un prospecto abierto' }),
  ).toBeVisible()
  expect(await count(staff, `owner_prospects?select=id&phone_e164=eq.%2B57${digits}`)).toBe(1)
})

test('paquete de cinco máquinas: propuesta, aceptación, cobro anticipado y vigencia', async ({
  page,
}) => {
  const staff = await api(STAFF)
  const name = `[Sintético] Constructora ${run()}`
  const prospect = await must<string>(staff, 'rpc/create_prospect', {
    p_party_type: 'company',
    p_name: name,
    p_phone: randomPhone(),
    p_source: 'construction_company',
    p_basis: 'Pidió una propuesta para su flota',
    p_idempotency_key: randomUUID(),
    p_location: 'Bucaramanga, Santander',
    p_machine_count: 5,
  })
  await must(staff, 'rpc/record_prospect_activity', {
    p_prospect_id: prospect,
    p_kind: 'call',
    p_body: '',
    p_reached: true,
    p_idempotency_key: randomUUID(),
  })
  await staffSignIn(page)
  await page.goto(`/admin/captacion/${prospect}`)
  await page.getByRole('button', { name: 'Le interesa el servicio' }).click()
  await expect(stage(page)).toHaveText('Interesado')

  await page.getByRole('link', { name: 'Preparar una propuesta' }).click()
  await page.getByLabel(/¿Cuántas máquinas incluye\?/).fill('5')
  await page.getByRole('button', { name: 'Seguir' }).click()
  // The catalog price, read from the database; nothing to type.
  await expect(page.getByLabel(/^Precio/)).toContainText('4.000.000')
  for (let i = 1; i <= 5; i++) await page.getByLabel(`Máquina ${i}`).fill(`Excavadora ${i}`)
  await page.getByRole('button', { name: 'Guardar el borrador' }).click()
  await expect(page).toHaveURL(/\/admin\/propuestas\/[0-9a-f-]{36}$/)
  const proposalUrl = page.url()
  await expect(page.getByTestId('proposal-status')).toHaveText('Borrador')
  await page.getByRole('button', { name: 'Marcar como enviada' }).click()
  await expect(page.getByTestId('proposal-status')).toHaveText('Enviada')
  await healthy(page, 'propuesta')
  await capture(page, '46-propuesta')

  // What is shared with the client: no phone, no history, and not an invoice.
  await page.getByRole('link', { name: 'Ver para compartir o imprimir' }).click()
  const printable = page.getByTestId('printable-proposal')
  await expect(printable).toContainText('Propuesta comercial')
  await expect(printable).toContainText('4.000.000')
  await expect(printable).toContainText('No es una factura ni un contrato')
  await expect(printable).not.toContainText('+57')
  await capture(page, '47-propuesta-imprimible')

  await page.goto(proposalUrl)
  await page.getByRole('button', { name: 'Registrar la aceptación' }).click()
  await page.getByRole('button', { name: 'Sí, registrar la aceptación' }).click()
  await expect(page).toHaveURL(/\/admin\/servicios\/[0-9a-f-]{36}$/)
  const order = new URL(page.url()).pathname.split('/').pop()!
  await expect(page.getByTestId('payment-status').first()).toHaveText('Sin cobrar')
  // Nothing was lost on the way: after a reload, no notice of an operation without answer.
  await page.reload()
  await expect(page.getByTestId('item').first()).toBeVisible()
  await expect(page.getByTestId('pending-operations')).toHaveCount(0)
  await expect(page.getByTestId('item')).toHaveCount(5)
  // Accepting is not collecting: no machine can start yet.
  await expect(page.getByRole('button', { name: 'Iniciar el servicio' })).toHaveCount(0)

  const payment = page.locator('form').filter({ hasText: 'Cómo pagó' })
  await payment.getByLabel(/^Importe/).fill('1.000.000')
  await payment.getByLabel(/^Cómo pagó/).fill('Transferencia')
  await payment.getByRole('button', { name: 'Registrar el cobro' }).click()
  await done(page, 'Cobro registrado')
  await expect(page.getByTestId('payment-status').first()).toHaveText('Cobro parcial')
  await expect(page.getByRole('button', { name: 'Iniciar el servicio' })).toHaveCount(0)
  // More than the balance is refused, and nothing changes.
  await panel(page, 'Registrar un cobro')
  await payment.getByLabel(/^Importe/).fill('3.000.001')
  await payment.getByLabel(/^Cómo pagó/).fill('Transferencia')
  await payment.getByRole('button', { name: 'Registrar el cobro' }).click()
  await expect(
    page.getByRole('alert').filter({ hasText: 'supera lo que falta cobrar' }),
  ).toBeVisible()
  await payment.getByLabel(/^Importe/).fill('3.000.000')
  await payment.getByRole('button', { name: 'Registrar el cobro' }).click()
  await expect(page.getByTestId('payment-status').first()).toHaveText('Cobrada')
  await expect(page.getByTestId('ready-for-planning')).toContainText('Bucaramanga')
  await capture(page, '48-orden-cobrada')

  const first = page.getByTestId('item').first()
  await first.getByRole('button', { name: 'Iniciar el servicio' }).click()
  await first.getByLabel(/^Fecha de inicio/).fill(today)
  await first.getByRole('button', { name: 'Guardar la fecha de inicio' }).click()
  await expect(first.getByTestId('validity')).toHaveText(/Vigente · quedan 180 días/)
  await expect(page.getByTestId('item').nth(1).getByTestId('validity')).toHaveText('Por iniciar')
  await healthy(page, 'orden')

  const money = await must<{ amount: number; collected: number }[]>(
    staff,
    `service_order_board?select=amount,collected&id=eq.${order}`,
  )
  expect(money).toEqual([{ amount: 4_000_000, collected: 4_000_000 }])
  await page.goto('/admin/servicios?vista=vigentes')
  await expect(page.getByTestId('service-items')).toContainText('Excavadora 1')
  await capture(page, '49-servicios-vigentes')
})
