/**
 * Photos of the showcase dataset, prepared outside Git (Addendum 02).
 *
 *   node scripts/demo/showcase/fetch-media.mjs [--out .demo-media/showcase]
 *
 * Reads scripts/demo/dataset/media-manifest.json: every photo is a licensed Wikimedia Commons file,
 * downloaded once at 2560 px (or its original size, if smaller). Then, on this computer: the privacy crop and blurs the manifest lists
 * (plates, faces, serial plates), and a re-encode that keeps no EXIF, GPS or other metadata. The app
 * re-encodes again to WebP when the photo is uploaded. Nothing here is stored in Git.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { load } from './lib.mjs'

const args = process.argv.slice(2)
const out = args.includes('--out') ? args[args.indexOf('--out') + 1] : '.demo-media/showcase'
const UA = 'tlv-demo-dataset/1.0 (prepares a local demo dataset; respects Commons rate limits)'
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const originals = '.demo-media/originals'
mkdirSync(out, { recursive: true })
mkdirSync(originals, { recursive: true })

async function download(url) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': UA } })
    if (response.ok) return Buffer.from(await response.arrayBuffer())
    await sleep(30000 * (attempt + 1)) // 429 from Commons: back off
  }
  throw new Error(`No se pudo descargar ${url}`)
}

/** Region in fractions of the image (0 to 1) to pixels. */
const box = (r, w, h) => ({
  left: Math.round(r.left * w),
  top: Math.round(r.top * h),
  width: Math.max(1, Math.round(r.width * w)),
  height: Math.max(1, Math.round(r.height * h)),
})

/**
 * Blurs one region with a soft edge. The region itself is covered completely (mask at 99.9 % or
 * more), with the same strength as before; only a margin OUTSIDE it fades into the photo, so no
 * hard rectangle shows and nothing that was hidden becomes legible.
 */
async function softBlur(buffer, region, width, height) {
  const r = box(region, width, height)
  const pad = Math.min(80, Math.max(10, Math.round(Math.min(r.width, r.height) * 0.45)))
  const left = Math.max(0, r.left - pad)
  const top = Math.max(0, r.top - pad)
  const e = {
    left,
    top,
    width: Math.min(width, r.left + r.width + pad) - left,
    height: Math.min(height, r.top + r.height + pad) - top,
  }
  const patch = await sharp(buffer)
    .extract(e)
    .blur(Math.max(12, r.width / 6))
    .removeAlpha()
    .toBuffer()
  // Opaque shape 0.6 pad larger than the region, blurred with sigma pad / 5: three sigmas of
  // margin inside the shape keep the region fully covered; it fades out before the margin ends.
  const grow = Math.round(pad * 0.6)
  const shape = {
    x: r.left - e.left - grow,
    y: r.top - e.top - grow,
    w: r.width + 2 * grow,
    h: r.height + 2 * grow,
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${e.width}" height="${e.height}">
    <rect width="100%" height="100%" fill="#000"/>
    <rect x="${shape.x}" y="${shape.y}" width="${shape.w}" height="${shape.h}" fill="#fff"/>
  </svg>`
  const mask = await sharp(Buffer.from(svg))
    .blur(Math.max(0.5, pad / 5))
    .extractChannel(0)
    .toBuffer()
  const soft = await sharp(patch).joinChannel(mask).png().toBuffer()
  return sharp(buffer)
    .composite([{ input: soft, left: e.left, top: e.top }])
    .toBuffer()
}

const manifest = load('media-manifest')
const hash = (value) => createHash('sha1').update(value).digest('hex').slice(0, 10)
// What each prepared file was made from: a changed source, crop or blur prepares it again.
const keysFile = `${out}/.keys.json`
const keys = existsSync(keysFile) ? JSON.parse(readFileSync(keysFile, 'utf8')) : {}
let made = 0
for (const photo of manifest.photos) {
  const file = `${out}/${photo.id}.jpg`
  const key = hash(JSON.stringify([photo.download, photo.crop ?? null, photo.blur ?? []]))
  if (existsSync(file) && keys[photo.id] === key) continue
  // Originals are kept once per source URL in .demo-media/originals: preparing again downloads nothing.
  const cached = `${originals}/${photo.id}-${hash(photo.download)}.jpg`
  const fetched = !existsSync(cached)
  const original = fetched ? await download(photo.download) : readFileSync(cached)
  if (fetched) writeFileSync(cached, original)
  let buffer = await sharp(original).rotate().toBuffer()
  if (photo.crop) {
    const { width, height } = await sharp(buffer).metadata()
    buffer = await sharp(buffer)
      .extract(box(photo.crop, width, height))
      .toBuffer()
  }
  const { width, height } = await sharp(buffer).metadata()
  for (const region of photo.blur ?? []) buffer = await softBlur(buffer, region, width, height)
  // No withMetadata(): sharp writes no EXIF, GPS, XMP or IPTC.
  const result = await sharp(buffer)
    .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer()
  writeFileSync(file, result)
  keys[photo.id] = key
  writeFileSync(keysFile, JSON.stringify(keys, null, 2))
  made++
  console.log(`· ${photo.id} (${Math.round(result.length / 1024)} KB)`)
  if (fetched) await sleep(5000)
}
const digest = createHash('sha1').update(JSON.stringify(manifest.photos)).digest('hex').slice(0, 8)
console.log(`Listo: ${made} fotos nuevas en ${out} (manifiesto ${digest}).`)
