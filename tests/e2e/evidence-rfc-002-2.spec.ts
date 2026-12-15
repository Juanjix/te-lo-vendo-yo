import { expect, test, type Page } from '@playwright/test'

/**
 * RFC-002.2 visual evidence. Opt-in:
 *   CAPTURE_SCREENSHOTS=1 pnpm e2e --project=chromium evidence-rfc-002-2
 * Output: evidence/rfc-002.2/screenshots/<viewport>/ and evidence/rfc-002.2/video/<name>/frame-*.jpg
 */
const OUT = 'evidence/rfc-002.2/screenshots'
const VIEWPORTS: Array<[number, number, string]> = [
  [1440, 900, '1440-desktop'],
  [768, 1024, '768-tablet'],
  [390, 844, '390-mobile'],
]

async function progression(page: Page, id: string, dir: string, prefix: string) {
  const s = page.locator(`#${id}`)
  const motion = await s.getAttribute('data-motion')
  if (motion === 'pinned') {
    for (const r of [0, 0.25, 0.5, 0.75, 1]) {
      await page.evaluate(
        ([sid, ratio]) => {
          const el = document.querySelector<HTMLElement>(`#${sid}`)!
          window.scrollTo(
            0,
            Number(el.dataset.stStart) +
              (ratio as number) * (Number(el.dataset.stEnd) - Number(el.dataset.stStart)),
          )
        },
        [id, r] as const,
      )
      await page.waitForTimeout(1800)
      await page.screenshot({ path: `${dir}/${prefix}-${Math.round(r * 100)}.png` })
    }
  } else {
    const panels = await s.locator('.cinema-panel').all()
    for (const [i, panel] of panels.entries()) {
      await panel.scrollIntoViewIfNeeded()
      await page.evaluate(() => window.scrollBy(0, 140))
      await page.waitForTimeout(2200)
      await page.screenshot({ path: `${dir}/${prefix}-escena-${i + 1}.png` })
    }
  }
}

test.describe('evidencia RFC-002.2', () => {
  test.skip(!process.env.CAPTURE_SCREENSHOTS, 'opt-in with CAPTURE_SCREENSHOTS=1')
  test.setTimeout(300_000)

  for (const [width, height, label] of VIEWPORTS) {
    const dir = `${OUT}/${label}`
    test(`${label} 3D en tiempo real`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/preview/assembly-3d')
      await expect(page.locator('#ensamblaje-3d')).toHaveAttribute('data-status', 'live', {
        timeout: 30_000,
      })
      await page.screenshot({ path: `${dir}/a3d-inicio.png` })
      await progression(page, 'ensamblaje-3d', dir, 'a3d')
    })
    test(`${label} secuencia`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/preview/assembly-sequence')
      await expect(page.locator('#ensamblaje-secuencia')).toHaveAttribute('data-status', 'live', {
        timeout: 30_000,
      })
      await progression(page, 'ensamblaje-secuencia', dir, 'secuencia')
    })
    test(`${label} portada cinematográfica`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await page.goto('/preview/cinematic-home')
      await page.waitForTimeout(4000)
      await page.screenshot({ path: `${dir}/cine-hero.png` })
      const id = width >= 768 ? 'cine-3d' : 'cine-secuencia'
      await progression(page, id, dir, 'cine')
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preview/cinematic-home')
      await page.waitForTimeout(1500)
      await page.screenshot({ path: `${dir}/cine-completa-reducido.png`, fullPage: true })
    })
    test(`${label} alternativas sin movimiento y sin WebGL`, async ({ page, browser }) => {
      await page.setViewportSize({ width, height })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/preview/assembly-3d')
      await page.waitForTimeout(1500)
      await page.screenshot({ path: `${dir}/a3d-reducido.png`, fullPage: true })
      const context = await browser.newContext({ viewport: { width, height } })
      const p2 = await context.newPage()
      await p2.addInitScript(() => {
        const proto = HTMLCanvasElement.prototype as unknown as {
          getContext: (...a: unknown[]) => unknown
        }
        const original = proto.getContext
        proto.getContext = function (this: HTMLCanvasElement, type: unknown, ...rest: unknown[]) {
          if (String(type).startsWith('webgl')) return null
          return original.call(this, type, ...rest)
        }
      })
      await p2.goto('/preview/assembly-3d')
      await expect(p2.locator('#ensamblaje-3d')).toHaveAttribute('data-status', 'fallback')
      await p2.locator('#ensamblaje-3d').scrollIntoViewIfNeeded()
      await p2.waitForTimeout(800)
      await p2.screenshot({ path: `${dir}/a3d-sin-webgl.png` })
      await context.close()
    })
  }

  test('banco de estudio: máquina, despiece y experimentos de luz', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 964 })
    await page.goto('/preview/assembly-3d/estudio')
    await page.waitForFunction(
      () => (window as unknown as { __tlvStudio?: { ready: boolean } }).__tlvStudio?.ready,
    )
    for (const [t, name] of [
      [0, 'maquina-completa'],
      [2.2, 'despiece'],
      [2.8, 'look-tecnico'],
      [4.6, 'look-potencia'],
      [6, 'perfil-final'],
    ] as const) {
      const url = await page.evaluate(
        (time) =>
          (
            window as unknown as { __tlvStudio: { capture: (t: number) => string } }
          ).__tlvStudio.capture(time),
        t,
      )
      const fs = await import('node:fs')
      fs.writeFileSync(`${OUT}/estudio-${name}.png`, Buffer.from(url.split(',')[1]!, 'base64'))
    }
  })

  test('cuadros para video', async ({ browser }) => {
    for (const [name, route, id, size] of [
      ['assembly-3d-1440', '/preview/assembly-3d', 'ensamblaje-3d', { width: 1440, height: 900 }],
      [
        'secuencia-1440',
        '/preview/assembly-sequence',
        'ensamblaje-secuencia',
        { width: 1440, height: 900 },
      ],
      ['cinematic-home-1440', '/preview/cinematic-home', 'cine-3d', { width: 1440, height: 900 }],
    ] as const) {
      const context = await browser.newContext({ viewport: size })
      const page = await context.newPage()
      await page.goto(route)
      await expect(page.locator(`#${id}`)).toHaveAttribute('data-status', 'live', {
        timeout: 30_000,
      })
      const end = Number(await page.locator(`#${id}`).getAttribute('data-st-end'))
      let frame = 0
      for (let y = 0; y <= end + 400; y += 45) {
        await page.evaluate((v) => window.scrollTo(0, v), y)
        await page.waitForTimeout(90)
        await page.screenshot({
          path: `evidence/rfc-002.2/video/${name}/frame-${String(frame++).padStart(4, '0')}.jpg`,
          type: 'jpeg',
          quality: 72,
        })
      }
      await context.close()
    }
  })
})
