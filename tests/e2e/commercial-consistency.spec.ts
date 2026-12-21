import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { must, randomPhone } from '../support/local-api'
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
 * What the screen says about an operation and what the database has (RFC-006,
 * docs/architecture/commercial-consistency.md). Answers are lost or delayed on purpose, in both hops:
 * database → app (fault proxy) and app → browser (route).
 */
test.skip(NO_STACK, 'requiere el stack local de Supabase')
test.use({ actionTimeout: 8_000 })
test.setTimeout(60_000)

type Api = Awaited<ReturnType<typeof api>>
const PROXY = `http://127.0.0.1:${process.env.E2E_FAULT_PORT ?? 54398}`
const today = new Date(Date.now() - 5 * 3_600_000).toISOString().slice(0, 10)

const fault = (rule: {
  on: string
  contains: string
  answer?: 'lose'
  reads?: { delay?: number; fail?: true; times?: number }
}) => fetch(`${PROXY}/__rules`, { method: 'POST', body: JSON.stringify(rule) })
const repair = (id: string) => fetch(`${PROXY}/__rules?contains=${id}`, { method: 'DELETE' })

const notice = (page: Page) => page.getByTestId('commerce-notice')
const stage = (page: Page) => page.getByTestId('stage').first()
const panel = (page: Page, title: string) =>
  page.getByRole('button', { name: title, exact: true, expanded: false }).first().click()
const isAction = (request: { method(): string; headers(): Record<string, string> }) =>
  request.method() === 'POST' && Boolean(request.headers()['next-action'])
const count = async (staff: Api, path: string) => (await must<unknown[]>(staff, path)).length

/** The server does the operation and its answer never reaches the browser. */
async function loseAnswer(page: Page) {
  let lost = false
  await page.route('**/admin/**', async (route) => {
    if (lost || !isAction(route.request())) return route.fallback()
    lost = true
    await route.fetch()
    await route.abort('connectionreset')
  })
}
async function unconfirmed(page: Page) {
  await expect(notice(page)).toHaveAttribute('data-state', 'unconfirmed')
  await expect(notice(page)).toContainText('No pudimos confirmar si se guardó')
  await expect(page.getByRole('button', { name: /Guardando…|Actualizando…/ })).toHaveCount(0)
  await page.unroute('**/admin/**')
}

async function negotiation(staff: Api, name: string) {
  const asset = await publishedAsset(staff, 'machinery', `[Sintético] ${name}`)
  const visitor = await api(null)
  await must(visitor, 'rpc/submit_listing_inquiry', {
    p_slug: asset.slug,
    p_idempotency_key: randomUUID(),
    p_interest: 'offer',
    p_name: name,
    p_phone: randomPhone(),
    p_message: 'Me interesa.',
    p_consent_version: 'consulta-prueba',
  })
  const [lead] = await must<{ id: string }[]>(
    staff,
    `leads?name=eq.${encodeURIComponent(name)}&select=id`,
  )
  const id = await must(staff, 'rpc/open_opportunity', { p_lead_id: lead!.id })
  await must(staff, 'rpc/record_activity', {
    p_opportunity_id: id,
    p_kind: 'call',
    p_body: 'Habló con el equipo.',
    p_reached: true,
  })
  return { id, lead: lead!.id }
}
async function soldSale(staff: Api, name: string) {
  const { id } = await negotiation(staff, name)
  await must(staff, 'rpc/move_opportunity', { p_opportunity_id: id, p_to: 'negotiating' })
  return must(staff, 'rpc/confirm_sale', {
    p_opportunity_id: id,
    p_final_price: 300_000_000,
    p_currency: 'COP',
    p_closed_on: today,
    p_notes: '',
    p_withdraw_listing: false,
    p_idempotency_key: randomUUID(),
  })
}
async function correct(page: Page, price: string) {
  await panel(page, 'Corregir los datos')
  const form = page.locator('form').filter({ hasText: 'Motivo de la corrección' })
  await form.getByLabel(/^Precio final/).fill(price)
  await form.getByLabel(/Motivo de la corrección/).fill('Se había escrito mal')
  await form.getByRole('button', { name: 'Guardar la corrección' }).click()
}
const run = (letter: string) => `${Date.now().toString(36)}${letter}`

