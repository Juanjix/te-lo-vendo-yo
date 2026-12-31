import { expect, test, type Page } from '@playwright/test'
import { isMobile, watchConsole } from './helpers'

const ROUTE = '/'
const cinema = (page: Page) => page.locator('#inicio-secuencia')

async function scrollToRatio(page: Page, ratio: number) {
  await page.evaluate((r) => {
    const s = document.querySelector<HTMLElement>('#inicio-secuencia')!
    window.scrollTo(
      0,
      Number(s.dataset.stStart) + r * (Number(s.dataset.stEnd) - Number(s.dataset.stStart)),
    )
  }, ratio)
  await page.waitForTimeout(900)
}

async function scriptsContaining(page: Page, needle: string) {
  const urls = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((n) => n.endsWith('.js')),
  )
  let hits = 0
  for (const url of urls) if ((await (await page.request.get(url)).text()).includes(needle)) hits++
  return hits
}

const headerBg = (page: Page) =>
  page.locator('[data-site-header]').evaluate((e) => getComputedStyle(e).backgroundColor)

test.describe('Portada integrada (candidata RFC-002.3, en `/` desde RFC-003)', () => {
  test('titular, acciones comerciales y navegación funcionan sin el motor de animación', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto(ROUTE)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      '¿Lo querés vender?Te lo vendo yo.',
    )
    await expect(page.getByRole('link', { name: 'Quiero vender' }).first()).toHaveAttribute(
      'href',
      '/vender',
    )
    await expect(page.getByRole('link', { name: 'Busco comprar' })).toHaveAttribute(
      'href',
      '#comprar',
    )
    for (const name of ['Maquinaria pesada', 'Carros y camionetas'])
      await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Ver maquinaria publicada' })).toHaveAttribute(
      'href',
      '/maquinaria',
    )
    await expect(page.getByRole('link', { name: 'Ver vehículos publicados' })).toHaveAttribute(
      'href',
      '/vehiculos',
    )
    await context.close()
  })

  test('no descarga three.js en ningún momento del recorrido', async ({ page }) => {
    await page.goto(ROUTE)
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 80))
      }
    })
    await page.waitForLoadState('networkidle')
    expect(await scriptsContaining(page, 'THREE.WebGLRenderer')).toBe(0)
    expect(await page.locator('canvas[data-engine="webgl"]').count()).toBe(0)
  })

  test('escritorio: header oscuro integrado que pasa a claro en las secciones claras', async ({
    page,
  }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    await page.goto(ROUTE)
    expect(await headerBg(page)).toBe('rgb(11, 13, 16)')
    await page.locator('#comprar').scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollBy(0, 200))
    await expect.poll(() => headerBg(page)).toBe('rgb(242, 241, 238)')
    await page.evaluate(() => window.scrollTo(0, 0))
    await expect.poll(() => headerBg(page)).toBe('rgb(11, 13, 16)')
  })

  test('escritorio: recorrido más corto que avanza y retrocede sin errores', async ({
    page,
  }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    const problems = watchConsole(page)
    await page.goto(ROUTE)
    await expect(cinema(page)).toHaveAttribute('data-status', 'live', { timeout: 20_000 })
    const travel = await cinema(page).evaluate(
      (s) => Number(s.dataset.stEnd) - Number(s.dataset.stStart),
    )
    const vh = await page.evaluate(() => window.innerHeight)
    expect(travel / vh).toBeLessThan(2.4) // RFC-002.2 used 4 screens
    const canvas = cinema(page).locator('canvas')
    for (const [ratio, scene] of [
      [0.02, 'presencia'],
      [0.5, 'estructura'],
      [0.98, 'completo'],
      [0.5, 'estructura'],
      [0.02, 'presencia'],
    ] as const) {
      await scrollToRatio(page, ratio)
      await expect(cinema(page)).toHaveAttribute('data-scene', scene)
    }
    await scrollToRatio(page, 0.98)
    await expect
      .poll(async () => Number(await canvas.getAttribute('data-frame')))
      .toBeGreaterThan(44)
    await scrollToRatio(page, 0.02)
    await expect.poll(async () => Number(await canvas.getAttribute('data-frame'))).toBeLessThan(4)
    expect(problems).toEqual([])
  })

  test('390 × 844: titular y «Quiero vender» visibles sin desplazarse; catálogo a un toque', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    await page.goto(ROUTE)
    await expect(page.getByRole('heading', { level: 1 })).toBeInViewport()
    await expect(cinema(page).getByRole('link', { name: 'Quiero vender' }).first()).toBeInViewport({
      ratio: 1,
    })
    await expect(page.getByRole('link', { name: 'Busco comprar' })).toBeInViewport()
    await expect(page.getByRole('button', { name: 'Menú' })).toBeVisible()
    await page.getByRole('link', { name: 'Busco comprar' }).click()
    await expect(page).toHaveURL(/#comprar$/)
    await context.close()
  })

  test('movimiento reducido: estático, sin descargar cuadros', async ({ page }) => {
    const frames: string[] = []
    page.on('request', (r) => {
      if (/prototype-media\/(home|vehicle)\/.*frame-/.test(r.url())) frames.push(r.url())
    })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(ROUTE)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(1500)
    await expect(cinema(page)).toHaveAttribute('data-motion', 'static')
    expect(frames).toEqual([])
    for (const panel of await cinema(page).locator('.cinema-panel').all())
      await expect(panel).toBeVisible()
  })

  test('si no llega ningún cuadro, queda el póster y la página sigue funcionando', async ({
    page,
  }) => {
    await page.route(/prototype-media\/home\/(desktop|wide|mobile)\/frame-/, (r) =>
      r.abort('failed'),
    )
    await page.goto(ROUTE)
    await page.waitForTimeout(2500)
    await expect(cinema(page)).not.toHaveAttribute('data-status', 'live')
    await expect(cinema(page).locator('.cinema-poster img')).toBeVisible()
    await page.getByRole('link', { name: 'Busco comprar' }).click()
    await expect(page).toHaveURL(/#comprar$/)
  })

  test('carga interrumpida: muestra el cuadro más cercano y cuenta los fallidos', async ({
    page,
  }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    await page.route(/home\/(desktop|wide)\/frame-00(4|5|6)\d\.webp$/, (r) =>
      r.abort('internetdisconnected'),
    )
    await page.goto(ROUTE)
    await expect(cinema(page)).toHaveAttribute('data-status', 'live', { timeout: 20_000 })
    await scrollToRatio(page, 0.6)
    expect(
      Number(await cinema(page).locator('canvas').getAttribute('data-frame')),
    ).toBeGreaterThanOrEqual(0)
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              (
                window as unknown as { __tlvSequence?: { stats(): { failed: number } } }
              ).__tlvSequence?.stats().failed ?? 0,
          ),
        { timeout: 15_000 },
      )
      .toBeGreaterThan(0)
  })

  test('la camioneta gira con el scroll y se libera al salir', async ({ page }) => {
    const problems = watchConsole(page)
    await page.goto(ROUTE)
    const turntable = page.getByTestId('vehicle-turntable')
    await turntable.scrollIntoViewIfNeeded()
    await expect(turntable).toHaveAttribute('data-player', 'ready', { timeout: 10_000 })
    await expect(turntable).toHaveAttribute('data-live', 'true', { timeout: 10_000 })
    const frameA = Number(await turntable.locator('canvas').getAttribute('data-frame'))
    await page.evaluate(() => window.scrollBy(0, 400))
    await expect
      .poll(async () => Number(await turntable.locator('canvas').getAttribute('data-frame')))
      .not.toBe(frameA)
    await page.getByRole('link', { name: 'Quiero vender' }).first().click()
    await expect(page).toHaveURL(/\/vender$/)
    expect(await page.evaluate(() => document.documentElement.dataset.headerTone)).toBeUndefined()
    expect(
      await page.evaluate(() => (window as unknown as { __tlvSequence?: unknown }).__tlvSequence),
    ).toBeUndefined()
    expect(await page.locator('canvas').count()).toBe(0)
    expect(problems).toEqual([])
  })

  test('la ruta de la candidata redirige a la portada y la anterior queda como referencia', async ({
    page,
  }) => {
    await page.goto('/preview/home-final')
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator('#inicio-secuencia')).toHaveCount(1)
    const previous = await page.goto('/preview/portada-anterior')
    expect(previous?.status()).toBe(200)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  })
})
