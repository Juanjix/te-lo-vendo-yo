import { expect, test } from '@playwright/test'

test.describe('Vender: dos modalidades', () => {
  test('cada modalidad ofrece solo una acción que funciona', async ({ page }) => {
    await page.goto('/vender')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vender nunca fue tan simple.')
    const guided = page.getByTestId('modality-guiada')
    const managed = page.getByTestId('modality-asesoria')
    await expect(guided.getByRole('heading', { name: 'Lo preparás vos, con ayuda' })).toBeVisible()
    await expect(managed.getByRole('heading', { name: 'Lo hacemos por vos' })).toBeVisible()
    await expect(guided.getByRole('link', { name: 'Empezar publicación guiada' })).toHaveAttribute(
      'href',
      '/cuenta/publicaciones/nueva',
    )
    await expect(managed.getByRole('link', { name: 'Pedir asesoría' })).toHaveAttribute(
      'href',
      '/vender/asesoria',
    )
    // The form lives in its own page and stores the request (RFC-006).
    await expect(page.locator('main form')).toHaveCount(0)
  })

  test('la portada y Vender llevan al flujo real', async ({ page }) => {
    await page.goto('/')
    await expect(
      page.locator('main').getByRole('link', { name: 'Empezar publicación guiada' }),
    ).toHaveAttribute('href', '/cuenta/publicaciones/nueva')
    await page.goto('/vender')
    await page.getByRole('link', { name: 'Empezar publicación guiada' }).click()
    await expect(page).toHaveURL(/\/cuenta\/ingresar\?siguiente=%2Fcuenta%2Fpublicaciones%2Fnueva$/)
    await expect(page.getByRole('heading', { name: 'Ingresá a tu cuenta' })).toBeVisible()
    await expect(
      page
        .locator('main')
        .getByRole('link', { name: /cuenta/i })
        .first(),
    ).toBeVisible()
  })

  test('el pedido de asesoría marca lo que falta y no dice que llegó si no se guardó', async ({
    page,
  }) => {
    // Written for the suite without a database (the save must fail). With the real stack the
    // request is stored, which owner-acquisition.spec.ts covers.
    test.skip(process.env.TLV_E2E_SUPABASE === '1', 'escrita para el modo sin base de datos')
    await page.goto('/vender/asesoria')
    await page.getByRole('button', { name: 'Pedir que me llamen' }).click()
    await expect(page.getByRole('alert').first()).toContainText('Revisá los datos marcados')
    await expect(page.getByLabel(/Qué querés vender/)).toBeFocused()
    await page.getByLabel(/Qué querés vender/).selectOption('vehicle')
    await page.getByLabel(/Contanos qué es/).fill('Camioneta de prueba, modelo 2018')
    await page.getByLabel(/Tu nombre/).fill('Persona de Prueba')
    await page.getByLabel(/Celular/).fill('300 000 0000')
    await page.getByLabel(/Autorizo/).check()
    await page.getByRole('button', { name: 'Pedir que me llamen' }).click()
    // This suite has no database: the page must say so and keep what was typed.
    await expect(page.getByRole('alert').first()).toContainText('probá de nuevo')
    await expect(page.getByLabel(/Tu nombre/)).toHaveValue('Persona de Prueba')
    await expect(page.getByTestId('request-received')).toHaveCount(0)
  })
})