test.describe('guardado, pero la pantalla todavía no', () => {
  test('dice que está actualizando, avisa si demora y deja pedir los datos', async ({ page }) => {
    const staff = await api(STAFF)
    const sale = await soldSale(staff, `Demora ${run('a')}`)
    await staffSignIn(page)
    await page.goto(`/admin/ventas/${sale}`)
    await expect(page.getByTestId('final-price')).toContainText('300.000.000')
    // Only the first read after saving is slow: asking again works.
    await fault({ on: 'rpc/correct_sale', contains: sale, reads: { delay: 16_000, times: 1 } })
    await correct(page, '290.000.000')
    await expect(notice(page)).toContainText('Venta corregida')
    await expect(notice(page)).toHaveAttribute('data-state', 'refreshing')
    await expect(notice(page)).toContainText('Actualizando los datos de la pantalla')
    // The old price is still there, and the notice says so instead of leaving it as the truth.
    await expect(page.getByTestId('final-price')).toContainText('300.000.000')
    // Eight seconds without the data: that is when the screen starts to say it.
    await expect(notice(page)).toContainText('todavía puede ser lo anterior', { timeout: 12_000 })
    await healthy(page, 'actualizando')
    await capture(page, '40-guardado-actualizando')
    await notice(page).getByRole('button', { name: 'Ver los datos actuales' }).click()
    await expect(page.getByTestId('final-price')).toContainText('290.000.000')
    await expect(notice(page)).toHaveAttribute('data-state', 'saved')
    await expect(notice(page)).toHaveText(/^Venta corregida\. .*historial\.$/)
    expect(await count(staff, `sale_corrections?sale_id=eq.${sale}&select=id`)).toBe(1)
    await repair(sale)
  })

  test('si no se pueden leer los datos, lo guardado sigue dicho y se recupera', async ({
    page,
  }) => {
    const staff = await api(STAFF)
    const sale = await soldSale(staff, `Lectura ${run('b')}`)
    await staffSignIn(page)
    await page.goto(`/admin/ventas/${sale}`)
    await fault({ on: 'rpc/correct_sale', contains: sale, reads: { fail: true } })
    await correct(page, '280.000.000')
    await expect(page.getByText('No pudimos leer los datos')).toBeVisible()
    await expect(notice(page)).toContainText('Venta corregida')
    await capture(page, '41-guardado-sin-lectura')
    await repair(sale)
    await page.getByRole('button', { name: 'Volver a cargar los datos' }).click()
    await expect(page.getByTestId('final-price')).toContainText('280.000.000')
    expect(await count(staff, `sale_corrections?sale_id=eq.${sale}&select=id`)).toBe(1)
  })

  test('si la página nueva llega cortada, no se pierde el aviso ni la salida', async ({ page }) => {
    const staff = await api(STAFF)
    const sale = await soldSale(staff, `Cortada ${run('c')}`)
    await staffSignIn(page)
    await page.goto(`/admin/ventas/${sale}`)
    let cut = false
    await page.route('**/admin/**', async (route) => {
      if (cut || !isAction(route.request())) return route.fallback()
      cut = true
      const response = await route.fetch()
      const body = await response.text()
      // Up to the first mention of the new price: the result went through, the page did not.
      const end = body.indexOf('270.000.000')
      expect(end).toBeGreaterThan(0)
      await route.fulfill({ response, body: body.slice(0, end) })
    })
    await correct(page, '270.000.000')
    // The answer broke before the panel itself: the error screen keeps what was confirmed.
    await expect(page.getByRole('heading', { name: 'No pudimos mostrar los datos' })).toBeVisible()
    await expect(page.getByTestId('last-operation')).toContainText('Venta corregida')
    await healthy(page, 'página cortada')
    await capture(page, '42-pagina-cortada')
    await page.getByRole('button', { name: 'Ver los datos actuales' }).click()
    await expect(page.getByTestId('final-price')).toContainText('270.000.000')
    await expect(notice(page)).toContainText('Venta corregida')
    expect(await count(staff, `sale_corrections?sale_id=eq.${sale}&select=id`)).toBe(1)
  })
})

