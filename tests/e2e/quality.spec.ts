import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { scrollThrough, watchConsole } from './helpers'

const ROUTES = [
  '/',
  '/vender',
  '/maquinaria',
  '/vehiculos?q=falla',
  '/preview/ficha-activo',
  '/preview/ficha-activo?tipo=vehiculo',
  '/preview/publicar',
  '/preview/motion-lab',
  '/preview/assembly-3d',
  '/preview/assembly-sequence',
  '/preview/cinematic-home',
  '/preview/portada-anterior',
  '/design-lab',
  '/privacidad',
]

test.describe('Accesibilidad automática (axe-core, WCAG 2.2 A/AA)', () => {
  for (const route of ROUTES) {
    test(`sin violaciones graves en ${route}`, async ({ page }, testInfo) => {
      await page.goto(route)
      await scrollThrough(page)
      // Contrast is measured on the settled page, not halfway through a colour transition.
      await page.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations !== Infinity)
            .map((a) => a.finished.catch(() => null)),
        ),
      )
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze()
      const summary = results.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.length,
        sample: v.nodes[0]?.target,
      }))
      await testInfo.attach('axe', {
        body: JSON.stringify(summary, null, 2),
        contentType: 'application/json',
      })
      expect(
        results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
        JSON.stringify(summary),
      ).toEqual([])
    })
  }
})

test.describe('Diseño adaptable', () => {
  for (const width of [320, 390, 430, 768, 1024, 1440, 1920]) {
    test(`sin desborde horizontal a ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 })
      for (const route of ROUTES) {
        await page.goto(route)
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        )
        expect(overflow, `${route} @ ${width}px`).toBeLessThanOrEqual(0)
      }
    })
  }
})

test.describe('Teclado y foco', () => {
  test('el primer Tab muestra "Saltar al contenido" y lleva al contenido', async ({
    page,
    browserName,
  }) => {
    await page.goto('/vender')
    // Safari on macOS only walks links with Option + Tab (system preference, not the page).
    const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab'
    await page.keyboard.press(tab)
    const skip = page.getByRole('link', { name: 'Saltar al contenido' })
    await expect(skip).toBeFocused()
    await expect(skip).toBeInViewport()
    await page.keyboard.press('Enter')
    await expect(page.locator('main#contenido')).toBeFocused()
  })

  test('el foco es visible en todos los elementos de la portada', async ({ page }) => {
    await page.goto('/')
    const invisible: string[] = []
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab')
      if (await page.evaluate(() => document.activeElement === document.body)) break // wrapped past the end
      const style = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement
        const s = getComputedStyle(el)
        return {
          tag: el.tagName,
          text: (el.textContent ?? '').trim().slice(0, 30),
          outline: s.outlineStyle,
          width: parseFloat(s.outlineWidth),
        }
      })
      if (style.outline === 'none' || style.width < 2) invisible.push(`${style.tag} ${style.text}`)
    }
    expect(invisible).toEqual([])
  })

  test('todos los controles tienen nombre accesible', async ({ page }) => {
    for (const route of ['/', '/vender', '/preview/ficha-activo']) {
      await page.goto(route)
      const unnamed = await page.evaluate(() =>
        [...document.querySelectorAll('a[href], button, input, select, textarea')]
          .filter((el) => (el as HTMLElement).offsetParent !== null)
          .filter((el) => {
            const input = el as HTMLInputElement
            const labelled = input.labels && input.labels.length > 0
            const name =
              el.getAttribute('aria-label') ||
              el.getAttribute('aria-labelledby') ||
              (el.textContent ?? '').trim() ||
              el.getAttribute('title')
            return !labelled && !name
          })
          .map((el) => el.outerHTML.slice(0, 80)),
      )
      expect(unnamed, route).toEqual([])
    }
  })
})

/** Browsers may serialise durations as "200ms", ".2s" or "0s". */
const toMs = (value: string) =>
  value.endsWith('ms') ? parseFloat(value) : parseFloat(value) * 1000

test.describe('Movimiento reducido', () => {
  test('las duraciones pasan a 0 y el desplazamiento no es suave', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    const values = await page.evaluate(() => ({
      duration: getComputedStyle(document.documentElement)
        .getPropertyValue('--duration-base')
        .trim(),
      scroll: getComputedStyle(document.documentElement).scrollBehavior,
    }))
    expect(toMs(values.duration)).toBe(0)
    expect(values.scroll).toBe('auto')
  })

  test('sin preferencia, las duraciones se mantienen', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('/')
    const duration = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--duration-base').trim(),
    )
    expect(toMs(duration)).toBe(200)
  })
})

test.describe('Seguridad (verificación local, no Netlify)', () => {
  test('CSP estricta con nonce distinto por solicitud y cabeceras base', async ({ request }) => {
    const a = await request.get('/')
    const b = await request.get('/')
    const cspA = a.headers()['content-security-policy']!
    const cspB = b.headers()['content-security-policy']!
    const scriptSrc = cspA.split('; ').find((d) => d.startsWith('script-src'))!
    expect(scriptSrc).toMatch(/'nonce-[^']+' 'strict-dynamic'/)
    expect(scriptSrc).not.toMatch(/unsafe-inline|unsafe-eval/)
    expect(cspA).toContain("frame-ancestors 'none'")
    expect(cspA).not.toBe(cspB)
    const h = a.headers()
    expect(h['x-content-type-options']).toBe('nosniff')
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin')
    expect(h['permissions-policy']).toContain('camera=()')
    expect(h['strict-transport-security']).toBe('max-age=31536000')
    expect(h['x-robots-tag']).toBe('noindex, nofollow')
    expect(h['x-powered-by']).toBeUndefined()
  })

  test('robots.txt bloquea todo mientras no se apruebe la indexación', async ({ request }) => {
    expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /')
  })

  for (const route of ROUTES) {
    test(`${route}: sin violaciones de CSP ni errores de consola`, async ({ page }) => {
      const problems = watchConsole(page)
      await page.goto(route)
      await scrollThrough(page)
      expect(problems).toEqual([])
    })
  }
})
