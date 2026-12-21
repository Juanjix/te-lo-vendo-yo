import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import sharp from 'sharp'
import { isMobile, watchConsole } from './helpers'

/**
 * RFC-004 end to end against the REAL local Supabase stack with the synthetic seed. Opt-in:
 *   TLV_E2E_SUPABASE=1 SUPABASE_URL=… SUPABASE_PUBLISHABLE_KEY=… pnpm e2e tests/e2e/inventory-marketplace.spec.ts
 * It publishes synthetic listings, so it refuses anything but localhost.
 */
const API = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321'
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? ''
const LOCAL = ['127.0.0.1', 'localhost'].includes(new URL(API).hostname)
test.skip(process.env.TLV_E2E_SUPABASE !== '1' || !LOCAL, 'requiere el stack local de Supabase')
test.describe.configure({ mode: 'serial' })

const PASSWORD = 'TlvLocal-2026-Demo'
const run = Date.now().toString(36)

async function signIn(page: Page, email = 'personal.demo@tlv.test') {
  await page.goto('/admin/ingresar')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill(PASSWORD)
  await page.getByRole('button', { name: 'Ingresar' }).click()
}
const photo = (color: string, width = 1800, height = 1200) =>
  sharp({ create: { width, height, channels: 3, background: color } })
    .withExif({ IFD0: { Make: 'CAMARA-SECRETA' }, IFD3: { GPSLatitude: '6/1 15/1 0/1' } })
    .jpeg()
    .toBuffer()