test.describe('sin respuesta: no se inventa ni un sí ni un no', () => {
  test('la base guardó y la aplicación no se enteró: se ve el dato y repetir no duplica', async ({
    page,
  }) => {
    const staff = await api(STAFF)
    const { id } = await negotiation(staff, `Perdida ${run('d')}`)
    await staffSignIn(page)
    await page.goto(`/admin/oportunidades/${id}`)
    await fault({ on: 'rpc/record_activity', contains: id, answer: 'lose' })
    const form = page.locator('form').filter({ hasText: 'Qué pasó' })
    await form.getByLabel(/^Qué pasó/).selectOption('note')
    await form.getByLabel(/^Detalle/).fill('Prefiere que la llamen de tarde.')
    await form.getByRole('button', { name: 'Guardar en el historial' }).click()
    await unconfirmed(page)
    await expect(page.getByTestId('history')).toContainText('Prefiere que la llamen de tarde.')
    await expect(form.getByLabel(/^Detalle/)).toHaveValue('Prefiere que la llamen de tarde.')
    await healthy(page, 'sin confirmar')
    // A random number could be somebody's: it does not go into the evidence.
    await page
      .getByRole('link', { name: /^\+57/ })
      .evaluate((link) => (link.textContent = '+573000000000'))
    await capture(page, '43-sin-confirmar')
    await form.getByRole('button', { name: 'Guardar en el historial' }).click()
    await expect(notice(page)).toHaveText('Nota guardada.')
    expect(await count(staff, `opportunity_activities?opportunity_id=eq.${id}&kind=eq.note`)).toBe(
      1,
    )
    await repair(id)
  })

  test('sin conexión no se guarda nada, no se pierde lo escrito y se puede repetir', async ({
    page,
    context,
  }) => {
    const staff = await api(STAFF)
    const { id } = await negotiation(staff, `Sin red ${run('e')}`)
    await staffSignIn(page)
    await page.goto(`/admin/oportunidades/${id}`)
    const form = page.locator('form').filter({ hasText: 'Qué pasó' })
    await form.getByLabel(/^Qué pasó/).selectOption('note')
    await form.getByLabel(/^Detalle/).fill('Nota escrita en la obra.')
    await context.setOffline(true)
    await form.getByRole('button', { name: 'Guardar en el historial' }).click()
    await expect(notice(page)).toContainText('No pudimos confirmar si se guardó')
    await expect(notice(page)).toContainText('Ahora no hay conexión')
    await expect(notice(page)).toHaveAttribute('data-state', 'unconfirmed')
    expect(await count(staff, `opportunity_activities?opportunity_id=eq.${id}&kind=eq.note`)).toBe(
      0,
    )
    await context.setOffline(false)
    await expect(form.getByLabel(/^Detalle/)).toHaveValue('Nota escrita en la obra.')
    await form.getByRole('button', { name: 'Guardar en el historial' }).click()
    await expect(notice(page)).toHaveText('Nota guardada.')
    await expect(page.getByTestId('history')).toContainText('Nota escrita en la obra.')
    expect(await count(staff, `opportunity_activities?opportunity_id=eq.${id}&kind=eq.note`)).toBe(
      1,
    )
  })

  test('cambiar los datos después de un intento guardado avisa y no los ignora', async ({
    page,
  }) => {
    const staff = await api(STAFF)
    const { id } = await negotiation(staff, `Cambio ${run('f')}`)
    await staffSignIn(page)
    await page.goto(`/admin/oportunidades/${id}`)
    const form = page.locator('form').filter({ hasText: 'Qué pasó' })
    const save = form.getByRole('button', { name: 'Guardar en el historial' })
    await form.getByLabel(/^Qué pasó/).selectOption('note')
    await form.getByLabel(/^Detalle/).fill('Ofrece 250.')
    await loseAnswer(page)
    await save.click()
    await unconfirmed(page)
    await form.getByLabel(/^Detalle/).fill('Ofrece 260.')
    await save.click()
    await expect(form.getByRole('alert')).toContainText('Un intento anterior con otros datos')
    await save.click()
    await expect(notice(page)).toHaveText('Nota guardada.')
    await expect(page.getByTestId('history')).toContainText('Ofrece 260.')
    expect(await count(staff, `opportunity_activities?opportunity_id=eq.${id}&kind=eq.note`)).toBe(
      2,
    )
  })
})

