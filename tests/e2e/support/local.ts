import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'
import sharp from 'sharp'
import { accessToken, PASSWORD, STAFF, totp } from '../../support/local-accounts'

/** Shared by the suites that need the real local Supabase stack (synthetic seed). */
export { PASSWORD, STAFF, totp }
export const API = process.env.SUPABASE_URL ?? 'http://127.0.0.1:54321'
export const KEY = process.env.SUPABASE_PUBLISHABLE_KEY ?? ''
const LOCAL = ['127.0.0.1', 'localhost'].includes(new URL(API).hostname)
export const NO_STACK = process.env.TLV_E2E_SUPABASE !== '1' || !LOCAL
/** Local mailbox of the CLI: nothing leaves the computer. */
const MAILBOX = process.env.TLV_E2E_MAILBOX ?? 'http://127.0.0.1:54324'

export async function staffPassword(page: Page, email = STAFF, password = PASSWORD) {
  await page.goto('/admin/ingresar')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel('Contraseña').fill(password)
  await page.getByRole('button', { name: 'Ingresar' }).click()
}
export async function enterCode(page: Page, secret?: string) {
  await expect(page).toHaveURL(/\/admin\/verificacion/)
  await page.getByLabel(/Código de 6 números/).fill(totp(secret))
  await page.getByRole('button', { name: 'Verificar' }).click()
}
/**
 * Entering the code closes the other sessions of that account that only have the password (Supabase
 * Auth does it). With suites in parallel on one synthetic account that can hit us: start again.
 */
export async function staffSignIn(page: Page) {
  await expect(async () => {
    await staffPassword(page)
    await enterCode(page)
    await expect(page.getByTestId('staff-area')).toBeVisible()
  }).toPass({ timeout: 25_000 })
}
export async function ownerSignIn(page: Page, email: string, password = PASSWORD) {
  await page.goto('/cuenta/ingresar')
  await page.getByLabel('Correo').fill(email)
  await page.getByLabel(/^Contraseña/).fill(password)
  await page.locator('main').getByRole('button', { name: 'Ingresar' }).click()
  await expect(page).toHaveURL(/\/cuenta$/)
}

/** Direct API client: fixtures and manipulation attempts. */
export async function api(email: string | null, secondFactor = email === STAFF) {
  const token = email ? await accessToken(API, KEY, email, secondFactor) : null
  return async (path: string, body?: unknown, method = body ? 'POST' : 'GET') => {
    const response = await fetch(`${API}/rest/v1/${path}`, {
      method,
      headers: {
        apikey: KEY,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        'content-type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    return { status: response.status, data: await response.json().catch(() => null) }
  }
}

/** Link of the last message for an address. */
export async function mailedLink(email: string): Promise<string> {
  let link = ''
  await expect
    .poll(async () => {
      const found = (await (
        await fetch(`${MAILBOX}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
      ).json()) as { messages: { ID: string }[] }
      const id = found.messages[0]?.ID
      if (!id) return false
      const message = (await (await fetch(`${MAILBOX}/api/v1/message/${id}`)).json()) as {
        HTML: string
      }
      link = (/href="([^"]+)"/.exec(message.HTML)?.[1] ?? '').replaceAll('&amp;', '&')
      return Boolean(link)
    })
    .toBe(true)
  const { pathname, search } = new URL(link)
  return `${pathname}${search}`
}

/** Synthetic photo: labelled, sharp edges, different every time, with EXIF and GPS to be removed. */
export async function photo(label: string, options: { dark?: boolean } = {}) {
  const hue = [...label].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 360, 7)
  const light = options.dark ? 6 : 62
  const bars = Array.from({ length: 24 }, (_, i) => {
    const x = (i * 397 + hue * 5) % 1700
    const y = (i * 211 + hue * 3) % 1000
    return `<rect x="${x}" y="${y}" width="${60 + ((i * 37 + hue) % 220)}" height="${40 + ((i * 53) % 160)}" fill="hsl(${(hue + i * 15) % 360} 40% ${options.dark ? 3 + (i % 5) : 25 + ((i * 13) % 60)}%)"/>`
  }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="1200"><rect width="1800" height="1200" fill="hsl(${hue} 35% ${light}%)"/>${bars}<rect y="500" width="1800" height="200" fill="${options.dark ? '#111' : '#fff'}"/><text x="900" y="635" font-family="sans-serif" font-size="90" font-weight="700" text-anchor="middle" fill="${options.dark ? '#222' : '#111'}">FOTO DE PRUEBA · ${label.toUpperCase()}</text></svg>`
  return sharp(Buffer.from(svg))
    .withExif({ IFD0: { Make: 'CAMARA-SECRETA' }, IFD3: { GPSLatitude: '6/1 15/1 0/1' } })
    .jpeg({ quality: 85 })
    .toBuffer()
}
export const jpeg = (name: string, buffer: Buffer) => ({
  name: `${name}.jpg`,
  mimeType: 'image/jpeg',
  buffer,
})

export async function seriousViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze()
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes[0]?.target}`)
}
export const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
export async function healthy(page: Page, name: string) {
  await expect(page.locator('main fieldset[disabled]')).toHaveCount(0)
  // Contrast is measured on the settled page, not halfway through an entrance.
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))),
  )
  expect(await seriousViolations(page), name).toEqual([])
  expect(await overflow(page), name).toBeLessThanOrEqual(0)
}

/** Evidence: TLV_EVIDENCE=<folder> also writes full-page captures at three widths. */
export async function capture(page: Page, name: string) {
  const folder = process.env.TLV_EVIDENCE
  if (!folder) return
  const before = page.viewportSize()
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1440, 900],
  ] as const) {
    await page.setViewportSize({ width, height })
    // The window grows to the page instead of stitching: fixed and sticky parts stay in place.
    const full = await page.evaluate(async () => {
      for (const img of document.images) img.loading = 'eager'
      await Promise.all([...document.images].map((i) => i.decode().catch(() => null)))
      window.scrollTo(0, 0)
      return document.documentElement.scrollHeight
    })
    await page.setViewportSize({ width, height: Math.max(height, Math.min(full, 6000)) })
    await page.screenshot({ path: `${folder}/${name}-${width}.png` })
  }
  if (before) await page.setViewportSize(before)
}
