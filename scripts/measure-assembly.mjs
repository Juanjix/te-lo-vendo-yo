/**
 * RFC-002.2 synthetic measurements (local production build, headless Chromium, software WebGL).
 * Usage: TLV_ENABLE_PROTOTYPES=true pnpm start --port 3500 &
 *        CHROME=/usr/bin/google-chrome node scripts/measure-assembly.mjs http://localhost:3500 > evidence/rfc-002.2/perf/assembly-performance.json
 * Not real-device numbers: WebGL runs on the CPU (llvmpipe) in this environment.
 */
import { chromium } from '@playwright/test'

const base = process.argv[2] ?? 'http://localhost:3500'
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined })

const NETWORKS = {
  // Lighthouse-style simulated mobile network (reproducible, not a real carrier)
  'slow-4g': {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  },
  'fast-4g': {
    offline: false,
    latency: 60,
    downloadThroughput: (9 * 1024 * 1024) / 8,
    uploadThroughput: (1.5 * 1024 * 1024) / 8,
  },
}

async function measure(
  path,
  { cpu = 1, width = 1440, height = 900, net = null, dpr = 1, fullPage = false } = {},
) {
  console.error(`· ${path} ${width}x${height}@${dpr}x cpu${cpu} ${net ?? 'sin límite'}`)
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Performance.enable')
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu })
  if (net) await cdp.send('Network.emulateNetworkConditions', NETWORKS[net])
  const requests = new Map()
  const finished = []
  cdp.on('Network.responseReceived', (e) =>
    requests.set(e.requestId, { url: e.response.url, type: e.type }),
  )
  cdp.on('Network.loadingFinished', (e) => {
    const r = requests.get(e.requestId)
    if (r) finished.push({ ...r, bytes: e.encodedDataLength, at: Date.now() })
  })
  await page.addInitScript(() => {
    window.__m = { long: [], cls: 0, liveAt: null }
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => window.__m.long.push(e.duration)),
    ).observe({ type: 'longtask', buffered: true })
    new PerformanceObserver((l) =>
      l.getEntries().forEach((e) => {
        if (!e.hadRecentInput) window.__m.cls += e.value
      }),
    ).observe({ type: 'layout-shift', buffered: true })
    new MutationObserver(() => {
      const live = [...document.querySelectorAll('.cinema')].find(
        (s) => s.offsetParent !== null && s.dataset.status === 'live',
      )
      if (live && window.__m.liveAt === null) window.__m.liveAt = performance.now()
    }).observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-status'],
    })
  })
  const t0 = Date.now()
  await page.goto(base + path, { waitUntil: 'load' })
  const loadAt = Date.now()
  await page.waitForTimeout((net === 'slow-4g' ? 14000 : 6000) * Math.max(1, cpu / 2))
  const sum = (list) => Math.round(list.reduce((a, r) => a + r.bytes, 0) / 102.4) / 10
  const js = finished.filter((r) => r.type === 'Script')
  const initial = {
    jsKB: sum(js.filter((r) => r.at <= loadAt)),
    lazyJsKB: sum(js.filter((r) => r.at > loadAt)),
  }
  const bySet = (list) => {
    const frames = list.filter((r) => /\/frame-\d+\.webp/.test(r.url))
    const sets = new Set(frames.map((r) => /prototype-media\/(\w+\/\w+)\//.exec(r.url)?.[1]))
    return Object.fromEntries(
      [...sets]
        .filter(Boolean)
        .map((set) => [set, sum(frames.filter((r) => r.url.includes(`/${set}/`)))]),
    )
  }
  const images = finished.filter((r) => r.type === 'Image' || /\.webp|\.svg|\.png/.test(r.url))
  // Every sequence frame, whether the player fetched it or an <img> loaded it.
  const fetched = finished.filter((r) => /\/frame-\d+\.webp/.test(r.url))
  const lcp = await page.evaluate(
    () =>
      new Promise((res) => {
        new PerformanceObserver((l) => {
          const e = l.getEntries().at(-1)
          res(e ? Math.round(e.startTime) : null)
        }).observe({ type: 'largest-contentful-paint', buffered: true })
        setTimeout(() => res(null), 500)
      }),
  )
  const before = await page.evaluate(() => ({
    long: window.__m.long.length,
    longMs: Math.round(window.__m.long.reduce((a, b) => a + b, 0)),
    cls: Math.round(window.__m.cls * 1000) / 1000,
    liveAt: window.__m.liveAt && Math.round(window.__m.liveAt),
  }))
  await page.evaluate(() => (window.__m.long = []))
  const section = await page.evaluate(() => {
    const s = [...document.querySelectorAll('.cinema')].find((x) => x.offsetParent !== null)
    return s
      ? {
          motion: s.dataset.motion,
          status: s.dataset.status,
          start: Number(s.dataset.stStart) || 0,
          end: Number(s.dataset.stEnd) || document.body.scrollHeight - innerHeight,
        }
      : null
  })
  const frames = await page.evaluate(
    ({ start, end }) =>
      new Promise((resolve) => {
        const deltas = []
        const d = 8000
        const t0 = performance.now()
        let last = t0
        const step = (now) => {
          deltas.push(now - last)
          last = now
          const p = Math.min(1, (now - t0) / d)
          window.scrollTo(0, start + p * (end - start))
          if (p < 1) requestAnimationFrame(step)
          else resolve(deltas)
        }
        requestAnimationFrame(step)
      }),
    section ?? { start: 0, end: 2000 },
  )
  await page.waitForTimeout(1000)
  if (fullPage) {
    // The rest of the page (vehicle turntable included), so its frames count in the transfer.
    await page.evaluate(async () => {
      for (let y = scrollY; y < document.body.scrollHeight; y += innerHeight / 2) {
        window.scrollTo(0, y)
        await new Promise((r) => setTimeout(r, 250))
      }
    })
    await page.waitForTimeout(3000)
  }
  const sorted = frames.slice(1).sort((a, b) => a - b)
  const pct = (q) => Math.round(sorted[Math.floor(q * (sorted.length - 1))] * 10) / 10
  const after = await page.evaluate(() => ({
    long: window.__m.long.length,
    longMs: Math.round(window.__m.long.reduce((a, b) => a + b, 0)),
    cls: Math.round(window.__m.cls * 1000) / 1000,
    heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e5) / 10 : null,
    webgl: window.__tlvAssembly ? window.__tlvAssembly.info() : null,
    sequence: window.__tlvSequence ? window.__tlvSequence.stats() : null,
  }))
  await context.close()
  return {
    path,
    cpuThrottle: cpu,
    network: net ?? 'none',
    viewport: `${width}x${height}@${dpr}x`,
    section,
    transferKB: {
      ...initial,
      imagesKB: sum(images),
      sequenceFramesKB: sum(fetched),
      totalKB: sum(finished),
      sets: bySet(fetched),
    },
    // After the scroll (and the whole page, with fullPage): what a full visit downloads.
    afterScrollKB: { totalKB: sum(finished), sets: bySet(finished) },
    load: {
      loadEventMs: loadAt - t0,
      lcpMs: lcp,
      longTasks: before.long,
      longTaskMs: before.longMs,
      liveMs: before.liveAt,
      clsAfterLoad: before.cls,
    },
    scroll: {
      frames: sorted.length,
      p50: pct(0.5),
      p95: pct(0.95),
      max: Math.round(sorted.at(-1) * 10) / 10,
      over50msPct: Math.round((sorted.filter((x) => x > 50).length / sorted.length) * 1000) / 10,
      longTasks: after.long,
      longTaskMs: after.longMs,
    },
    clsTotal: after.cls,
    heapMB: after.heapMB,
    webgl: after.webgl,
    sequence: after.sequence,
  }
}

