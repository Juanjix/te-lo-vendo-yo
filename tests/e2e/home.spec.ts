import { expect, test } from '@playwright/test'
import { watchConsole } from './helpers'

test.describe('Prototipo 1 · portada', () => {
  test('comunica la propuesta y ofrece los dos caminos', async ({ page }) => {
    const problems = watchConsole(page)
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Necesita quien la venda/)
    await expect(
      page.getByText('No somos un sitio de clasificados.', { exact: false }),
    ).toBeVisible()
    await expect(page.getByRole('complementary', { name: 'Aviso de prototipo' })).toBeVisible()

    const hero = page.locator('section', { has: page.getByRole('heading', { level: 1 }) })
    await expect(hero.getByRole('link', { name: 'Quiero vender' })).toHaveAttribute(
      'href',
      '/vender',
    )
    await expect(hero.getByRole('link', { name: 'Quiero comprar' })).toHaveAttribute(
      'href',
      '#activos',
    )

    for (const name of [
      'Activos de alto valor',
      'Seis etapas',
      'Fichas completas',
      'donde están los compradores',
      'Una persona que se involucra',
    ]) {
      await expect(page.getByRole('heading', { name: new RegExp(name) })).toBeVisible()
    }
    expect(problems).toEqual([])
  })

  test('muestra un estado vacío honesto y marca el ejemplo como ejemplo', async ({ page }) => {
    await page.goto('/')
    await expect(
      page.getByRole('heading', { name: 'Todavía no hay activos publicados' }),
    ).toBeVisible()
    await expect(
      page.locator('#activos article').getByText('Ejemplo · no es inventario real'),
    ).toBeVisible()
  })

  test('no publica condiciones comerciales ni afirmaciones sin confirmar', async ({ page }) => {
    await page.goto('/')
    const text = (await page.locator('body').innerText()).toLowerCase()
    for (const forbidden of [
      '4%',
      'comisión',
      '1.000.000',
      'dron',
      'gafas',
      'inteligencia artificial',
      'garantiza',
    ]) {
      expect(text, `texto prohibido: ${forbidden}`).not.toContain(forbidden)
    }
  })

  test('"Quiero comprar" lleva a la sección de activos', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Quiero comprar' }).click()
    await expect(page).toHaveURL(/#activos$/)
    await expect(page.locator('#activos')).toBeInViewport()
  })
})