test('una consulta: la nota sin respuesta se repite sin duplicarse', async ({ page }) => {
  const staff = await api(STAFF)
  const { lead } = await negotiation(staff, `Nota ${run('g')}`)
  await staffSignIn(page)
  await page.goto(`/admin/consultas/${lead}`)
  await page.getByLabel(/Agregar una nota/).fill('Pide factura.')
  await loseAnswer(page)
  await page.getByRole('button', { name: 'Guardar la nota' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'No pudimos confirmar' })).toBeVisible()
  await page.unroute('**/admin/**')
  await page.getByRole('button', { name: 'Guardar la nota' }).click()
  await expect(page.getByText('Nota guardada.')).toBeVisible()
  expect(await count(staff, `lead_notes?lead_id=eq.${lead}&select=id`)).toBe(1)
})

test('todo el recorrido perdiendo cada respuesta: un registro por operación', async ({ page }) => {
  test.setTimeout(150_000)
  const staff = await api(STAFF)
  const { id } = await negotiation(staff, `Recorrido ${run('h')}`)
  await staffSignIn(page)
  await page.goto(`/admin/oportunidades/${id}`)
  /** The operation is done once, its answer is lost, and the page shows it anyway. */
  const lost = async (act: () => Promise<unknown>, shown: () => Promise<unknown>) => {
    await loseAnswer(page)
    await act()
    await unconfirmed(page)
    await shown()
  }
  const press = (name: string) => page.getByRole('button', { name, exact: true }).last().click()

  await lost(
    () => press('Pasar a negociación'),
    () => expect(stage(page)).toHaveText('En negociación'),
  )
  // The offer is sent again: its form and its key are still there.
  await panel(page, 'Registrar una oferta')
  await page.getByLabel(/^Importe/).fill('310.000.000')
  await lost(
    () => press('Registrar la oferta'),
    () => expect(page.getByTestId('offers')).toContainText('310.000.000'),
  )
  await press('Registrar la oferta')
  await expect(notice(page)).toHaveText('Oferta registrada.')
  expect(await count(staff, `offers?opportunity_id=eq.${id}&select=id`)).toBe(1)

  await panel(page, 'Reservar el activo')
  await lost(
    () => press('Reservar para esta persona'),
    () => expect(stage(page)).toHaveText('Reservada'),
  )
  expect(await count(staff, `reservations?opportunity_id=eq.${id}&select=id`)).toBe(1)

  await panel(page, 'Confirmar la venta')
  const sale = page.locator('form').filter({ hasText: 'No registra pagos ni comisiones' })
  await sale.getByLabel(/^Precio final/).fill('305.000.000')
  await sale.getByRole('button', { name: 'Confirmar la venta' }).click()
  await lost(
    () => sale.getByRole('button', { name: 'Sí, confirmar la venta' }).click(),
    () => expect(stage(page)).toHaveText('Ganada'),
  )
  expect(await count(staff, `sales?opportunity_id=eq.${id}&select=id`)).toBe(1)

  await page.getByRole('link', { name: /Ver la venta VEN-/ }).click()
  await expect(page.getByTestId('final-price')).toContainText('305.000.000')
  const saleId = new URL(page.url()).pathname.split('/').pop()!
  await lost(
    () => correct(page, '304.000.000'),
    () => expect(page.getByTestId('final-price')).toContainText('304.000.000'),
  )
  await press('Guardar la corrección')
  await expect(page.locator('form [role="alert"]').first()).toBeVisible()
  expect(await count(staff, `sale_corrections?sale_id=eq.${saleId}&select=id`)).toBe(1)

  await page.getByLabel(/Quién lo trajo/).selectOption('tlv')
  await page.getByLabel(/^Por qué/).fill('Escribió desde la publicación')
  await lost(
    () => press('Guardar la atribución'),
    () => expect(page.getByTestId('attribution-status')).not.toHaveText('Atribución por revisar'),
  )
  await panel(page, 'Registrar la comisión')
  await lost(
    () => press('Registrar la comisión'),
    () => expect(page.getByTestId('commission-status')).toHaveText('Acordada'),
  )
  expect(await count(staff, `commissions?sale_id=eq.${saleId}&select=id`)).toBe(1)
  await press('Confirmar que ya corresponde cobrarla')
  await page.getByRole('button', { name: /^Sí, confirmar que ya corresponde/ }).click()
  await expect(page.getByTestId('commission-status')).toHaveText('Pendiente de cobro')
  await panel(page, 'Registrar un cobro')
  await page.getByLabel(/Importe recibido/).fill('4.000.000')
  await page.getByLabel(/Cómo identificarlo/).fill('Recibo sintético')
  await lost(
    () => press('Registrar el cobro'),
    () => expect(page.getByTestId('commission-status')).toHaveText('Cobrada en parte'),
  )
  await press('Registrar el cobro')
  await expect(notice(page)).toContainText('Cobro registrado')
  expect(
    await count(
      staff,
      `commission_payments?select=id,commissions!inner(sale_id)&commissions.sale_id=eq.${saleId}`,
    ),
  ).toBe(1)
})

