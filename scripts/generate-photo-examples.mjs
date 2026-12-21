/**
 * Framing examples of the photo guide, cut from our own renders (public/prototype-media).
 *   node scripts/generate-photo-examples.mjs
 * Mirrored where the plan places the camera on the left side of the asset.
 */
import { readdirSync } from 'node:fs'
import sharp from 'sharp'

const MEDIA = 'public/prototype-media'
const truck = (n) => `${MEDIA}/vehicle/desktop/frame-${String(n).padStart(4, '0')}.webp`
const home = `${MEDIA}/home/desktop`
const EXAMPLES = [
  ['vehicle-front-34', truck(0), { left: 0.1, top: 0.05, width: 0.86, mirror: true }],
  ['vehicle-right', truck(10), { left: 0.05, top: 0.05, width: 0.86 }],
  ['vehicle-left', truck(10), { left: 0.05, top: 0.05, width: 0.86, mirror: true }],
  ['vehicle-rear-34', truck(23), { left: 0, top: 0.05, width: 0.86 }],
  [
    'machinery-overall-34',
    `${home}/${readdirSync(home).sort()[0]}`,
    { left: 0.19, top: 0.26, width: 0.78, mirror: true },
  ],
  [
    'machinery-side',
    `${MEDIA}/home/final-desktop.webp`,
    { left: 0.19, top: 0.3, width: 0.7, mirror: true },
  ],
]
for (const [name, file, crop] of EXAMPLES) {
  const { width, height } = await sharp(file).metadata()
  const w = Math.round(crop.width * width)
  const cut = await sharp(file)
    .extract({
      left: Math.round(crop.left * width),
      top: Math.round(crop.top * height),
      width: w,
      height: Math.min(Math.round((w * 10) / 16), height - Math.round(crop.top * height)),
    })
    .toBuffer()
  await sharp(crop.mirror ? await sharp(cut).flop().toBuffer() : cut)
    .resize(800, 500)
    .linear(1.35, 8)
    .webp({ quality: 80 })
    .toFile(`${MEDIA}/slots/ejemplo-${name}.webp`)
}