const file = (name: string, buffer: Buffer, mimeType = 'image/jpeg') => ({ name, mimeType, buffer })
const workflow = (page: Page) => page.getByTestId('workflow')
async function step(page: Page, button: string, result: RegExp | string) {
  await workflow(page).getByRole('button', { name: button, exact: true }).click()
  await expect(workflow(page).getByRole('status')).toContainText(result)
}
async function seriousViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes[0]?.target}`)
}
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

/** Direct API client: fixtures and manipulation attempts. */
async function api(email: string) {
  const session = await fetch(`${API}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD }),
  })
  const { access_token: token } = (await session.json()) as { access_token: string }
  return async (path: string, body?: unknown) => {
    const response = await fetch(`${API}/rest/v1/${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        apikey: KEY,
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    return { status: response.status, data: await response.json().catch(() => null) }
  }
}

let editorUrl = ''
let publicPath = ''
let title = ''
let publicPhoto = ''

test('maquinaria: del borrador a la ficha pública', async ({ page, browser }, testInfo) => {
  test.setTimeout(90_000)
  title = `[Sintético] Excavadora ${testInfo.project.name} ${run}`
  const problems = watchConsole(page)
  await signIn(page)
  await page.getByRole('link', { name: 'Cargar un activo' }).first().click()
  await page.getByRole('button', { name: 'Crear borrador' }).click()
  await expect(page.locator('main').getByRole('alert')).toContainText('Revisá los campos marcados')
  await page.getByLabel(/Qué es/).selectOption('excavadoras-orugas')
  await page.getByLabel(/Título comercial/).fill(title)
  await page.getByRole('button', { name: 'Crear borrador' }).click()
  await expect(page).toHaveURL(/\/admin\/inventario\/[0-9a-f-]{36}$/)
  editorUrl = page.url()

  // Required fields: the draft is saved, the submission is not.
  await page.getByLabel(/^Marca/).fill('Marca de ejemplo')
  await page.getByRole('button', { name: 'Guardar y enviar a revisión' }).click()
  await expect(page.locator('#editor').getByRole('alert')).toContainText(
    'Guardamos el borrador, pero falta',
  )
  await expect(page.locator('#model-error')).toHaveText(/Falta el modelo/)
  await expect(page.locator('#hours_used-error')).toBeVisible()

  await page.getByLabel(/^Modelo/).fill('Demo 210')
  await page.getByLabel(/^Año/).fill('2018')
  await page.getByLabel(/Horas de trabajo/).fill('8.450')
  await page.getByLabel(/Implementos/).fill('Martillo hidráulico')
  await page.getByLabel(/Estado general/).selectOption('good')
  await page.getByLabel(/Defectos conocidos/).fill('Fisura reparada en el balde\nAsiento gastado')
  await page.getByLabel(/Departamento/).selectOption('Antioquia')
  await page.getByLabel(/Ciudad/).fill('Medellín')
  await page.getByLabel(/Precio pedido/).fill('385.000.000')
  await page.getByLabel(/Cómo se muestra/).selectOption('shown')
  await page.getByLabel(/Número de serie/).fill(`SERIE-${run}`)
  await page.getByRole('button', { name: 'Guardar borrador' }).click()
  await expect(page.locator('#editor').getByRole('status')).toHaveText('Borrador guardado.')
  await page.reload()
  await expect(page.getByLabel(/^Modelo/)).toHaveValue('Demo 210')
  await expect(page.getByLabel(/Horas de trabajo/)).toHaveValue('8.450')

  // Photos: a disguised file is rejected; real ones are ordered, classified and removed.
  const input = page.getByTestId('photo-input')
  const photos = page.getByTestId('photos').getByRole('listitem')
  await input.setInputFiles(file('falsa.jpg', Buffer.from('<svg onload=alert(1)>')))
  await expect(page.getByText('No pudimos abrir la foto')).toBeVisible()
  await page.getByRole('button', { name: 'Descartar' }).click()
  await input.setInputFiles([
    file('uno.jpg', await photo('#c08020')),
    file('dos.jpg', await photo('#2060a0')),
    file('tres.jpg', await photo('#408040')),
  ])
  await expect(photos).toHaveCount(3)
  const order = () => photos.locator('img').evaluateAll((l) => l.map((i) => i.getAttribute('src')))
  const before = await order()
  await page.getByRole('button', { name: /Usar como portada la foto 3/ }).click()
  await expect.poll(order).toEqual([before[2], before[0], before[1]])
  await page.getByLabel(/Qué muestra la foto 2/).selectOption('machinery.id-plate')
  await expect(page.getByText('No se publica', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Quitar la foto 3/ }).click()
  await expect(photos).toHaveCount(2)
  const chooser = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: /Reemplazar la foto 1/ }).click()
  await (await chooser).setFiles(file('nueva.jpg', await photo('#a03030')))
  await expect.poll(async () => (await order())[0]).not.toBe(before[2])
  await expect(photos).toHaveCount(2)
  const draftPhoto = (await order())[0]!

  // Nothing is reachable from outside while it is a draft.
  const visitor = await (await browser.newContext()).newPage()
  expect((await visitor.request.get(draftPhoto)).status()).toBe(401)
  await visitor.goto(`/maquinaria?q=${encodeURIComponent(run)}`)
  await expect(visitor.getByText('Nada coincide con esa búsqueda')).toBeVisible()

  await page.getByRole('button', { name: 'Guardar y enviar a revisión' }).click()
  await expect(workflow(page)).toContainText('Esperando decisión')
  await expect(page.locator('#editor')).toHaveCount(0)
  await step(page, 'Aprobar versión', 'Todavía no es pública')
  await expect(workflow(page)).toContainText('Para publicar falta la autorización comercial')
  await workflow(page).getByRole('button', { name: 'Registrar autorización' }).click()
  await expect(workflow(page).getByRole('alert')).toBeVisible()
  await workflow(page)
    .getByLabel(/Referencia del acuerdo/)
    .fill(`ACUERDO-SINTETICO-${run}`)
  await step(page, 'Registrar autorización', 'registrada')
  await visitor.reload()
  await expect(visitor.getByText('Nada coincide con esa búsqueda')).toBeVisible()
  await step(page, 'Publicar', 'Publicado')

  // The anonymous buyer finds it, with approved photos only.
  const visitorProblems = watchConsole(visitor)
  await visitor.reload()
  await visitor.getByRole('link', { name: title }).click()
  await expect(visitor).toHaveURL(/\/maquinaria\/tlv-\d+$/)
  publicPath = new URL(visitor.url()).pathname
  await expect(visitor.getByTestId('asset-title')).toHaveText(title)
  await expect(visitor.getByTestId('asset-price')).toContainText('385.000.000')
  await expect(visitor.getByTestId('asset-defects').getByRole('listitem')).toHaveCount(2)
  await expect(visitor.getByText('Martillo hidráulico')).toBeVisible()
  const images = visitor.locator('figure img')
  await expect(images).toHaveCount(1)
  await expect
    .poll(() => images.evaluate((i: HTMLImageElement) => i.naturalWidth))
    .toBeGreaterThan(300) // density-corrected: the viewport width on mobile
  publicPhoto = await images.evaluate((i: HTMLImageElement) => i.src)
  const bytes = await (await visitor.request.get(publicPhoto)).body()
  const metadata = await sharp(bytes).metadata()
  expect(metadata.format).toBe('webp')
  expect(metadata.exif).toBeUndefined()
  const html = await visitor.content()
  for (const secret of [`SERIE-${run}`, 'ACUERDO-SINTETICO', 'asset-drafts'])
    expect(html).not.toContain(secret)
  const data = JSON.parse(
    (await visitor.locator('script[type="application/ld+json"]').textContent())!,
  )
  expect(data.offers).toMatchObject({ price: 385_000_000, priceCurrency: 'COP' })
  await expect(visitor.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    new RegExp(`${publicPath}$`),
  )
  await expect(visitor.locator('#consultar')).toContainText('TLV-')
  expect(await seriousViolations(visitor)).toEqual([])
  expect(await overflow(visitor)).toBeLessThanOrEqual(0)
  expect(visitorProblems).toEqual([])
  expect(problems).toEqual([])
  await visitor.goto('/')
  await expect(visitor.getByTestId('featured').getByRole('link', { name: title })).toBeVisible()
})

test('una versión nueva no cambia lo publicado hasta publicarla', async ({ page }) => {
  await signIn(page)
  await expect(page.getByTestId('staff-area')).toBeVisible()
  await page.goto(editorUrl)
  await step(page, 'Editar en una versión nueva', 'Abrimos una versión nueva')
  await page.getByLabel(/Precio pedido/).fill('359.000.000')
  await page.getByRole('button', { name: 'Guardar y enviar a revisión' }).click()
  await expect(workflow(page)).toContainText('Esperando decisión')
  await workflow(page).getByRole('button', { name: 'Rechazar' }).click()
  await expect(workflow(page).getByRole('alert')).toContainText('Escribí el motivo')
  await workflow(page)
    .getByLabel(/Motivo/)
    .fill('Falta confirmar el precio.')
  await step(page, 'Pedir correcciones', 'Pediste correcciones')
  await expect(page.getByText('Falta confirmar el precio.')).toBeVisible()
  await page.goto(publicPath)
  await expect(page.getByTestId('asset-price')).toContainText('385.000.000')
  await page.goto(editorUrl)
  await page.getByRole('button', { name: 'Guardar y enviar a revisión' }).click()
  await expect(workflow(page)).toContainText('Esperando decisión')
  await step(page, 'Aprobar versión', 'aprobada')
  await step(page, 'Publicar esta versión', 'Publicado')
  await expect(page.getByTestId('revisions').locator('> li')).toHaveCount(2)
  await page.goto(publicPath)
  await expect(page.getByTestId('asset-price')).toContainText('359.000.000')
})

test('disponibilidad: reservado, vendido y retiro con borrado de las fotos públicas', async ({
  page,
}) => {
  await signIn(page)
  await expect(page.getByTestId('staff-area')).toBeVisible()
  await page.goto(editorUrl)
  await step(page, 'Marcar como reservado', 'actualizada')
  await page.goto(publicPath)
  await expect(page.getByText('Reservada').first()).toBeVisible()
  await expect(page.locator('#consultar')).toContainText('Está reservado')
  await page.goto(editorUrl)
  await workflow(page).getByRole('button', { name: 'Marcar como vendido' }).click()
  await workflow(page).getByRole('button', { name: 'Sí, marcar como vendido' }).click()
  await expect(workflow(page)).toContainText('Es un estado final')
  await page.goto(publicPath)
  await expect(page.locator('#consultar')).toContainText('ya se vendió')
  await expect(page.getByTestId('mobile-contact-bar')).toHaveCount(0)

  expect((await page.request.get(publicPhoto)).status()).toBe(200)
  await page.goto(editorUrl)
  await step(page, 'Retirar de la publicación', 'Publicación retirada.')
  const gone = await page.request.get(publicPath)
  expect(gone.status()).toBe(404)
  expect(await gone.text()).toContain('Este activo no está publicado')
  expect((await page.request.get(`${publicPhoto}?t=${run}`)).status()).toBeGreaterThanOrEqual(400)
})

test('vehículos: filtros, orden y paginación viven en la URL', async ({ page }, testInfo) => {
  const staff = await api('personal.demo@tlv.test')
  const brand = `Marca-${testInfo.project.name}-${run}`
  await Promise.all(
    Array.from({ length: 14 }, async (_, i) => {
      const asset = (
        await staff('rpc/create_managed_asset', {
          p_kind: 'vehicle',
          p_category_code: i % 2 ? 'carros' : 'camionetas',
          p_title: `[Sintético] Vehículo ${i} ${run}`,
        })
      ).data as string
      const [revision] = (await staff(`asset_revisions?asset_id=eq.${asset}&select=id,updated_at`))
        .data as { id: string; updated_at: string }[]
      await staff('rpc/save_managed_draft', {
        p_revision_id: revision!.id,
        p_expected_version: revision!.updated_at,
        p_content: {
          title: `[Sintético] Vehículo ${i} ${run}`,
          brand,
          model: `M${i}`,
          year: 2010 + i,
          condition: 'good',
          location_department: 'Cundinamarca',
          location_city: 'Bogotá',
          mileage_km: 1000 * (i + 1),
          transmission: 'manual',
          fuel: 'diesel',
          asking_price_cop: 50_000_000 + i * 1_000_000,
          price_visibility: i === 0 ? 'on_request' : 'shown',
        },
      })
      await staff('rpc/submit_revision', { p_revision_id: revision!.id })
      await staff('rpc/approve_revision', { p_revision_id: revision!.id })
      await staff('rpc/record_commercial_authorization', {
        p_asset_id: asset,
        p_agreement_reference: 'SINTETICO',
      })
      const published = await staff('rpc/publish_revision', { p_revision_id: revision!.id })
      expect(published.status, JSON.stringify(published.data)).toBe(200)
    }),
  )

  const count = page.getByTestId('result-count')
  await page.goto('/vehiculos')
  if (isMobile(testInfo)) await page.getByText('Buscar y filtrar').click()
  await page.getByLabel(/^Marca/).selectOption(brand)
  await page.getByLabel(/Ordenar por/).selectOption('precio-menor')
  await page.getByRole('button', { name: 'Ver resultados' }).click()
  await expect(page).toHaveURL(/marca=Marca-.*orden=|orden=.*marca=Marca-/)
  await expect(count).toHaveText('14 publicaciones')
  const cards = page.getByTestId('listings').getByRole('article')
  await expect(cards).toHaveCount(12)
  await expect(cards.first()).toContainText('51.000.000')
  await expect(cards.first()).toContainText('Fotos en preparación')
  expect(await seriousViolations(page)).toEqual([])
  expect(await overflow(page)).toBeLessThanOrEqual(0)
  await page.getByRole('link', { name: 'Siguiente' }).click()
  await expect(page).toHaveURL(/pagina=2/)
  await expect(cards).toHaveCount(2)
  await expect(cards.last()).toContainText('Precio a consultar') // hidden prices go last
  await page.reload()
  await expect(cards).toHaveCount(2)
  await page.goBack()
  await expect(cards).toHaveCount(12)

  const b = encodeURIComponent(brand)
  for (const [query, total] of [
    [`marca=${b}&precio_max=52000000`, '2 publicaciones'],
    [`marca=${b}&anio_min=2020`, '4 publicaciones'],
    [`marca=${b}&uso_max=3000`, '3 publicaciones'],
    [`marca=${b}&categoria=carros&estado=disponible`, '7 publicaciones'],
    [`q=bogota+${run}+m13&marca=${b}`, '1 publicación'],
    [`marca=${b}&departamento=Antioquia`, '0 publicaciones'],
    [`marca=${b}&pagina=99`, '14 publicaciones'],
  ] as const) {
    await page.goto(`/vehiculos?${query}`)
    if (query.includes('pagina=99')) await expect(page.getByText('Nada coincide')).toBeVisible()
    else await expect(count, query).toHaveText(total)
  }
  await page.goto('/vehiculos?departamento=Vichada')
  await expect(page.getByText('Nada coincide con esa búsqueda')).toBeVisible()
})

test('el inventario se busca y se filtra; las pantallas del equipo son accesibles', async ({
  page,
}, testInfo) => {
  await signIn(page)
  await expect(page.getByTestId('summary')).toBeVisible()
  for (const path of [
    '/admin',
    '/admin/inventario',
    '/admin/inventario/nuevo',
    '/admin/publicaciones',
    new URL(editorUrl).pathname,
  ]) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await seriousViolations(page), path).toEqual([])
    expect(await overflow(page), path).toBeLessThanOrEqual(0)
  }
  await page.goto('/admin/inventario')
  await page.getByLabel(/Buscar/).fill(title)
  await page.getByLabel(/Disponibilidad/).selectOption('vendido')
  await page.getByRole('button', { name: 'Aplicar' }).click()
  await expect(page.getByTestId('inventory-count')).toHaveText('1 activo')
  const list = page.getByTestId(isMobile(testInfo) ? 'inventory-cards' : 'inventory-table')
  await expect(list.getByRole('link', { name: title })).toBeVisible()
  await expect(list).toContainText('Retirada')
})

test('seguridad: sin sesión o sin rol no hay lectura ni escritura', async ({ page, request }) => {
  const asset = new URL(editorUrl).pathname
  for (const path of [
    '/admin/inventario',
    '/admin/inventario/nuevo',
    '/admin/publicaciones',
    asset,
  ]) {
    const response = await request.get(path, { maxRedirects: 0 })
    expect(response.status(), path).toBe(307)
    expect(await response.text()).not.toContain(title)
  }
  const upload = `${asset}/fotos?version=${asset.split('/').pop()}`
  expect((await request.post(upload, { data: await photo('#111111') })).status()).toBe(401)

  const owner = await api('propietaria.a@tlv.test')
  const id = asset.split('/').pop()
  expect((await owner(`staff_inventory?asset_id=eq.${id}`)).data).toEqual([])
  expect((await owner(`asset_private_details?asset_id=eq.${id}`)).data).toEqual([])
  for (const [fn, body] of [
    ['create_managed_asset', { p_kind: 'vehicle', p_category_code: 'carros', p_title: 'Intruso' }],
    ['set_asset_availability', { p_asset_id: id, p_availability: 'available' }],
    ['withdraw_listing', { p_asset_id: id }],
    ['stale_public_media', { p_asset_id: id }],
  ] as const) {
    expect((await owner(`rpc/${fn}`, body)).data.code, fn).toBe('42501')
  }

  // Staff session: cross-origin posts and files that are not images are rejected by the server.
  await signIn(page)
  await expect(page.getByTestId('staff-area')).toBeVisible()
  const post = (origin: string, data: Buffer) =>
    page.request.post(upload, { data, headers: { origin } })
  const self = new URL(page.url()).origin
  expect((await post('https://malo.example', await photo('#111111'))).status()).toBe(403)
  expect((await post(self, Buffer.from('<svg/>'))).status()).toBe(422)
  expect((await post(self, await photo('#111111', 200, 100))).status()).toBe(422)
  expect((await post(self, Buffer.alloc(4 * 1024 * 1024 + 1))).status()).toBe(413)
  expect((await post(self, await photo('#111111'))).status()).toBe(409) // not an open draft
})
