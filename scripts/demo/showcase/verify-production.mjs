/**
 * Read-only check of the demonstration catalog on the official URL, as a visitor (no session):
 *
 *   node scripts/demo/showcase/verify-production.mjs [captures-folder]
 *
 * Catalogs, search and filters, the 20 demo listings (example label, no contact, no structured
 * data, noindex, 62 photos), /creditos, /admin behind sign-in, mobile overflow, and no request to
 * Staging or to Wikimedia. Writes desktop and mobile captures. Writes nothing to the site.
 */
import { chromium } from '@playwright/test'
const BASE = 'https://te-lo-vendo-yo.vercel.app'
const OUT = process.argv[2] ?? '.demo-media/production-captures'
const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE })
const results = []
const check = (name, ok, extra = '') => {
  results.push([ok ? 'OK ' : 'FALLA', name, extra])
}
const desk = await b.newPage({ viewport: { width: 1440, height: 900 } })
const bad = []
desk.on('response', (r) => {
  if (r.status() >= 400 && !r.url().includes('favicon')) bad.push(`${r.status()} ${r.url()}`)
})
desk.on('console', (m) => {
  if (m.type() === 'error') bad.push(`console: ${m.text().slice(0, 160)}`)
})
desk.on('request', (r) => {
  if (/mvvxgvqwxlpuksrvbhnu|wikimedia/.test(r.url())) bad.push(`externo: ${r.url()}`)
})

await desk.goto(BASE, { waitUntil: 'networkidle' })
await desk.screenshot({ path: `${OUT}/desktop-portada.png` })
check('portada 200', (await desk.title()).length > 0)
const slugs = []
for (const path of ['/maquinaria', '/vehiculos']) {
  await desk.goto(BASE + path, { waitUntil: 'networkidle' })
  const links = await desk
    .locator(`a[href^="${path}/"]`)
    .evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute('href')))])
  const badges = await desk.getByText('Ficha de ejemplo', { exact: true }).count()
  check(`${path}: 10 fichas`, links.length === 10, `${links.length} enlaces, ${badges} etiquetas`)
  const imgs = await desk
    .locator('main img')
    .evaluateAll((is) => is.map((i) => [i.complete && i.naturalWidth > 0, i.currentSrc]))
  check(
    `${path}: imágenes cargadas`,
    imgs.length >= 10 && imgs.every(([ok]) => ok),
    `${imgs.length} imágenes`,
  )
  check(
    `${path}: imágenes de producción`,
    imgs.every(([, s]) => s.includes('bzggkesckrblfwgtwidt') || s.includes('/_next/image')),
  )
  await desk.screenshot({ path: `${OUT}/desktop-${path.slice(1)}.png` })
  slugs.push(...links)
}
// Search and filters
await desk.goto(`${BASE}/maquinaria?q=Komatsu`, { waitUntil: 'networkidle' })
let n = await desk
  .locator('a[href^="/maquinaria/"]')
  .evaluateAll((as) => new Set(as.map((a) => a.getAttribute('href'))).size)
check('búsqueda «Komatsu» en maquinaria', n === 2, `${n} resultados`)
await desk.goto(`${BASE}/vehiculos?marca=Toyota`, { waitUntil: 'networkidle' })
n = await desk
  .locator('a[href^="/vehiculos/"]')
  .evaluateAll((as) => new Set(as.map((a) => a.getAttribute('href'))).size)
check('filtro marca Toyota en vehículos', n === 2, `${n} resultados`)
await desk.goto(`${BASE}/vehiculos?anio_min=2022`, { waitUntil: 'networkidle' })
n = await desk
  .locator('a[href^="/vehiculos/"]')
  .evaluateAll((as) => new Set(as.map((a) => a.getAttribute('href'))).size)
check('filtro año desde 2022 en vehículos', n > 0 && n < 10, `${n} resultados`)
await desk.screenshot({ path: `${OUT}/desktop-filtro.png` })
// Every listing
let photos = 0
for (const s of slugs) {
  const r = await desk.goto(BASE + s, { waitUntil: 'networkidle' })
  const title = await desk.getByTestId('asset-title').textContent()
  const notice = await desk.getByTestId('demo-notice').count()
  const wa = await desk.locator('a[href*="wa.me"], a[href*="whatsapp"]').count()
  const ld = await desk.locator('script[type="application/ld+json"]').count()
  const robots = await desk.locator('meta[name="robots"]').getAttribute('content')
  const specs = await desk.locator('dl dt').count()
  const m = /Foto\s*1\s*de\s*(\d+)/i.exec((await desk.locator('main').textContent()) ?? '')
  photos += m ? Number(m[1]) : 0
  check(
    `ficha ${s}`,
    r.status() === 200 &&
      title.startsWith('Demo · ') &&
      notice === 1 &&
      wa === 0 &&
      ld === 0 &&
      /noindex/.test(robots ?? '') &&
      specs >= 6,
    `fotos ${m?.[1]}, datos ${specs}`,
  )
}
check('62 fotos en las 20 fichas', photos === 62, `${photos}`)
await desk.goto(BASE + slugs[0], { waitUntil: 'networkidle' })
await desk.screenshot({ path: `${OUT}/desktop-ficha-maquina.png` })
await desk.goto(BASE + slugs[12], { waitUntil: 'networkidle' })
await desk.screenshot({ path: `${OUT}/desktop-ficha-vehiculo.png`, fullPage: false })
await desk.getByTestId('demo-notice').scrollIntoViewIfNeeded()
await desk.screenshot({ path: `${OUT}/desktop-aviso-ejemplo.png` })
const cr = await desk.goto(`${BASE}/creditos`, { waitUntil: 'networkidle' })
check('/creditos', cr.status() === 200 && (await desk.locator('main ol li').count()) === 62)
await desk.goto(`${BASE}/admin`)
check('/admin pide ingreso', desk.url().includes('/admin/ingresar'))
// Mobile
const mob = await b.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
})
for (const [path, file] of [
  ['/', 'portada'],
  ['/maquinaria', 'maquinaria'],
  ['/vehiculos', 'vehiculos'],
  [slugs[3], 'ficha'],
]) {
  await mob.goto(BASE + path, { waitUntil: 'networkidle' })
  const overflow = await mob.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  check(`móvil ${path} sin desborde horizontal`, overflow <= 1, `${overflow}px`)
  await mob.screenshot({ path: `${OUT}/mobile-${file}.png` })
}
check(
  'móvil: sin barra de contacto en ficha de ejemplo',
  (await mob.getByTestId('mobile-contact-bar').count()) === 0,
)
check(
  'sin errores de red ni consola, sin Staging ni Commons',
  bad.length === 0,
  bad.slice(0, 5).join(' | '),
)
await b.close()
for (const r of results) console.log(r.join('  '))
console.log(`${results.filter((r) => r[0] === 'OK ').length}/${results.length} OK`)
