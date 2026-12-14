import { test } from '@playwright/test'
import { scrollThrough } from './helpers'

/**
 * Visual evidence for design review. Opt-in: CAPTURE_SCREENSHOTS=1 pnpm e2e --project=chromium screenshots
 * Output: evidence/rfc-002.1/after/<viewport>/<route>.png (full page, lazy images loaded).
 */
const ROUTES: Array<[string, string]> = [
  ['/', 'home'],
  ['/vender', 'vender'],
  ['/preview/ficha-activo', 'ficha-maquinaria'],
  ['/preview/ficha-activo?tipo=vehiculo', 'ficha-vehiculo'],
  ['/preview/publicar', 'publicar-inicio'],
  ['/design-lab', 'design-lab'],
]
const VIEWPORTS: Array<[number, number, string]> = [
  [390, 844, '390-mobile'],
  [768, 1024, '768-tablet'],
  [1440, 900, '1440-desktop'],
]

test.describe('capturas de pantalla', () => {
  test.skip(!process.env.CAPTURE_SCREENSHOTS, 'opt-in with CAPTURE_SCREENSHOTS=1')
  for (const [width, height, label] of VIEWPORTS) {
    for (const [route, name] of ROUTES) {
      test(`${label} ${name}`, async ({ page }) => {
        await page.setViewportSize({ width, height })
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await page.goto(route)
        await scrollThrough(page)
        await page.waitForLoadState('networkidle')
        await page.screenshot({
          path: `evidence/rfc-002.1/after/${label}/${name}.png`,
          fullPage: true,
        })
        await page.screenshot({
          path: `evidence/rfc-002.1/after/${label}/${name}-viewport.png`,
        })
      })
    }
  }
  test('390-mobile estados del formulario y menú', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/vender')
    await page.locator('#formulario').scrollIntoViewIfNeeded()
    await page.getByRole('button', { name: 'Quiero que vendan mi activo' }).click()
    await page.screenshot({ path: 'evidence/rfc-002.1/after/390-mobile/vender-errores.png' })
    await page.goto('/')
    await page.getByRole('button', { name: 'Menú' }).click()
    await page.screenshot({ path: 'evidence/rfc-002.1/after/390-mobile/menu-abierto.png' })
  })
})
