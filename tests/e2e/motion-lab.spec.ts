import { expect, test, type Page } from '@playwright/test'
import { isMobile, watchConsole } from './helpers'

const section = (page: Page) => page.locator('#ensamblaje')

async function scrollToProgress(page: Page, ratio: number) {
  await page.evaluate((r) => {
    const s = document.querySelector<HTMLElement>('#ensamblaje')!
    const start = Number(s.dataset.stStart)
    const end = Number(s.dataset.stEnd)
    window.scrollTo(0, start + r * (end - start))
  }, ratio)
  await page.waitForTimeout(900)
}

test.describe('Motion Lab: el ensamblaje', () => {
  test('escritorio: escena fijada, avanza y retrocede con el scroll', async ({
    page,
  }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    const problems = watchConsole(page)
    await page.goto('/preview/motion-lab')
    await expect(section(page)).toHaveAttribute('data-motion', 'pinned')
    await expect(section(page)).toHaveAttribute('data-st-end', /\d+/)
    expect(await page.locator('.pin-spacer').count()).toBe(1)

    for (const [ratio, scene] of [
      [0.02, 'comienzo'],
      [0.45, 'potencia'],
      [0.7, 'resultado'],
      [0.99, 'oportunidad'],
      [0.45, 'potencia'],
      [0.02, 'comienzo'],
    ] as const) {
      await scrollToProgress(page, ratio)
      await expect(section(page)).toHaveAttribute('data-scene', scene)
    }
    // At the start the machine is exploded; at the end it is assembled.
    await scrollToProgress(page, 0)
    expect(await page.locator('#ensamblaje [data-part="cab"]').getAttribute('transform')).toMatch(
      /translate/,
    )
    await scrollToProgress(page, 1)
    expect(await page.locator('#ensamblaje [data-part="cab"]').getAttribute('transform')).toBeNull()
    expect(problems).toEqual([])
  })

  test('móvil: sin fijar, la máquina avanza con cada texto', async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), 'solo móvil')
    await page.goto('/preview/motion-lab')
    await expect(section(page)).toHaveAttribute('data-motion', 'stepped')
    expect(await page.locator('.pin-spacer').count()).toBe(0)
    await page.locator('.assembly-panel[data-scene="resultado"]').scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollBy(0, 150))
    await expect(section(page)).toHaveAttribute('data-scene', 'resultado')
  })

  test('movimiento reducido: versión estática completa y cuadros fijos', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/preview/motion-lab')
    await expect(section(page)).toHaveAttribute('data-motion', 'static')
    expect(await page.locator('.pin-spacer').count()).toBe(0)
    for (const panel of await page.locator('.assembly-panel').all())
      await expect(panel).toBeVisible()
    await expect(page.getByTestId('storyboard-frames').locator('li')).toHaveCount(5)
    expect(await page.locator('#ensamblaje [data-part="cab"]').getAttribute('transform')).toBeNull()
  })

  test('las acciones se pueden usar sin terminar la animación', async ({ page }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    await page.goto('/preview/motion-lab')
    await expect(page.getByRole('link', { name: 'Saltar la animación' })).toHaveAttribute(
      'href',
      '#despues',
    )
    await expect(page.getByRole('navigation', { name: 'Principal', exact: true })).toBeVisible()
    const cta = section(page).getByRole('link', { name: 'Quiero vender' })
    await cta.focus()
    await expect(cta).toBeFocused()
    const opacity = await cta.evaluate(
      (el) => getComputedStyle(el.closest('.assembly-panel')!).opacity,
    )
    expect(Number(opacity)).toBe(1)
  })

  test('al navegar y volver no quedan escenas fijadas duplicadas', async ({ page }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    await page.goto('/preview/motion-lab')
    await expect(section(page)).toHaveAttribute('data-motion', 'pinned')
    await page
      .getByRole('navigation', { name: 'Principal', exact: true })
      .getByRole('link', { name: 'Vender' })
      .click()
    await expect(page).toHaveURL(/\/vender$/)
    expect(await page.locator('.pin-spacer').count()).toBe(0)
    await page.goBack()
    await expect(section(page)).toHaveAttribute('data-motion', 'pinned')
    expect(await page.locator('.pin-spacer').count()).toBe(1)
  })

  test('el experimento con Lenis funciona sin errores ni violaciones de CSP', async ({
    page,
  }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    const problems = watchConsole(page)
    await page.goto('/preview/motion-lab?suavizado=lenis')
    await expect(page.locator('html.lenis')).toHaveCount(1)
    await page.mouse.move(700, 450)
    await page.mouse.wheel(0, 1200)
    await page.waitForTimeout(800)
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(200)
    expect(problems).toEqual([])
  })

  test('no está enlazado desde el sitio público', async ({ page }) => {
    for (const route of ['/', '/vender']) {
      await page.goto(route)
      expect(await page.locator('a[href*="motion-lab"]').count()).toBe(0)
    }
  })
})
