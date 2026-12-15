import { expect, test, type Page } from '@playwright/test'
import { scrollThrough } from './helpers'

/** RFC-002.3 visual package. Opt-in: CAPTURE_SCREENSHOTS=1 pnpm e2e --project=chromium evidence-rfc-002-3 */
const OUT = 'evidence/rfc-002.3/screenshots'
const ROUTE = '/'

async function states(page: Page, dir: string) {
  const s = page.locator('#inicio-secuencia')
  await expect(s).toHaveAttribute('data-status', 'live', { timeout: 30_000 })
  if ((await s.getAttribute('data-motion')) === 'pinned') {
    for (const r of [0, 0.25, 0.5, 0.75, 1]) {
      await page.evaluate((ratio) => {
        const el = document.querySelector<HTMLElement>('#inicio-secuencia')!
        window.scrollTo(
          0,
          Number(el.dataset.stStart) +
            ratio * (Number(el.dataset.stEnd) - Number(el.dataset.stStart)),
        )
      }, r)
      await page.waitForTimeout(1600)
      await page.screenshot({ path: `${dir}/estado-${Math.round(r * 100)}.png` })
    }
  } else {
    for (const [i, panel] of (await s.locator('.cinema-panel').all()).entries()) {
      await panel.scrollIntoViewIfNeeded()
      await page.evaluate(() => window.scrollBy(0, 140))
      await page.waitForTimeout(1800)
      await page.screenshot({ path: `${dir}/escena-${i + 1}.png` })
    }
  }
}

test.describe('evidencia RFC-002.3', () => {
  test.skip(!process.env.CAPTURE_SCREENSHOTS, 'opt-in with CAPTURE_SCREENSHOTS=1')
  test.setTimeout(300_000)

  for (const [w, h, label] of [
    [1440, 900, '1440-desktop'],
    [768, 1024, '768-tablet'],
    [390, 844, '390-mobile'],
  ] as const) {
    test(`${label}`, async ({ page }) => {
      const dir = `${OUT}/${label}`
      await page.setViewportSize({ width: w, height: h })
      for (const [route, name] of [
        ['/preview/portada-anterior', 'hero-rfc-002-1'],
        ['/preview/cinematic-home', 'hero-rfc-002-2'],
        [ROUTE, 'hero-rfc-002-3'],
      ] as const) {
        await page.goto(route)
        await page.waitForTimeout(3500)
        await page.screenshot({ path: `${dir}/${name}.png` })
      }
      await page.goto(ROUTE)
      await states(page, dir)
      const turntable = page.getByTestId('vehicle-turntable')
      await turntable.scrollIntoViewIfNeeded()
      await expect(turntable).toHaveAttribute('data-live', 'true', { timeout: 15_000 })
      await page.locator('#comprar').scrollIntoViewIfNeeded()
      await page.waitForTimeout(800)
      await page.screenshot({ path: `${dir}/vehiculos-y-maquinaria-a.png` })
      await page.evaluate(() => window.scrollBy(0, 420))
      await page.waitForTimeout(800)
      await page.screenshot({ path: `${dir}/vehiculos-y-maquinaria-b.png` })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto(ROUTE)
      await scrollThrough(page)
      await page.waitForTimeout(800)
      await page.screenshot({ path: `${dir}/pagina-completa-reducido.png`, fullPage: true })
    })
  }

  test('cuadros para video (escritorio y móvil)', async ({ browser }) => {
    for (const [name, size] of [
      ['home-final-1440', { width: 1440, height: 900 }],
      ['home-final-390', { width: 390, height: 844 }],
    ] as const) {
      const context = await browser.newContext({ viewport: size })
      const page = await context.newPage()
      await page.goto(ROUTE)
      await expect(page.locator('#inicio-secuencia')).toHaveAttribute('data-status', 'live', {
        timeout: 30_000,
      })
      const total = await page.evaluate(() => document.body.scrollHeight - innerHeight)
      let frame = 0
      for (let y = 0; y <= total; y += size.width > 800 ? 50 : 40) {
        await page.evaluate((v) => window.scrollTo(0, v), y)
        await page.waitForTimeout(size.width > 800 ? 80 : 120)
        await page.screenshot({
          path: `evidence/rfc-002.3/video/${name}/frame-${String(frame++).padStart(4, '0')}.jpg`,
          type: 'jpeg',
          quality: 70,
        })
      }
      await context.close()
    }
  })
})
