import { expect, test, type Page } from '@playwright/test'
import { watchConsole } from './helpers'

const next = (page: Page) => page.getByRole('button', { name: 'Continuar' })
const stepTitle = (page: Page) => page.locator('#step-title')
const alerts = (page: Page) => page.locator('[role="alert"]:not(#__next-route-announcer__)')

async function fillUntilPhotos(page: Page, kind: 'vehicle' | 'machinery') {
  await page.goto('/preview/publicar')
  await page.getByRole('button', { name: 'Empezar' }).click()
  await page.getByLabel(kind === 'vehicle' ? /Carro o camioneta/ : /Maquinaria pesada/).check()
  await next(page).click()
  if (kind === 'vehicle') {
    await page.getByLabel('Tipo de vehículo').selectOption('Camioneta')
    await page.getByLabel('Transmisión').selectOption('Manual')
    await page.getByLabel('Combustible').selectOption('Diésel')
  } else {
    await page.getByLabel('Tipo de máquina').selectOption('Retroexcavadoras')
  }
  await page.getByLabel('Marca').fill('Marca de ejemplo')
  await page.getByLabel('Modelo o referencia').fill('X-1')
  await page.getByLabel('Año').fill('2018')
  await next(page).click()
  await page.getByLabel('Bueno').check()
  await page.getByLabel(kind === 'vehicle' ? 'Kilometraje' : 'Horas de trabajo').fill('5000')
  await page.getByLabel('No conozco ningún defecto').check()
  await next(page).click()
  await page.getByLabel(/Leí las recomendaciones de seguridad/).check()
  await next(page).click()
  await expect(stepTitle(page)).toHaveText('Sacá las fotos, una por una')
}

async function takeAllRequired(page: Page) {
  const slot = page.getByTestId('photo-slot')
  for (let i = 0; i < 12; i++) {
    const progress = await page.getByTestId('photo-progress').innerText()
    const [ready, total] = progress.match(/\d+/g)!.map(Number)
    if (ready === total) return
    const pending = page
      .locator('ol button[id^="slot-"]', { hasText: /Falta · obligatoria/ })
      .first()
    await pending.click()
    await slot.getByRole('button', { name: 'Agregar foto (simulado)' }).click()
    await expect(slot).toHaveAttribute('data-status', 'accepted')
  }
}