const runs = []
const mode = process.argv[3] ?? 'rfc-002.2'
if (mode === 'hito-2') {
  // Product Experience V1, milestone 2: which frame set each screen gets, and what it costs.
  const full = { fullPage: true }
  runs.push(await measure('/', { ...full }))
  runs.push(await measure('/', { ...full, dpr: 2 }))
  runs.push(await measure('/', { ...full, width: 1920, height: 1080 }))
  runs.push(await measure('/', { ...full, width: 390, height: 844, dpr: 3 }))
  runs.push(await measure('/', { width: 390, height: 844, dpr: 3, cpu: 4, net: 'slow-4g' }))
  runs.push(await measure('/', { width: 1440, height: 900, cpu: 4, net: 'fast-4g' }))
} else if (mode === 'rfc-003') {
  // `/` is the integrated homepage. Slow 4G runs are repeated to show variance.
  runs.push(await measure('/'))
  runs.push(await measure('/', { width: 390, height: 844 }))
  for (let i = 0; i < 3; i++)
    runs.push(await measure('/', { width: 390, height: 844, cpu: 4, net: 'slow-4g' }))
  runs.push(await measure('/', { width: 1440, height: 900, cpu: 4, net: 'fast-4g' }))
} else if (mode === 'rfc-002.3') {
  for (const path of ['/', '/preview/cinematic-home', '/preview/home-final'])
    runs.push(await measure(path))
  runs.push(await measure('/preview/home-final', { cpu: 4 }))
  for (const path of ['/', '/preview/home-final'])
    runs.push(await measure(path, { width: 390, height: 844 }))
  for (const path of ['/', '/preview/home-final'])
    runs.push(await measure(path, { width: 390, height: 844, cpu: 4, net: 'slow-4g' }))
  runs.push(
    await measure('/preview/home-final', { width: 1440, height: 900, cpu: 4, net: 'fast-4g' }),
  )
} else {
  for (const path of [
    '/',
    '/preview/motion-lab',
    '/preview/assembly-3d',
    '/preview/assembly-sequence',
    '/preview/cinematic-home',
  ])
    runs.push(await measure(path))
  for (const path of ['/preview/assembly-3d', '/preview/assembly-sequence'])
    runs.push(await measure(path, { cpu: 4 }))
  for (const path of [
    '/',
    '/preview/assembly-3d',
    '/preview/assembly-sequence',
    '/preview/cinematic-home',
  ])
    runs.push(await measure(path, { width: 390, height: 844 }))
  runs.push(await measure('/preview/cinematic-home', { width: 390, height: 844, cpu: 4 }))
}
await browser.close()
console.log(
  JSON.stringify(
    {
      measuredAt: new Date().toISOString(),
      base,
      note: 'headless Chromium, software WebGL (llvmpipe), local server',
      runs,
    },
    null,
    2,
  ),
)
