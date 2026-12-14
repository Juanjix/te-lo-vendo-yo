import { expect, test } from '@playwright/test'

test.describe('Prototipo 3 · vender', () => {
  test('explica el servicio y se identifica como no operativo', async ({ page }) => {
    await page.goto('/vender')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      /Nosotros nos encargamos de venderlo/,
    )
    await expect(page.getByRole('heading', { name: 'El proceso comercial' })).toBeVisible()
    await expect(page.getByText('no guarda ni envía ningún dato y no abre WhatsApp')).toBeVisible()
  })

  test('envío vacío: resumen de errores con foco y enlaces a cada campo', async ({ page }) => {
    await page.goto('/vender')
    await page.getByRole('button', { name: 'Quiero que vendan mi activo' }).click()
    const summary = page.getByRole('alert').filter({ hasText: 'Revisá' })
    await expect(summary).toBeFocused()
    // asset type, brand/model, location, name, phone, consent
    await expect(summary.getByRole('link')).toHaveCount(6)
    await summary.getByRole('link', { name: /tu nombre/i }).click()
    await expect(page.locator('#vender-name')).toBeFocused()
    await expect(page.locator('#vender-name')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.locator('#vender-name')).toHaveAttribute(
      'aria-describedby',
      'vender-name-error',
    )
  })

  test('el tipo de activo adapta las preguntas', async ({ page }) => {
    await page.goto('/vender')
    await expect(page.getByLabel('Marca y modelo')).toHaveCount(0)
    await page.getByLabel(/Maquinaria pesada/).check()
    await expect(page.getByLabel(/Horas de trabajo/)).toBeVisible()
    await page.getByLabel(/Carro o camioneta/).check()
    await expect(page.getByLabel(/Kilometraje/)).toBeVisible()
    await expect(page.getByLabel(/Tipo de vehículo/).locator('option')).toHaveText([
      'Elegí una opción',
      'Carro',
      'Camioneta',
    ])
  })

  async function fillValid(page: import('@playwright/test').Page) {
    await page.getByLabel(/Maquinaria pesada/).check()
    await page.getByLabel(/Tipo de máquina/).selectOption('Retroexcavadoras')
    await page.getByLabel(/Marca y modelo/).fill('Marca X 416')
    await page.getByLabel(/¿Dónde está\?/).fill('Medellín, Antioquia')
    await page.getByLabel(/Tu nombre/).fill('Persona de prueba')
    await page.getByLabel(/Celular/).fill('300 123 4567')
    await page.getByLabel(/Autorizo el tratamiento/).check()
  }

  test('valida teléfono con la regla portada de V5', async ({ page }) => {
    await page.goto('/vender')
    await fillValid(page)
    await page.getByLabel(/Celular/).fill('12345')
    await page.getByRole('button', { name: 'Quiero que vendan mi activo' }).click()
    await expect(page.locator('#vender-phone-error')).toContainText('celular colombiano')
  })

  test('éxito simulado: sin red, sin WhatsApp, sin datos persistidos', async ({ page }) => {
    const requests: string[] = []
    await page.goto('/vender')
    await fillValid(page)
    page.on('request', (request) => requests.push(`${request.method()} ${request.url()}`))
    await page.getByRole('button', { name: 'Quiero que vendan mi activo' }).click()
    await expect(page.getByTestId('seller-success')).toBeVisible()
    await expect(page.getByTestId('seller-success')).toBeFocused()
    await expect(page.getByRole('button', { name: 'Continuar por WhatsApp' })).toBeDisabled()
    // Only same-origin GETs may happen (static assets, link prefetches). No POST, nothing external.
    expect(requests.filter((r) => !r.startsWith('GET http://localhost'))).toEqual([])
    expect(requests.some((r) => /wa\.me|whatsapp/i.test(r))).toBe(false)
    const stored = await page.evaluate(() => [
      localStorage.length,
      sessionStorage.length,
      document.cookie,
    ])
    expect(stored).toEqual([0, 0, ''])
  })

  test('error simulado: alerta visible y los datos se conservan', async ({ page }) => {
    await page.goto('/vender')
    await fillValid(page)
    await page.getByLabel('Simular error del servidor').check()
    await page.getByRole('button', { name: 'Quiero que vendan mi activo' }).click()
    await expect(page.getByTestId('seller-error')).toBeVisible()
    await expect(page.getByTestId('seller-error')).toBeFocused()
    await expect(page.getByLabel(/Tu nombre/)).toHaveValue('Persona de prueba')
  })
})
