import { expect, test } from '@playwright/test'

test.describe('Vender: dos modalidades', () => {
  test('presenta la publicación guiada y el servicio completo con su acción', async ({ page }) => {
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
      '#formulario',
    )
  })

  test('la publicación guiada pide ingresar y vuelve a empezar', async ({ page }) => {
    await page.goto('/vender')
    await page.getByRole('link', { name: 'Empezar publicación guiada' }).click()
    await expect(page).toHaveURL(/\/cuenta\/ingresar\?siguiente=%2Fcuenta%2Fpublicaciones%2Fnueva$/)
    await expect(page.getByRole('heading', { name: 'Ingresá a tu cuenta' })).toBeVisible()
  })

  test('el servicio completo conserva el formulario simulado', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/vender')
    await page.getByRole('link', { name: 'Pedir asesoría' }).click()
    await expect(page).toHaveURL(/#formulario$/)
    await expect(page.getByRole('heading', { name: 'Contanos qué querés vender' })).toBeInViewport()
  })
})
