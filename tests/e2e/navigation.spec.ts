import { expect, test } from '@playwright/test'
import { isMobile } from './helpers'

test.describe('Navegación pública', () => {
  test('escritorio: menú principal visible y funcional', async ({ page }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Principal', exact: true })
    await expect(nav).toBeVisible()
    await nav.getByRole('link', { name: 'Vender' }).click()
    await expect(page).toHaveURL(/\/vender$/)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Menú' })).toBeHidden()
  })

  test('móvil: el menú se abre, se cierra con Escape y devuelve el foco', async ({
    page,
  }, testInfo) => {
    test.skip(!isMobile(testInfo), 'solo móvil')
    await page.goto('/')
    await expect(page.getByRole('navigation', { name: 'Principal', exact: true })).toBeHidden()
    const toggle = page.getByRole('button', { name: 'Menú' })
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const mobileNav = page.getByRole('navigation', { name: 'Principal (móvil)' })
    await expect(mobileNav).toBeVisible()
    await expect(mobileNav.getByRole('link')).toHaveCount(5)
    await page.keyboard.press('Escape')
    await expect(mobileNav).toBeHidden()
    await expect(toggle).toBeFocused()
  })

  test('móvil: elegir un enlace navega y cierra el menú', async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), 'solo móvil')
    await page.goto('/')
    await page.getByRole('button', { name: 'Menú' }).click()
    await page
      .getByRole('navigation', { name: 'Principal (móvil)' })
      .getByRole('link', { name: 'Vender', exact: true })
      .click()
    await expect(page).toHaveURL(/\/vender$/)
    await expect(page.getByRole('navigation', { name: 'Principal (móvil)' })).toBeHidden()
  })

  test('las rutas internas responden y /admin no expone nada', async ({ request }) => {
    for (const path of [
      '/',
      '/vender',
      '/preview/ficha-activo',
      '/preview/publicar',
      '/preview/motion-lab',
      '/preview/assembly-3d',
      '/preview/assembly-sequence',
      '/preview/cinematic-home',
      '/preview/home-final',
      '/design-lab',
      '/privacidad',
    ]) {
      expect((await request.get(path)).status(), path).toBe(200)
    }
    expect((await request.get('/admin')).status()).toBe(404)
    const notFound = await request.get('/no-existe')
    expect(notFound.status()).toBe(404)
    expect(await notFound.text()).toContain('No encontramos esta página')
  })
})
