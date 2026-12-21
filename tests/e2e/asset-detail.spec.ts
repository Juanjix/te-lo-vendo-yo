import { expect, test } from '@playwright/test'
import { isMobile, watchConsole } from './helpers'

test.describe('Prototipo 2 · ficha de activo', () => {
  test('maquinaria: muestra todos los datos requeridos', async ({ page }) => {
    const problems = watchConsole(page)
    await page.goto('/preview/ficha-activo')
    await expect(page.getByTestId('asset-title')).toHaveText(
      'Excavadora sobre orugas de 20 toneladas',
    )
    await expect(page.getByTestId('asset-brand')).toHaveText('Marca de ejemplo EX-20 · 2016')
    await expect(page.getByTestId('asset-price')).toHaveText('$ 385.000.000 COP')
    await expect(page.getByText(/^●?Disponible$/).first()).toBeVisible()
    await expect(page.getByText('Ficha de ejemplo', { exact: true }).first()).toBeVisible()
    await expect(page.getByTestId('asset-defects')).toContainText('Fisura reparada')
    await expect(page.getByRole('heading', { name: 'Estado y mantenimiento' })).toBeVisible()
    await expect(page.getByText('8.450 h').filter({ visible: true }).first()).toBeVisible()
    await expect(
      page.getByText('Rionegro, Antioquia').filter({ visible: true }).first(),
    ).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Especificaciones técnicas' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Descripción' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Consultar por este activo' })).toBeVisible()
    expect(problems).toEqual([])
  })

  test('vehículo: kilometraje, estado reservado y acción acorde', async ({ page }) => {
    await page.goto('/preview/ficha-activo?tipo=vehiculo')
    await expect(page.getByTestId('asset-title')).toHaveText('Camioneta doble cabina 4x4')
    await expect(page.getByText('68.000 km').filter({ visible: true }).first()).toBeVisible()
    await expect(page.getByText(/^◐?Reservado$/).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Anotarme por si se libera' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Vehículo' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  test('galería: botones, miniaturas y flechas del teclado', async ({ page }) => {
    await page.goto('/preview/ficha-activo')
    const counter = page.getByText(/Foto\s\d\sde\s4$/).first()
    await expect(counter).toHaveText('Vista lateral · Foto 1 de 4')
    await page.getByRole('button', { name: 'Foto siguiente' }).click()
    await expect(counter).toHaveText('Cabina · Foto 2 de 4')
    await page.getByRole('button', { name: 'Foto anterior' }).click()
    await page.getByRole('button', { name: 'Foto anterior' }).click()
    await expect(counter).toHaveText(/Foto\s4\sde\s4/)
    await page.getByRole('button', { name: /Ver foto 2 de 4/ }).click()
    await expect(page.getByRole('button', { name: /Ver foto 2 de 4/ })).toHaveAttribute(
      'aria-current',
      'true',
    )
    await page.getByRole('button', { name: 'Foto siguiente' }).focus()
    await page.keyboard.press('ArrowRight')
    await expect(counter).toHaveText(/Foto\s3\sde\s4/)
  })

  test('galería ampliada: se abre, navega con el teclado y devuelve el foco', async ({ page }) => {
    await page.goto('/preview/ficha-activo')
    const opener = page.getByRole('button', { name: 'Ver en grande' })
    await opener.click()
    const dialog = page.getByRole('dialog', { name: /vista ampliada/ })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByText('Vista lateral · Foto 1 de 4')).toBeVisible()
    await page.keyboard.press('ArrowRight')
    await expect(dialog.getByText('Cabina · Foto 2 de 4')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(opener).toBeFocused()
  })

  test('móvil: la barra de contacto es visible y no tapa el foco del teclado', async ({
    page,
  }, testInfo) => {
    test.skip(!isMobile(testInfo), 'solo móvil')
    // Instant scrolling so positions are final when measured (smooth scroll would still be animating).
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/preview/ficha-activo')
    const bar = page.getByTestId('mobile-contact-bar')
    await expect(bar).toBeVisible()
    const barBox = (await bar.boundingBox())!
    const obscured: string[] = []
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press('Tab')
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null
        if (!el || el === document.body) return null
        const r = el.getBoundingClientRect()
        return {
          label: (el.getAttribute('aria-label') ?? el.textContent ?? el.tagName)
            .trim()
            .slice(0, 40),
          top: r.top,
          bottom: r.bottom,
          inBar: !!el.closest('[data-mobile-cta]'),
        }
      })
      if (info && !info.inBar && info.bottom > barBox.y + 1)
        obscured.push(`${info.label} (${Math.round(info.bottom)} > ${Math.round(barBox.y)})`)
    }
    expect(obscured).toEqual([])
    await bar.getByRole('link', { name: 'Consultar' }).click()
    await expect(page).toHaveURL(/#consultar$/)
  })

  test('escritorio: sin barra fija; la acción de consulta está a la vista', async ({
    page,
  }, testInfo) => {
    test.skip(isMobile(testInfo), 'solo escritorio')
    await page.goto('/preview/ficha-activo')
    await expect(page.getByTestId('mobile-contact-bar')).toBeHidden()
    const cta = page.getByRole('link', { name: 'Consultar por este activo' })
    await expect(cta).toBeInViewport()
    await cta.click()
    await expect(page).toHaveURL(/#consultar$/)
  })

  test('escapa el texto: nada se ejecuta ni se inyecta, sin doble escape', async ({ page }) => {
    let dialog = false
    page.on('dialog', async (d) => {
      dialog = true
      await d.dismiss()
    })
    await page.goto('/preview/ficha-activo?caso=escape')
    await expect(page.getByTestId('asset-title')).toHaveText(
      'Prueba de escape: <script>alert("x")</script> & "comillas"',
    )
    await expect(page.getByTestId('asset-brand')).toContainText('Marca <b>A</b> & Hijos')
    await expect(page.getByTestId('asset-description')).toContainText(
      '<img src=x onerror="alert(1)">',
    )
    expect(await page.locator('main b, main img[src="x"]').count()).toBe(0)
    expect(await page.title()).toContain('<script>alert("x")</script> & "comillas"')
    const description = await page.locator('meta[name="description"]').getAttribute('content')
    expect(description).toContain('Motor & bomba')
    expect(description).not.toContain('&amp;')
    expect(dialog).toBe(false)
  })

  test('WhatsApp está desactivado en el prototipo', async ({ page }) => {
    await page.goto('/preview/ficha-activo')
    await expect(page.getByRole('button', { name: 'Escribir por WhatsApp' })).toBeDisabled()
    expect(await page.locator('a[href*="wa.me"], a[href*="whatsapp"]').count()).toBe(0)
  })
})
