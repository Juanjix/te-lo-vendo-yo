import { expect, test, type Page } from '@playwright/test'
import { isMobile, watchConsole } from './helpers'

const stage = (page: Page, id = 'ensamblaje-3d') => page.locator(`#${id}`)

async function scrollTo(page: Page, id: string, ratio: number) {
  await page.evaluate(
    ([sid, r]) => {
      const s = document.querySelector<HTMLElement>(`#${sid}`)!
      const start = Number(s.dataset.stStart)
      const end = Number(s.dataset.stEnd)
      window.scrollTo(0, start + (r as number) * (end - start))
    },
    [id, ratio] as const,
  )
  await page.waitForTimeout(900)
}

/** Collects the source of every script the page loaded (to prove where three.js is or is not). */
async function scriptsContaining(page: Page, needle: string): Promise<number> {
  const urls = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((e) => e.name)
      .filter((n) => n.endsWith('.js')),
  )
  let hits = 0
  for (const url of urls) {
    const body = await (await page.request.get(url)).text()
    if (body.includes(needle)) hits++
  }
  return hits
}

const THREE_SIGNATURE = 'THREE.WebGLRenderer'

test.describe('RFC-002.2 · ensamblaje 3D en tiempo real', () => {
  test('escritorio: carga diferida, escena fijada, avanza y retrocede sin errores', async ({
    page,
  }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    const problems = watchConsole(page)
    await page.goto('/preview/assembly-3d')
    await expect(stage(page)).toHaveAttribute('data-motion', 'pinned')
    await expect(stage(page)).toHaveAttribute('data-status', 'live', { timeout: 20_000 })
    // Held by CSS sticky (no JavaScript pin, no pin-spacer, no layout shift).
    expect(await page.locator('.pin-spacer').count()).toBe(0)
    expect(
      await stage(page)
        .locator('.cinema-pin')
        .evaluate((e) => getComputedStyle(e).position),
    ).toBe('sticky')
    for (const [ratio, scene] of [
      [0.02, 'presencia'],
      [0.3, 'deconstruccion'],
      [0.48, 'estructura'],
      [0.7, 'potencia'],
      [0.98, 'completo'],
      [0.48, 'estructura'],
      [0.02, 'presencia'],
    ] as const) {
      await scrollTo(page, 'ensamblaje-3d', ratio)
      await expect(stage(page)).toHaveAttribute('data-scene', scene)
    }
    expect(problems).toEqual([])
  })

  test('three.js se descarga solo al activarse la escena', async ({ page }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/preview/assembly-3d')
    await expect(stage(page)).toHaveAttribute('data-motion', 'static')
    await page.waitForTimeout(800)
    expect(await scriptsContaining(page, THREE_SIGNATURE)).toBe(0)
    await expect(stage(page)).toHaveAttribute('data-status', 'poster')
  })

  test('las rutas operativas no cargan three.js ni el ensamblaje', async ({ page }) => {
    for (const route of ['/', '/vender', '/preview/ficha-activo', '/preview/publicar']) {
      await page.goto(route)
      await page.waitForLoadState('networkidle')
      expect(await scriptsContaining(page, THREE_SIGNATURE), route).toBe(0)
    }
  })

  test('sin WebGL queda la imagen fija en la misma caja y un aviso', async ({ page }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    await page.addInitScript(() => {
      const proto = HTMLCanvasElement.prototype as unknown as {
        getContext: (...a: unknown[]) => unknown
      }
      const original = proto.getContext
      proto.getContext = function (this: HTMLCanvasElement, type: unknown, ...rest: unknown[]) {
        if (String(type).startsWith('webgl')) return null
        return original.call(this, type, ...rest)
      }
    })
    await page.goto('/preview/assembly-3d')
    await expect(stage(page)).toHaveAttribute('data-status', 'fallback')
    const poster = stage(page).locator('.cinema-poster img')
    await expect(poster).toBeVisible()
    const box = await stage(page).locator('.cinema-stage').boundingBox()
    const img = await poster.boundingBox()
    expect(Math.round(img!.width)).toBe(Math.round(box!.width))
    await expect(stage(page).getByText('Vista estática')).toBeVisible()
  })

  test('movimiento reducido: sin fijar, sin 3D, con las escenas en texto e imágenes fijas', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/preview/assembly-3d')
    await expect(stage(page)).toHaveAttribute('data-motion', 'static')
    expect(await page.locator('.pin-spacer').count()).toBe(0)
    for (const panel of await stage(page).locator('.cinema-panel').all())
      await expect(panel).toBeVisible()
    await expect(page.getByTestId('static-states').locator('li')).toHaveCount(5)
  })

  test('móvil: sin escena fijada; el 3D avanza por pasos', async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), 'solo móvil')
    await page.goto('/preview/assembly-3d')
    await expect(stage(page)).toHaveAttribute('data-motion', 'stepped')
    expect(await page.locator('.pin-spacer').count()).toBe(0)
    await page
      .locator('#ensamblaje-3d .cinema-panel[data-scene="potencia"]')
      .scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollBy(0, 120))
    await expect(stage(page)).toHaveAttribute('data-scene', 'potencia')
  })

  test('al salir y volver se libera la escena y no se duplican fijaciones', async ({
    page,
  }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    const problems = watchConsole(page)
    await page.goto('/preview/assembly-3d')
    await expect(stage(page)).toHaveAttribute('data-status', 'live', { timeout: 20_000 })
    await page
      .getByRole('navigation', { name: 'Principal', exact: true })
      .getByRole('link', { name: 'Vender' })
      .click()
    await expect(page).toHaveURL(/\/vender$/)
    expect(await page.locator('.pin-spacer, canvas').count()).toBe(0)
    await page.goBack()
    await expect(stage(page)).toHaveAttribute('data-status', 'live', { timeout: 20_000 })
    expect(await page.locator('#ensamblaje-3d canvas').count()).toBe(1)
    expect(problems).toEqual([])
  })

  test('el escenario fijo no provoca desplazamientos de diseño al recorrerlo', async ({
    page,
  }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    await page.addInitScript(() => {
      ;(window as unknown as { __cls: number }).__cls = 0
      new PerformanceObserver((list) =>
        list
          .getEntries()
          .forEach(
            (e) =>
              ((window as unknown as { __cls: number }).__cls += (
                e as unknown as { value: number }
              ).value),
          ),
      ).observe({ type: 'layout-shift', buffered: true })
    })
    await page.goto('/preview/assembly-sequence')
    await expect(stage(page, 'ensamblaje-secuencia')).toHaveAttribute('data-status', 'live', {
      timeout: 20_000,
    })
    for (let y = 0; y < 5000; y += 150) {
      await page.evaluate((v) => window.scrollTo(0, v), y)
      await page.waitForTimeout(30)
    }
    expect(await page.evaluate(() => (window as unknown as { __cls: number }).__cls)).toBeLessThan(
      0.01,
    )
  })
})

