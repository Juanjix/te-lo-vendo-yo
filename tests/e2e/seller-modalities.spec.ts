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
    await expect(
      managed.getByRole('link', { name: 'Pedir asesoría por WhatsApp' }),
    ).toHaveAttribute('href', /^https:\/\/wa\.me\/573000000000\?text=/)
    // No form that looks like it works (RFC-005.1).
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
})
