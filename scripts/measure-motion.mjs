/**
 * Synthetic motion measurements for the Motion Lab (RFC-002.1 Addendum 002 §11).
 * Usage: start a production server (pnpm build && TLV_ENABLE_PROTOTYPES=true pnpm start --port 3500), then
 *   CHROME=/usr/bin/google-chrome node scripts/measure-motion.mjs http://localhost:3500 > evidence/.../motion-performance.json
 * Results are local headless-Chromium numbers, not real-device measurements.
 */
import { chromium } from '@playwright/test'

const base = process.argv[2] ?? 'http://localhost:3500'
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined })

async function measure(path, { cpu = 1, width = 1440, height = 900, wheel = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height } })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  const responses = new Map()
  cdp.on('Network.responseReceived', (e) =>
    responses.set(e.requestId, { url: e.response.url, type: e.type }),
  )
  let js = 0
  let total = 0
  cdp.on('Network.loadingFinished', (e) => {
    const r = responses.get(e.requestId)
    if (!r) return
    total += e.encodedDataLength
    if (r.type === 'Script') js += e.encodedDataLength
  })
  await page.addInitScript(() => {
    window.__long = []
    new PerformanceObserver((list) =>
      list.getEntries().forEach((e) => window.__long.push(e.duration)),
    ).observe({
      type: 'longtask',
      buffered: true,
    })
  })
  await page.goto(base + path, { waitUntil: 'networkidle' })
  const load = await page.evaluate(() => ({
    longTasks: window.__long.length,
    longTaskTotalMs: Math.round(window.__long.reduce((a, b) => a + b, 0)),
    domContentLoaded: Math.round(
      performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd,
    ),
  }))
  await page.evaluate(() => (window.__long = []))
  const end = await page.evaluate(() => {
    const s = document.querySelector('#ensamblaje')
    return Number(s?.dataset.stEnd) || document.body.scrollHeight - innerHeight
  })
  let frames
  if (wheel) {
    const collect = page.evaluate(
      () =>
        new Promise((resolve) => {
          const deltas = []
          let last = performance.now()
          const t0 = last
          const loop = (now) => {
            deltas.push(now - last)
            last = now
            if (now - t0 < 6000) requestAnimationFrame(loop)
            else resolve(deltas)
          }
          requestAnimationFrame(loop)
        }),
    )
    await page.mouse.move(width / 2, height / 2)
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, 100)
      await page.waitForTimeout(110)
    }
    frames = await collect
  } else {
    frames = await page.evaluate(
      (target) =>
        new Promise((resolve) => {
          const deltas = []
          const duration = 6000
          const t0 = performance.now()
          let last = t0
          const step = (now) => {
            deltas.push(now - last)
            last = now
            const p = Math.min(1, (now - t0) / duration)
            window.scrollTo(0, p * target)
            if (p < 1) requestAnimationFrame(step)
            else resolve(deltas)
          }
          requestAnimationFrame(step)
        }),
      end,
    )
  }
  const sorted = [...frames].slice(1).sort((a, b) => a - b)
  const pct = (q) => Math.round(sorted[Math.floor(q * (sorted.length - 1))] * 10) / 10
  const scroll = await page.evaluate(() => ({
    longTasks: window.__long.length,
    longTaskTotalMs: Math.round(window.__long.reduce((a, b) => a + b, 0)),
  }))
  await context.close()
  return {
    path,
    cpuThrottle: cpu,
    viewport: `${width}x${height}`,
    scrollDriver: wheel ? 'mouse wheel' : 'scrollTo per frame',
    transferKB: { js: Math.round(js / 102.4) / 10, total: Math.round(total / 102.4) / 10 },
    load,
    frames: {
      count: sorted.length,
      p50ms: pct(0.5),
      p95ms: pct(0.95),
      maxMs: Math.round(sorted.at(-1) * 10) / 10,
      over33msPct: Math.round((sorted.filter((d) => d > 33.4).length / sorted.length) * 1000) / 10,
    },
    scroll,
  }
}

const runs = []
for (const path of ['/', '/preview/motion-lab']) runs.push(await measure(path))
runs.push(await measure('/', { cpu: 4 }))
for (const cpu of [1, 4]) {
  runs.push(await measure('/preview/motion-lab', { cpu }))
  runs.push(await measure('/preview/motion-lab', { cpu, width: 390, height: 844 }))
}
runs.push(await measure('/preview/motion-lab', { cpu: 4, wheel: true }))
runs.push(await measure('/preview/motion-lab?suavizado=lenis', { cpu: 4, wheel: true }))
await browser.close()
console.log(JSON.stringify({ measuredAt: new Date().toISOString(), base, runs }, null, 2))
