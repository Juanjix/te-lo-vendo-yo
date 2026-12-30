/**
 * Copies the milestone-2 renders (docs/design/rendering-pipeline-guide.md §3 bis) into public/.
 *   node scripts/install-home-renders.mjs <render-dir>
 * <render-dir> holds desktop/, mobile/, vehicle-wide/ and vehicle-mobile/ as the render scripts
 * wrote them. The 1280 × 720 sets are the 2560 renders reduced, never rendered apart; posters are
 * frames of the same sets, so the first paint and the sequence never differ.
 */
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

const from = process.argv[2]
if (!from) throw new Error('Uso: node scripts/install-home-renders.mjs <carpeta-de-renders>')
const to = 'public/prototype-media'
const QUALITY = 72
const DESKTOP = { width: 1280, height: 720 }

const hash = async (file) =>
  createHash('sha256')
    .update(await readFile(file))
    .digest('hex')
    .slice(0, 16)

const reduce = (src, dest) =>
  sharp(src)
    .resize(DESKTOP.width, DESKTOP.height, { kernel: 'lanczos3' })
    .webp({ quality: QUALITY, effort: 6 })
    .toFile(dest)

/** Writes `dest` from `src` (copied, or reduced to 1280) and its manifest with real sizes. */
async function installSet(src, dest, { reduced = false } = {}) {
  const manifest = JSON.parse(await readFile(join(from, src, 'manifest.json'), 'utf8'))
  const out = join(to, dest)
  await rm(out, { recursive: true, force: true })
  await mkdir(out, { recursive: true })
  for (const frame of manifest.frames) {
    const target = join(out, frame.file)
    if (reduced) await reduce(join(from, src, frame.file), target)
    else await copyFile(join(from, src, frame.file), target)
    const { size } = await stat(target)
    frame.bytes = size
    frame.sha256 = await hash(target)
  }
  if (reduced) Object.assign(manifest, DESKTOP, { reducedFrom: `${src} (2560 × 1440)` })
  await writeFile(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 1)}\n`)
  const files = (await readdir(out)).filter((f) => f.startsWith('frame-'))
  console.log(`${dest}: ${files.length} cuadros`)
}

await installSet('desktop', 'home/wide')
await installSet('desktop', 'home/desktop', { reduced: true })
await installSet('mobile', 'home/mobile')
await installSet('vehicle-wide', 'vehicle/wide')
await installSet('vehicle-wide', 'vehicle/desktop', { reduced: true })
await installSet('vehicle-mobile', 'vehicle/mobile')

// Posters: the home ones come from the render; the vehicle ones are the frames the page opens on.
await copyFile(join(from, 'desktop/poster.webp'), join(to, 'home/poster-wide.webp'))
await reduce(join(from, 'desktop/poster.webp'), join(to, 'home/poster-desktop.webp'))
await reduce(join(from, 'desktop/final.webp'), join(to, 'home/final-desktop.webp'))
await copyFile(join(from, 'mobile/poster.webp'), join(to, 'home/poster-mobile.webp'))
await copyFile(join(from, 'vehicle-wide/frame-0012.webp'), join(to, 'vehicle/poster-wide.webp'))
await copyFile(join(to, 'vehicle/desktop/frame-0012.webp'), join(to, 'vehicle/poster-desktop.webp'))
await copyFile(join(from, 'vehicle-mobile/frame-0006.webp'), join(to, 'vehicle/poster-mobile.webp'))
console.log('Pósteres listos.')
