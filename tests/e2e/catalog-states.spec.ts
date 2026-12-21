import { expect, test } from '@playwright/test'
import { watchConsole } from './helpers'

/** Catalogue without listings and with a failing database (stubbed API: no Supabase needed). */
test.skip(process.env.TLV_E2E_SUPABASE === '1', 'usa el sustituto de la API')

test('sin publicaciones: estado vacío honesto en los catálogos y en la portada', async ({
  page,
}) => {
  const problems = watchConsole(page)
  await page.goto('/maquinaria')
  await expect(page.getByText('Todavía no hay maquinaria publicada')).toBeVisible()
  await expect(page.getByText('Ficha de ejemplo')).toHaveCount(0)
  await page.goto('/vehiculos')
  await expect(page.getByText('Todavía no hay vehículos publicados')).toBeVisible()
  await page.goto('/')
  await expect(page.getByText('Todavía no hay activos publicados')).toBeVisible()
  expect(problems).toEqual([])
})

test('si la base falla: se avisa y se puede reintentar sin perder la búsqueda', async ({
  page,
}) => {
  await page.goto('/maquinaria?q=falla')
  await expect(page.locator('main').getByRole('alert')).toContainText(
    'No pudimos cargar el catálogo',
  )
  await expect(page.getByRole('link', { name: 'Intentar de nuevo' })).toHaveAttribute(
    'href',
    '/maquinaria?q=falla',
  )
})

test('sin indexación aprobada: noindex y mapa del sitio vacío', async ({ request }) => {
  expect((await request.get('/maquinaria')).headers()['x-robots-tag']).toContain('noindex')
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('<url>')
})