test.describe('Smart Listing (prototipo no operativo)', () => {
  test('flujo completo de vehículo: validación, fotos, vista previa y confirmación', async ({
    page,
  }) => {
    const problems = watchConsole(page)
    const requests: string[] = []
    page.on('request', (r) => {
      if (r.method() !== 'GET') requests.push(`${r.method()} ${r.url()}`)
    })
    await page.goto('/preview/publicar')
    await page.getByRole('button', { name: 'Empezar' }).click()
    await expect(stepTitle(page)).toBeFocused()

    // Required validation on the first step
    await next(page).click()
    await expect(alerts(page)).toContainText('Elegí si vendés un vehículo o maquinaria.')

    await fillUntilPhotos(page, 'vehicle')

    // Missing required photos are reported per slot
    await next(page).click()
    await expect(alerts(page)).toContainText('Falta la foto obligatoria: Frente en diagonal.')

    await takeAllRequired(page)
    await next(page).click()

    await expect(stepTitle(page)).toHaveText('¿Cuánto pedís y dónde está?')
    await page.getByLabel(/Precio que pedís/).fill('142.000.000')
    await page.getByLabel('Departamento').selectOption('Antioquia')
    await page.getByLabel('Municipio o ciudad').fill('Rionegro')
    await next(page).click()

    await page.getByLabel('Tu nombre').fill('Persona de prueba')
    await page.getByLabel('Celular o WhatsApp').fill('300 123 4567')
    await page.getByLabel(/Acepto que TE LO VENDO YO me contacte/).check()
    await next(page).click()

    const preview = page.getByTestId('listing-preview')
    await expect(preview.getByText('Borrador: todavía no es público')).toBeVisible()
    await expect(preview.getByTestId('asset-title')).toHaveText('Camioneta Marca de ejemplo X-1')
    await expect(preview.getByTestId('asset-price')).toHaveText('$ 142.000.000 COP')
    await expect(preview.getByTestId('completion-list')).not.toContainText('Falta')

    // Edit from the preview and return
    await preview.getByRole('button', { name: 'Editar precio' }).click()
    await expect(stepTitle(page)).toHaveText('¿Cuánto pedís y dónde está?')
    await page.getByLabel(/Precio que pedís/).fill('140.000.000')
    await page.getByRole('button', { name: 'Guardar y volver a la revisión' }).click()
    await expect(preview.getByTestId('asset-price')).toHaveText('$ 140.000.000 COP')

    // Simulated server error keeps the data
    await page.getByLabel('Simular error del servidor').check()
    await page.getByRole('button', { name: 'Enviar a revisión' }).click()
    await expect(alerts(page)).toContainText('No pudimos enviar tu publicación')
    await page.getByLabel('Simular envío correcto').check()
    await page.getByRole('button', { name: 'Enviar a revisión' }).click()

    const confirmation = page.getByTestId('submission-confirmation')
    await expect(
      confirmation.getByRole('heading', { name: 'Recibimos tu publicación para revisión' }),
    ).toBeFocused()
    await expect(confirmation.getByTestId('submission-reference')).toHaveText(/^SIM-[A-Z0-9]{6}$/)
    const text = (await confirmation.innerText()).toLowerCase()
    for (const promise of ['horas', 'días', 'minutos', 'garantiz'])
      expect(text).not.toContain(promise)

    expect(requests, 'el prototipo no envía nada').toEqual([])
    expect(problems).toEqual([])
  })

  test('los pasos se adaptan a la categoría', async ({ page }) => {
    await fillUntilPhotos(page, 'machinery')
    const titles = await page.locator('ol button[id^="slot-"]').allInnerTexts()
    expect(titles.join('|')).toContain('Horómetro')
    expect(titles.join('|')).not.toContain('Tablero y kilometraje')
    await page.getByRole('button', { name: /Placa de identificación/ }).click()
    await expect(
      page.getByTestId('photo-slot').getByText('No se publica', { exact: true }),
    ).toBeVisible()
    await page.getByRole('button', { name: /Componentes hidráulicos/ }).click()
    await expect(page.getByTestId('photo-slot')).toContainText('Seguridad:')
  })

  test('estados simulados de foto: poca luz, movida, inválida, interrumpida y reintento', async ({
    page,
  }) => {
    await fillUntilPhotos(page, 'vehicle')
    const slot = page.getByTestId('photo-slot')
    const feedback = page.getByTestId('photo-feedback')
    const cases: Array<[string, string, RegExp]> = [
      ['Poca luz', 'warning-light', /Se ve oscura/],
      ['Foto movida', 'warning-blur', /Parece movida/],
      ['Archivo no válido', 'invalid', /no es una foto que podamos usar/],
      ['Carga interrumpida', 'interrupted', /Se cortó la carga/],
    ]
    for (const [label, status, message] of cases) {
      await page.getByLabel(label, { exact: true }).check()
      const action = slot.getByRole('button', {
        name: /Agregar foto|Repetir foto|Elegir otra foto|Reemplazar foto/,
      })
      await action.first().click()
      await expect(slot).toHaveAttribute('data-status', status)
      await expect(feedback).toContainText(message)
      await expect(feedback).toContainText('Resultado simulado')
    }
    await slot.getByRole('button', { name: 'Reintentar carga' }).click()
    await expect(slot).toHaveAttribute('data-status', 'accepted')
    await expect(page.getByTestId('photo-progress')).toHaveText(/^1 de 6/)
  })

  test('recupera un borrador simulado y permite volver a pasos completos', async ({ page }) => {
    await page.goto('/preview/publicar')
    await page.getByRole('button', { name: 'Simular borrador guardado' }).click()
    await expect(page.getByTestId('draft-recovered')).toBeVisible()
    await expect(stepTitle(page)).toHaveText('Sacá las fotos, una por una')
    await expect(page.getByTestId('photo-progress')).toHaveText(/^3 de 6/)
    await page.getByRole('button', { name: 'Atrás' }).click()
    await expect(stepTitle(page)).toHaveText('Antes de sacar las fotos')
    await expect(page.getByLabel(/Leí las recomendaciones de seguridad/)).toBeChecked()
  })

  test('no pide la cámara ni abre selectores de archivos', async ({ page, context }) => {
    await page.goto('/preview/publicar')
    expect(await page.locator('input[type="file"]').count()).toBe(0)
    await page.getByRole('button', { name: 'Simular borrador guardado' }).click()
    expect(await page.locator('input[type="file"], video').count()).toBe(0)
    const permissions = await page.evaluate(async () => {
      try {
        return (await navigator.permissions.query({ name: 'camera' as PermissionName })).state
      } catch {
        return 'unsupported'
      }
    })
    expect(['prompt', 'denied', 'unsupported']).toContain(permissions)
    await context.clearPermissions()
  })

  test('teclado: el foco va al título de cada paso y el resumen de errores enlaza a los campos', async ({
    page,
  }) => {
    await page.goto('/preview/publicar')
    await page.getByRole('button', { name: 'Empezar' }).focus()
    await page.keyboard.press('Enter')
    await expect(stepTitle(page)).toBeFocused()
    await page.getByLabel(/Carro o camioneta/).check()
    await next(page).focus()
    await page.keyboard.press('Enter')
    await expect(stepTitle(page)).toHaveText('Contanos qué vehículo es')
    await next(page).click()
    const summary = alerts(page)
    await expect(summary).toBeFocused()
    await summary.getByRole('link', { name: 'Escribí la marca.' }).click()
    await expect(page.getByLabel('Marca')).toBeFocused()
  })
})
