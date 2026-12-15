import { expect, test } from '@playwright/test'
import { watchConsole } from './helpers'

/** The RFC-002.1 homepage, preserved as an internal reference since RFC-003 replaced `/`. */
const PREVIOUS_HOME = '/preview/portada-anterior'

test.describe('Portada anterior (RFC-002.1, referencia interna)', () => {
  test('comunica la propuesta y ofrece los caminos de compra y venta', async ({ page }) => {
    const problems = watchConsole(page)
    await page.goto(PREVIOUS_HOME)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      '¿Lo querés vender?Te lo vendo yo.',
    )
    await expect(page.getByRole('complementary', { name: 'Aviso de prototipo' })).toBeVisible()
    const hero = page.locator('section', { has: page.getByRole('heading', { level: 1 }) })
    await expect(hero).toContainText('maquinaria pesada, carros y camionetas')
    await expect(hero.getByRole('link', { name: 'Quiero vender' })).toHaveAttribute(
      'href',
      '/vender',
    )
    await expect(hero.getByRole('link', { name: 'Busco comprar' })).toHaveAttribute(
      'href',
      '#comprar',
    )
    for (const name of [
      'Lo que vendemos',
      'Vos tenés el producto. Nosotros encontramos al comprador.',
      'Así se ve un activo publicado',
      'Cómo funciona',
      'Una ficha, todos los lugares donde están los compradores',
      'Detrás de cada venta hay una persona que responde',
    ]) {
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    }
    expect(problems).toEqual([])
  })

  test('presenta las dos categorías y lleva a una ficha de ejemplo de cada una', async ({
    page,
  }) => {
    await page.goto(PREVIOUS_HOME)
    const categories = page.locator('#comprar')
    await expect(categories.getByRole('link', { name: /Maquinaria pesada/ })).toHaveAttribute(
      'href',
      '/preview/ficha-activo',
    )
    await expect(categories.getByRole('link', { name: /Carros y camionetas/ })).toHaveAttribute(
      'href',
      '/preview/ficha-activo?tipo=vehiculo',
    )
  })

  test('ofrece las dos modalidades a los propietarios', async ({ page }) => {
    await page.goto(PREVIOUS_HOME)
    await expect(page.getByRole('link', { name: 'Conocer la publicación guiada' })).toHaveAttribute(
      'href',
      '/vender#guiada',
    )
    await expect(page.getByRole('link', { name: 'Pedir asesoría' })).toHaveAttribute(
      'href',
      '/vender#asesoria',
    )
  })

  test('marca los ejemplos y no muestra un retrato inventado', async ({ page }) => {
    await page.goto(PREVIOUS_HOME)
    await expect(
      page.getByText('Todavía no hay activos publicados.', { exact: false }),
    ).toBeVisible()
    await expect(page.locator('article').getByText('Ficha de ejemplo')).toHaveCount(2)
    await expect(
      page.getByRole('img', { name: 'Espacio reservado para el retrato del fundador' }),
    ).toBeVisible()
  })

  test('no publica condiciones comerciales ni afirmaciones sin confirmar', async ({ page }) => {
    for (const route of ['/', '/vender', '/preview/publicar']) {
      await page.goto(route)
      const text = (await page.locator('body').innerText()).toLowerCase()
      for (const forbidden of [
        '4%',
        'comisión',
        '1.000.000',
        'gratis',
        'gratuito',
        'sin costo',
        'dron',
        'gafas',
        'inteligencia artificial',
        'garantiza',
        'garantizado',
      ]) {
        expect(text, `${route}: texto prohibido «${forbidden}»`).not.toContain(forbidden)
      }
    }
  })

  test('"Busco comprar" lleva a las categorías', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(PREVIOUS_HOME)
    await page.getByRole('link', { name: 'Busco comprar' }).click()
    await expect(page).toHaveURL(/#comprar$/)
    await expect(page.getByRole('heading', { name: 'Lo que vendemos' })).toBeInViewport()
  })
})
