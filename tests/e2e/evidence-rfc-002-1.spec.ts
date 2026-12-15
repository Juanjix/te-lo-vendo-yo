import { expect, test, type Page } from '@playwright/test'
import { scrollThrough } from './helpers'

/**
 * RFC-002.1 visual evidence: Smart Listing steps and Motion Lab states.
 * Opt-in: CAPTURE_SCREENSHOTS=1 pnpm e2e --project=chromium evidence-rfc-002-1
 */
const OUT = 'evidence/rfc-002.1/after'
const VIEWPORTS: Array<[number, number, string]> = [
  [390, 844, '390-mobile'],
  [768, 1024, '768-tablet'],
  [1440, 900, '1440-desktop'],
]

async function shot(page: Page, label: string, name: string) {
  await page.waitForTimeout(450)
  await page.screenshot({ path: `${OUT}/${label}/${name}.png`, fullPage: true })
  await page.screenshot({ path: `${OUT}/${label}/${name}-viewport.png` })
}

const next = (page: Page) => page.getByRole('button', { name: 'Continuar' })

async function walkSmartListing(page: Page, label: string, capture = true) {
  const s = (name: string) => (capture ? shot(page, label, name) : page.waitForTimeout(600))
  await page.goto('/preview/publicar')
  await s('sl-0-inicio')
  await page.getByRole('button', { name: 'Empezar' }).click()
  await next(page).click()
  await s('sl-1-tipo-error')
  await page.getByLabel(/Maquinaria pesada/).check()
  await s('sl-1-tipo')
  await next(page).click()
  await next(page).click()
  await s('sl-2-datos-errores')
  await page.getByLabel('Tipo de máquina').selectOption('Retroexcavadoras')
  await page.getByLabel('Marca').fill('Marca de ejemplo')
  await page.getByLabel('Modelo o referencia').fill('RX-4')
  await page.getByLabel('Año').fill('2017')
  await s('sl-2-datos')
  await next(page).click()
  await page.getByLabel('Bueno').check()
  await page.getByLabel('Horas de trabajo').fill('7.200')
  await page.getByLabel('Tengo algunos registros').check()
  await page.getByLabel('Defectos que conocés').fill('Fuga leve en un cilindro del brazo trasero.')
  await s('sl-3-estado')
  await next(page).click()
  await s('sl-4-preparacion')
  await page.getByLabel(/Leí las recomendaciones de seguridad/).check()
  await next(page).click()
  await s('sl-5-fotos-inicio')
  const slot = page.getByTestId('photo-slot')
  const outcomes: Array<[string, string]> = [
    ['Poca luz', 'sl-5-fotos-poca-luz'],
    ['Foto movida', 'sl-5-fotos-movida'],
    ['Archivo no válido', 'sl-5-fotos-invalida'],
    ['Carga interrumpida', 'sl-5-fotos-interrumpida'],
  ]
  for (const [option, name] of outcomes) {
    await page.getByLabel(option, { exact: true }).check()
    await slot
      .getByRole('button', { name: /Agregar foto|Repetir foto|Elegir otra foto/ })
      .first()
      .click()
    await page.waitForTimeout(900)
    await s(name)
  }
  await slot.getByRole('button', { name: 'Reintentar carga' }).click()
  await page.getByLabel('Foto correcta', { exact: true }).check()
  await next(page).click()
  await s('sl-5-fotos-faltan-obligatorias')
  for (let i = 0; i < 10; i++) {
    const pending = page
      .locator('ol button[id^="slot-"]', { hasText: /obligatoria/ })
      .filter({ hasNotText: '✓' })
    if ((await pending.count()) === 0) break
    await pending.first().click()
    await slot.getByRole('button', { name: /Agregar foto|Elegir otra foto/ }).click()
    await expect(slot).toHaveAttribute('data-status', 'accepted')
  }
  await s('sl-5-fotos-completas')
  await next(page).click()
  await page.getByLabel(/Precio que pedís/).fill('265.000.000')
  await page.getByLabel('Departamento').selectOption('Antioquia')
  await page.getByLabel('Municipio o ciudad').fill('Rionegro')
  await s('sl-6-precio')
  await next(page).click()
  await page.getByLabel('Tu nombre').fill('Persona de prueba')
  await page.getByLabel('Celular o WhatsApp').fill('300 123 4567')
  await page.getByLabel(/Acepto que TE LO VENDO YO me contacte/).check()
  await s('sl-7-contacto')
  await next(page).click()
  await s('sl-8-vista-previa')
  await page.getByLabel('Simular error del servidor').check()
  await page.getByRole('button', { name: 'Enviar a revisión' }).click()
  await s('sl-8-error-envio')
  await page.getByLabel('Simular envío correcto').check()
  await page.getByRole('button', { name: 'Enviar a revisión' }).click()
  await s('sl-9-confirmacion')
}