test('anular una venta sin respuesta: se ve anulada y no se puede anular dos veces', async ({
  page,
}) => {
  const staff = await api(STAFF)
  const sale = await soldSale(staff, `Anulada ${run('i')}`)
  await staffSignIn(page)
  await page.goto(`/admin/ventas/${sale}`)
  await panel(page, 'Anular la venta')
  const form = page.locator('form').filter({ hasText: 'Para cuando el trato se cayó' })
  await form.getByLabel(/^Motivo/).fill('El comprador desistió')
  await form.getByRole('button', { name: 'Anular la venta' }).click()
  await loseAnswer(page)
  await form.getByRole('button', { name: 'Sí, anular la venta' }).click()
  await unconfirmed(page)
  await expect(page.locator('main')).toContainText('Anulada')
  await expect(page.getByRole('button', { name: 'Anular la venta' })).toHaveCount(0)
})

test('doble toque: dos envíos seguidos del mismo formulario son una operación', async ({
  page,
}) => {
  const staff = await api(STAFF)
  const { id } = await negotiation(staff, `Doble ${run('j')}`)
  await staffSignIn(page)
  await page.goto(`/admin/oportunidades/${id}`)
  const form = page.locator('form').filter({ hasText: 'Qué pasó' })
  await form.getByLabel(/^Qué pasó/).selectOption('note')
  await form.getByLabel(/^Detalle/).fill('Un solo registro.')
  let sent = 0
  page.on('request', (request) => (sent += isAction(request) ? 1 : 0))
  await form.evaluate((element: HTMLFormElement) => {
    element.requestSubmit()
    element.requestSubmit()
  })
  await expect(notice(page)).toHaveText('Nota guardada.')
  expect(sent).toBe(1)
  expect(await count(staff, `opportunity_activities?opportunity_id=eq.${id}&kind=eq.note`)).toBe(1)
})