test.describe('RFC-002.2 · secuencia de imágenes', () => {
  test('escritorio: los cuadros siguen al scroll en los dos sentidos', async ({
    page,
  }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    const problems = watchConsole(page)
    await page.goto('/preview/assembly-sequence')
    const s = stage(page, 'ensamblaje-secuencia')
    await expect(s).toHaveAttribute('data-status', 'live', { timeout: 20_000 })
    const canvas = s.locator('canvas')
    await scrollTo(page, 'ensamblaje-secuencia', 0.95)
    await expect
      .poll(async () => Number(await canvas.getAttribute('data-frame')))
      .toBeGreaterThan(40)
    await scrollTo(page, 'ensamblaje-secuencia', 0.05)
    await expect.poll(async () => Number(await canvas.getAttribute('data-frame'))).toBeLessThan(8)
    expect(problems).toEqual([])
  })

  test('si fallan descargas, muestra el cuadro más cercano y lo informa', async ({
    page,
  }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    await page.route(/frame-00(2|3)\d\.webp$/, (route) => route.abort('internetdisconnected'))
    await page.goto('/preview/assembly-sequence')
    const s = stage(page, 'ensamblaje-secuencia')
    await expect(s).toHaveAttribute('data-status', 'live', { timeout: 20_000 })
    await scrollTo(page, 'ensamblaje-secuencia', 0.5)
    const frame = Number(await s.locator('canvas').getAttribute('data-frame'))
    expect(frame).toBeGreaterThanOrEqual(0)
    await page.locator('#estados-secuencia').scrollIntoViewIfNeeded()
    await expect
      .poll(
        async () =>
          Number((await page.getByTestId('sequence-stats').locator('dd').nth(6).innerText()) || 0),
        { timeout: 15_000 },
      )
      .toBeGreaterThan(0)
  })
})

test.describe('RFC-002.2 · portada cinematográfica', () => {
  test('hero con titular, acciones y navegación inmediata', async ({ page }) => {
    const problems = watchConsole(page)
    await page.goto('/preview/cinematic-home')
    const h1 = page.getByRole('heading', { level: 1 })
    await expect(h1).toHaveText('¿Lo querés vender?Te lo vendo yo.')
    await expect(page.getByRole('link', { name: 'Quiero vender' }).first()).toBeVisible()
    await expect(page.getByRole('link', { name: 'Busco comprar' })).toBeVisible()
    await expect(page.getByRole('banner')).toBeVisible()
    for (const name of [/^Dos mundos\.\s*Un mismo cuidado\.$/, /^Cómo trabajamos$/]) {
      await expect(page.getByRole('heading', { name })).toBeAttached()
    }
    const text = (await page.locator('body').innerText()).toLowerCase()
    for (const forbidden of ['garantiza', 'garantizado', 'gratis', 'comisión', '4%'])
      expect(text).not.toContain(forbidden)
    expect(problems).toEqual([])
  })

  test('escritorio usa 3D en tiempo real; móvil usa la secuencia', async ({ page }, testInfo) => {
    await page.goto('/preview/cinematic-home')
    if (isMobile(testInfo)) {
      await expect(page.locator('#cine-secuencia')).toHaveAttribute('data-motion', 'stepped')
      await expect(page.locator('#cine-3d')).toHaveAttribute('data-motion', 'static')
    } else {
      await expect(page.locator('#cine-3d')).toHaveAttribute('data-motion', 'pinned')
      await expect(page.locator('#cine-secuencia')).toHaveAttribute('data-motion', 'static')
    }
  })

  test('la portada de producción usa la secuencia aprobada, nunca three.js (RFC-003)', async ({
    page,
  }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      '¿Lo querés vender?Te lo vendo yo.',
    )
    await expect(page.locator('.cinema')).toHaveCount(1)
    await page.waitForLoadState('networkidle')
    expect(await scriptsContaining(page, THREE_SIGNATURE)).toBe(0)
  })
})
