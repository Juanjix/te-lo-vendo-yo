/**
 * Review screenshots of the demo app (Product Experience V1, milestone 2). Read-only: it signs in,
 * looks and leaves; nothing is created or changed.
 *
 *   TLV_DEMO_URL=http://localhost:3510 node scripts/demo/showcase/capture-screens.mjs <folder>
 *
 * One viewport capture per screen and width, WebP like the earlier evidence. The owner and team
 * sessions are opened once and reused for every width (a TOTP code is valid only once).
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { accounts, assertDemoTarget, BASE } from '../target.mjs'

const out = process.argv[2]
if (!out) throw new Error('Uso: capture-screens.mjs <carpeta>')
mkdirSync(out, { recursive: true })
await assertDemoTarget()

const WIDTHS = [
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
]
const browser = await chromium.launch({
  ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {}),
})

async function session(signIn) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  await signIn(page)
  const state = await context.storageState()
  await context.close()
  return state
}

const owner = await session(async (page) => {
  const { owner } = accounts()
  await page.goto(`${BASE}/cuenta/ingresar`)
  await page.getByLabel('Correo').fill(owner.email)
  await page.getByLabel(/^Contraseña/).fill(owner.password)
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.waitForURL((url) => !url.pathname.includes('ingresar'))
})
const staff = await session(async (page) => {
  const { staff, code } = accounts()
  await page.goto(`${BASE}/admin/ingresar`)
  await page.getByLabel('Correo').fill(staff.email)
  await page.getByLabel('Contraseña').fill(staff.password)
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click()
  await page.waitForURL(/verificacion/)
  await page.getByLabel(/Código de 6 números/).fill(code())
  await page.getByRole('button', { name: 'Verificar', exact: true }).click()
  await page.getByTestId('staff-area').waitFor()
})

/** [file name, session, path, what to do before the capture] */
const SCREENS = [
  ['01-inicio', null, '/'],
  [
    '02-inicio-recorrido',
    null,
    '/',
    async (page) => {
      const end = await page.evaluate(() => {
        const s = [...document.querySelectorAll('.cinema')].find((x) => x.offsetParent)
        return Number(s?.dataset.stEnd) || 1700
      })
      await page.evaluate((y) => window.scrollTo(0, y), end * 0.5)
    },
  ],
  ['03-catalogo-maquinaria', null, '/maquinaria'],
  ['04-catalogo-vehiculos', null, '/vehiculos'],
  ['05-ficha-maquinaria', null, '/maquinaria/tlv-0001'],
  ['06-ficha-vehiculo', null, '/vehiculos/veh-0003'],
  [
    '07-ficha-vehiculo-datos',
    null,
    '/vehiculos/veh-0003',
    async (page) => {
      await page.getByText('Tracción', { exact: true }).first().scrollIntoViewIfNeeded()
    },
  ],
  [
    '08-galeria-ampliada',
    null,
    '/vehiculos/veh-0003',
    async (page) => {
      await page.getByRole('button', { name: 'Ver en grande' }).click()
      await page.getByRole('dialog').waitFor()
    },
  ],
  ['09-publicacion-guiada', owner, '/cuenta/publicaciones/nueva'],
  ['10-admin-panel', staff, '/admin'],
  ['11-admin-inventario', staff, '/admin/inventario'],
]

for (const [width, height] of WIDTHS) {
  for (const [name, state, path, before] of SCREENS) {
    const context = await browser.newContext({
      viewport: { width, height },
      ...(state ? { storageState: state } : {}),
    })
    const page = await context.newPage()
    await page.goto(`${BASE}${path}`, { waitUntil: 'load' })
    await page.waitForTimeout(1500)
    if (before) await before(page)
    await page.waitForTimeout(1200)
    const cdp = await context.newCDPSession(page)
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 82 })
    writeFileSync(`${out}/${name}-${width}.webp`, Buffer.from(data, 'base64'))
    await context.close()
  }
  console.log(`${width} px: ${SCREENS.length} capturas`)
}
await browser.close()
