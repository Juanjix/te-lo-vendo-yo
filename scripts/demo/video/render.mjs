/**
 * Edits the real recordings into the four videos (docs/operations/demo-guide.md).
 *
 *   node scripts/demo/video/render.mjs <film> <output> <video> [--stills 1.5,8,20]
 *   video: vender | comprar | administrar | business-experience
 */
import { spawn, spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { chromium } from '@playwright/test'
import { compose } from './music.mjs'
import { STORYBOARDS } from './storyboards.mjs'
import { buildTimeline, cues, FPS, frameAt } from './timeline.mjs'

const [film, output, name, flag, times] = process.argv.slice(2)
const board = STORYBOARDS[name]
if (!board) throw new Error(`Videos: ${Object.keys(STORYBOARDS).join(', ')}`)
mkdirSync(output, { recursive: true })
const timeline = buildTimeline(board, film)
const [w, h] = timeline.size

const images = new Map()
const here = new URL('.', import.meta.url)
const server = createServer((request, response) => {
  const path = request.url.split('?')[0]
  if (path === '/font.woff2')
    response.end(readFileSync(new URL('../../../app/fonts/archivo-variable-latin.woff2', here)))
  else if (path === '/')
    response.setHeader('content-type', 'text/html').end(readFileSync(new URL('stage.html', here)))
  else response.setHeader('content-type', 'image/jpeg').end(images.get(path))
})
await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
    : {},
)
const page = await browser.newPage({ viewport: { width: w, height: h } })
await page.goto(`http://127.0.0.1:${server.address().port}/`)
await page.evaluate((s) => window.setup(s), { w, h })
const cdp = await page.context().newCDPSession(page)

const pick = (s) => ['-ss', String(s.from), '-to', String(s.to), '-i', `${film}/${s.clip}.mp4`]
const filter = (s) => `setpts=PTS/${s.speed},fps=${FPS}`
/** One JPEG of a scene, for stills and for the frozen side of a transition. */
const grab = (s, local) => {
  const t = Math.max(s.from, Math.min(s.to - 0.07, s.from + (local / FPS) * s.speed))
  return spawnSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-ss',
      String(t),
      '-i',
      `${film}/${s.clip}.mp4`,
      '-frames:v',
      '1',
      '-q:v',
      '2',
      '-f',
      'mjpeg',
      '-',
    ],
    { maxBuffer: 1 << 26 },
  ).stdout
}
async function* framesOf(s) {
  const child = spawn(
    'ffmpeg',
    ['-v', 'error', ...pick(s), '-vf', filter(s), '-q:v', '2', '-f', 'mjpeg', '-'],
    { stdio: ['ignore', 'pipe', 'ignore'] },
  )
  let buffer = Buffer.alloc(0)
  try {
    for await (const chunk of child.stdout) {
      buffer = Buffer.concat([buffer, chunk])
      let end
      while ((end = buffer.indexOf(Buffer.from([0xff, 0xd9]))) >= 0) {
        yield buffer.subarray(0, end + 2)
        buffer = buffer.subarray(end + 2)
      }
    }
  } finally {
    child.kill() // a scene may end before its recording does
  }
}
let serial = 0
const put = async (id, jpeg) => {
  const key = `/${id}-${serial++}.jpg`
  images.set(key, jpeg)
  await page.evaluate(([i, k]) => window.load(i, k), [id, key])
  images.delete(key)
}
const paint = async (state) => {
  await page.evaluate((f) => window.draw(f), state)
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 95 })
  return Buffer.from(data, 'base64')
}
const still = async (index) => {
  const { scene, state, local } = frameAt(timeline, index)
  if (scene.clip) {
    await put('in', grab(scene, local))
    if (state.push < 1) await put('out', grab(scene.prev, 1e6))
  }
  return paint(state)
}

if (flag === '--stills') {
  for (const t of times.split(','))
    writeFileSync(
      `${output}/${name}-${Number(t).toFixed(1).padStart(5, '0')}.jpg`,
      await still(Math.round(t * FPS)),
    )
  console.log(`${name}: ${timeline.seconds.toFixed(1)} s`)
  timeline.scenes.forEach((s) =>
    console.log(
      `  ${s.start.toFixed(1).padStart(6)}  ${s.clip ?? 'logo'} ×${(s.speed ?? 1).toFixed(2)}`,
    ),
  )
} else {
  const sound = `${output}/${name}.wav`
  writeFileSync(sound, compose(timeline.seconds, cues(timeline), board.music))
  const poster = await still(Math.round(board.poster * FPS))
  writeFileSync(`${output}/${name}.jpg`, poster)
  const args = [
    '-y',
    '-v',
    'error',
    '-f',
    'image2pipe',
    '-framerate',
    String(FPS),
    '-c:v',
    'mjpeg',
    '-i',
    '-',
    '-i',
    sound,
  ]
  args.push(
    '-vf',
    'scale=in_range=full:out_range=limited:out_color_matrix=bt709,format=yuv420p',
    '-c:v',
    'libx264',
    '-preset',
    'medium',
    '-crf',
    '19',
  )
  args.push(
    '-colorspace',
    'bt709',
    '-color_primaries',
    'bt709',
    '-color_trc',
    'bt709',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    '-shortest',
    `${output}/${name}.mp4`,
  )
  const encoder = spawn('ffmpeg', args, { stdio: ['pipe', 'inherit', 'inherit'] })
  const finished = new Promise((ok, fail) =>
    encoder.on('exit', (c) => (c ? fail(new Error(`ffmpeg ${c}`)) : ok())),
  )
  const write = (data) =>
    encoder.stdin.write(data) || new Promise((ok) => encoder.stdin.once('drain', ok))
  let current = null
  let source = null
  let last = null
  const began = Date.now()
  for (let i = 0; i < timeline.frames; i++) {
    const { scene, state } = frameAt(timeline, i)
    if (scene !== current) {
      if (scene.clip && last && state.push < 1) await put('out', last)
      await source?.return()
      current = scene
      source = scene.clip ? framesOf(scene) : null
    }
    if (source) {
      const { value, done } = await source.next()
      if (value) await put('in', (last = value))
      if (done) source = null // hold the last frame until the scene ends
    }
    const picture = await paint(state)
    await write(i === 0 ? poster : picture)
    if (i % 300 === 299)
      console.log(
        `${name} ${i + 1}/${timeline.frames} · ${((Date.now() - began) / (i + 1)).toFixed(0)} ms/cuadro`,
      )
  }
  await source?.return()
  encoder.stdin.end()
  await finished
  console.log(`${name}: ${timeline.seconds.toFixed(1)} s`)
}
await browser.close()
server.close()
