/**
 * Photos of the showcase dataset, prepared outside Git (Addendum 02).
 *
 *   node scripts/demo/showcase/fetch-media.mjs [--out .demo-media/showcase]
 *
 * Reads scripts/demo/dataset/media-manifest.json: every photo is a licensed Wikimedia Commons file,
 * downloaded once at 1920 px. Then, on this computer: the privacy crop and blurs the manifest lists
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
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': UA } })
    if (response.ok) return Buffer.from(await response.arrayBuffer())
    await sleep(8000 * (attempt + 1))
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

const manifest = load('media-manifest')
let made = 0
for (const photo of manifest.photos) {
  const file = `${out}/${photo.id}.jpg`
  if (existsSync(file)) continue
  // Originals are kept once in .demo-media/originals: a second preparation downloads nothing.
  const cached = `${originals}/${photo.id}.jpg`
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
  for (const region of photo.blur ?? []) {
    const r = box(region, width, height)
    const patch = await sharp(buffer)
      .extract(r)
      .blur(Math.max(12, r.width / 6))
      .toBuffer()
    buffer = await sharp(buffer)
      .composite([{ input: patch, left: r.left, top: r.top }])
      .toBuffer()
  }
  // No withMetadata(): sharp writes no EXIF, GPS, XMP or IPTC.
  const result = await sharp(buffer)
    .resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 86, mozjpeg: true })
    .toBuffer()
  writeFileSync(file, result)
  made++
  console.log(`· ${photo.id} (${Math.round(result.length / 1024)} KB)`)
  if (fetched) await sleep(2500)
}
const digest = createHash('sha1').update(JSON.stringify(manifest.photos)).digest('hex').slice(0, 8)
console.log(`Listo: ${made} fotos nuevas en ${out} (manifiesto ${digest}).`)
