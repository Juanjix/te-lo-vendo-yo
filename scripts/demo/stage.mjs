import { spawn } from 'node:child_process'
import { appendFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

/**
 * Drives the real app and, when asked, films it: Chrome's own screencast (no re-creation of the
 * interface) plus a log of pointer positions and highlighted areas for the edit.
 */
export const PHONE = { width: 390, height: 844, scale: 2.5, mobile: true }
export const DESKTOP = { width: 1200, height: 675, scale: 1.8, mobile: false }
const SHOTS = [
  [390, 844],
  [768, 1024],
  [1440, 900],
]
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export const opened = []
export async function openStage(device, { film, shots, pace = film ? 1 : 0, headed = false }) {
  const browser = await chromium.launch({
    // Headed: a person signs in by hand in this window (production catalog load).
    headless: !headed,
    ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
      : {}),
    args: [`--force-device-scale-factor=${device.scale}`, '--hide-scrollbars'],
  })
  const context = await browser.newContext({
    viewport: null,
    locale: 'es-CO',
    hasTouch: device.mobile,
  })
  const page = await context.newPage()
  page.setDefaultTimeout(20_000)
  const cdp = await context.newCDPSession(page)
  const size = (width, height, scale = 0) =>
    cdp.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: scale,
      mobile: width < 1000,
    })
  await size(device.width, device.height)

  let clip = null
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
    if (!clip) return
    clip.start ??= Date.now()
    const file = `${clip.folder}/${String(clip.frames.length).padStart(5, '0')}.jpg`
    writeFileSync(file, Buffer.from(data, 'base64'))
    clip.frames.push([metadata.timestamp, file])
  })
  const now = () => (clip?.start ? (Date.now() - clip.start) / 1000 : 0)
  const log = (event) => clip?.events.push({ t: Number(now().toFixed(3)), ...event })

  const stage = {
    page,
    pause: (ms) => wait(ms * pace),
    /** Brings an element to the middle of the screen the way a thumb would. */
    async show(locator, at = 0.45) {
      await locator.waitFor()
      await locator.evaluate(
        async (node, [ratio, animate]) => {
          const box = node.getBoundingClientRect()
          const limit = document.documentElement.scrollHeight - innerHeight
          const goal =
            scrollY + box.top + Math.min(box.height, innerHeight) / 2 - innerHeight * ratio
          const from = scrollY
          const to = Math.max(0, Math.min(limit, goal))
          if (Math.abs(to - from) < 60) return
          const time = animate ? Math.min(1100, 380 + Math.abs(to - from) * 0.45) : 0
          await new Promise((done) => {
            const start = performance.now()
            const step = (t) => {
              const k = time ? Math.min(1, (t - start) / time) : 1
              const eased = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2
              window.scrollTo({ top: from + (to - from) * eased, behavior: 'instant' })
              if (k < 1) requestAnimationFrame(step)
              else done()
            }
            requestAnimationFrame(step)
          })
        },
        [at, pace > 0],
      )
      await wait(120 * pace)
    },
    async mark(name, locator) {
      const box = await locator.boundingBox()
      if (box) log({ type: 'mark', name, ...box })
    },
    async tap(locator, { at, after = 500 } = {}) {
      await stage.show(locator, at)
      const box = await locator.boundingBox()
      log({ type: 'move', x: box.x + Math.min(box.width / 2, 150), y: box.y + box.height / 2 })
      await wait(420 * pace)
      log({ type: 'tap' })
      await locator.click({ position: { x: Math.min(box.width / 2, 150), y: box.height / 2 } })
      await wait(after * pace)
    },
    async type(locator, text, { delay = 42, after = 250 } = {}) {
      await stage.tap(locator, { after: 100 })
      if (pace) await locator.pressSequentially(text, { delay })
      else await locator.fill(text)
      await wait(after * pace)
    },
    async choose(locator, option) {
      await stage.show(locator)
      const box = await locator.boundingBox()
      log({ type: 'move', x: box.x + Math.min(box.width / 2, 150), y: box.y + box.height / 2 })
      await wait(380 * pace)
      log({ type: 'tap' })
      await locator.selectOption(option) // the native list belongs to the phone, not to the page
      await wait(350 * pace)
    },
    async scroll(pixels, ms = 1200) {
      const steps = pace ? Math.round(ms / 16) : 1
      for (let i = 0; i < steps; i++) {
        await page.mouse.wheel(0, pixels / steps)
        if (pace) await wait(8)
      }
      await wait(300 * pace)
    },
    async clip(name, action) {
      if (!film) return action()
      const folder = `${film}/${name}`
      rmSync(folder, { recursive: true, force: true })
      mkdirSync(folder, { recursive: true })
      clip = { folder, frames: [], events: [], start: null }
      await cdp.send('Page.startScreencast', {
        format: 'jpeg',
        quality: 88,
        maxWidth: 4000,
        maxHeight: 4000,
      })
      await wait(500)
      await action()
      await wait(700)
      await cdp.send('Page.stopScreencast')
      const done = clip
      const length = now()
      clip = null
      await encode(done, `${film}/${name}.mp4`, length)
      writeFileSync(
        `${film}/${name}.json`,
        JSON.stringify({
          name,
          seconds: length,
          width: device.width,
          height: device.height,
          events: done.events,
        }),
      )
      rmSync(folder, { recursive: true, force: true })
      console.log(`  grabado ${name}: ${length.toFixed(1)} s`)
    },
    /** Evidence at the three reviewed widths. */
    async shot(name) {
      if (!shots) return
      mkdirSync(shots, { recursive: true })
      for (const [width, height] of SHOTS) {
        await size(width, height, 1)
        const full = await page.evaluate(async () => {
          for (const image of document.images) image.loading = 'eager'
          await Promise.all([...document.images].map((i) => i.decode().catch(() => null)))
          window.scrollTo(0, 0)
          return document.documentElement.scrollHeight
        })
        await size(width, Math.max(height, Math.min(full, 5000)), 1)
        await wait(150)
        const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 82 })
        writeFileSync(`${shots}/${name}-${width}.webp`, Buffer.from(data, 'base64'))
      }
      await size(device.width, device.height)
      await wait(150)
    },
    close: () => browser.close(),
  }
  opened.push(page)
  return stage
}

/** Frames arrive only when the screen changes: hold each one for its real time, at 30 per second. */
async function encode({ folder, frames }, output, seconds) {
  const list = `${folder}/list.txt`
  const first = frames[0][0]
  frames.forEach(([t, file], i) => {
    const next = frames[i + 1]?.[0] ?? Math.max(t + 0.1, first + seconds)
    appendFileSync(list, `file '${file}'\nduration ${Math.max(0.001, next - t).toFixed(4)}\n`)
  })
  appendFileSync(list, `file '${frames.at(-1)[1]}'\n`)
  await new Promise((resolve, reject) => {
    const args = [
      '-y',
      '-v',
      'error',
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      list,
      '-vf',
      'fps=30,pad=ceil(iw/2)*2:ceil(ih/2)*2,format=yuv420p',
    ]
    args.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '13', '-g', '15', output)
    spawn('ffmpeg', args, { stdio: 'inherit' }).on('exit', (code) =>
      code ? reject(new Error(`ffmpeg ${code}`)) : resolve(),
    )
  })
}