test.describe('evidencia RFC-002.1', () => {
  test.skip(!process.env.CAPTURE_SCREENSHOTS, 'opt-in with CAPTURE_SCREENSHOTS=1')
  test.setTimeout(240_000)

  for (const [width, height, label] of VIEWPORTS) {
    test(`${label} Smart Listing`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await walkSmartListing(page, label)
    })

    test(`${label} Motion Lab`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/preview/motion-lab')
      const section = page.locator('#ensamblaje')
      const motion = await section.getAttribute('data-motion')
      if (motion === 'pinned') {
        for (const ratio of [0, 0.25, 0.5, 0.75, 1]) {
          await page.evaluate((r) => {
            const s = document.querySelector<HTMLElement>('#ensamblaje')!
            window.scrollTo(
              0,
              Number(s.dataset.stStart) + r * (Number(s.dataset.stEnd) - Number(s.dataset.stStart)),
            )
          }, ratio)
          await page.waitForTimeout(1200)
          await page.screenshot({ path: `${OUT}/${label}/motion-${Math.round(ratio * 100)}.png` })
        }
      } else {
        const panels = await page.locator('.assembly-panel').all()
        for (const [i, panel] of panels.entries()) {
          await panel.scrollIntoViewIfNeeded()
          await page.evaluate(() => window.scrollBy(0, 160))
          await page.waitForTimeout(1200)
          await page.screenshot({ path: `${OUT}/${label}/motion-escena-${i + 1}.png` })
        }
      }
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preview/motion-lab')
      await scrollThrough(page)
      await page.screenshot({ path: `${OUT}/${label}/motion-reducido.png`, fullPage: true })
    })
  }

  // Playwright's own video needs an ffmpeg build that cannot be downloaded here, so frames are
  // captured as JPEG and encoded afterwards with the system ffmpeg (scripts/encode-walkthroughs.sh).
  test('video: recorrido de Smart Listing y Motion Lab (cuadros)', async ({ browser }) => {
    for (const [name, size] of [
      ['smart-listing-390', { width: 390, height: 844 }],
      ['motion-lab-1440', { width: 1440, height: 900 }],
    ] as const) {
      const context = await browser.newContext({ viewport: size })
      const page = await context.newPage()
      let frame = 0
      const grab = () =>
        page.screenshot({
          path: `${OUT}/video/${name}/frame-${String(frame++).padStart(4, '0')}.jpg`,
          type: 'jpeg',
          quality: 70,
        })
      if (name.startsWith('smart')) {
        let recording = true
        const loop = (async () => {
          while (recording) {
            await grab().catch(() => undefined)
            await new Promise((r) => setTimeout(r, 200))
          }
        })()
        await walkSmartListing(page, '', false)
        await page.waitForTimeout(1000)
        recording = false
        await loop
      } else {
        await page.goto('/preview/motion-lab')
        await grab()
        const end = Number(await page.locator('#ensamblaje').getAttribute('data-st-end'))
        for (let y = 0; y <= end + 200; y += 30) {
          await page.evaluate((v) => window.scrollTo(0, v), y)
          await page.waitForTimeout(60)
          await grab()
        }
      }
      await context.close()
    }
  })
})
