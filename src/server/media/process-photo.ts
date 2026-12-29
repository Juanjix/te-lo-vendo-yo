import 'server-only'
import sharp from 'sharp'
import { publicWidthsFor, WIDE_WIDTH } from '@/domain/inventory/public-media'
import { assessPhoto, differenceHash, type QualityFlag } from '@/domain/media/quality'

/**
 * Trusted image boundary. The file name and the browser's MIME type are ignored: the bytes are
 * fully decoded and re-encoded, so what gets stored is always a WebP produced here, without EXIF
 * (including GPS) and with its orientation applied.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024 // Vercel rejects request bodies over 4.5 MB
const MIN_WIDTH = 600
const MIN_HEIGHT = 400
const MAX_SIDE = 2400
const FORMATS = new Set(['jpeg', 'png', 'webp'])
const DECODE = { limitInputPixels: 60_000_000, failOn: 'error' } as const

export type ProcessedPhoto =
  | { readonly ok: true; readonly data: Buffer; readonly width: number; readonly height: number }
  | { readonly ok: false; readonly message: string }

export async function processPhoto(input: Buffer): Promise<ProcessedPhoto> {
  try {
    const meta = await sharp(input, DECODE).metadata()
    if (!meta.format || !FORMATS.has(meta.format) || (meta.pages ?? 1) > 1) {
      return { ok: false, message: 'El archivo no es una foto JPG, PNG o WebP.' }
    }
    const { data, info } = await sharp(input, DECODE)
      .rotate()
      .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 86 })
      .toBuffer({ resolveWithObject: true })
    if (
      Math.max(info.width, info.height) < MIN_WIDTH ||
      Math.min(info.width, info.height) < MIN_HEIGHT
    ) {
      return {
        ok: false,
        message: `La foto es muy chica (mínimo ${MIN_WIDTH} × ${MIN_HEIGHT} píxeles).`,
      }
    }
    return { ok: true, data, width: info.width, height: info.height }
  } catch {
    return {
      ok: false,
      message: 'No pudimos leer la foto: el archivo está dañado o no es una imagen.',
    }
  }
}

/** Decodes the master once: that is most of the cost, and Vercel gives one vCPU per publication. */
export async function publicVariants(master: Buffer): Promise<{ width: number; data: Buffer }[]> {
  const { data, info } = await sharp(master, DECODE)
    .resize({ width: WIDE_WIDTH, withoutEnlargement: true })
    .raw()
    .toBuffer({ resolveWithObject: true })
  const raw = { width: info.width, height: info.height, channels: info.channels }
  return Promise.all(
    publicWidthsFor(info.width).map(async (width) => ({
      width,
      data: await sharp(data, { raw })
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer(),
    })),
  )
}

export async function thumbnail(master: Buffer, width: 480 | 1200 = 480): Promise<Buffer> {
  return sharp(master, DECODE)
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 74 })
    .toBuffer()
}

/** Light, blur, size and similarity, on a small copy: a few milliseconds and no external service. */
export async function observePhoto(
  photo: { readonly data: Buffer; readonly width: number; readonly height: number },
  otherHashes: readonly (string | null)[],
): Promise<{ readonly hash: string; readonly flags: QualityFlag[] }> {
  const grey = () => sharp(photo.data, DECODE).greyscale()
  const [small, tiny] = await Promise.all([
    grey().resize({ width: 256, height: 256, fit: 'inside' }).raw().toBuffer({
      resolveWithObject: true,
    }),
    grey().resize({ width: 9, height: 8, fit: 'fill' }).raw().toBuffer(),
  ])
  const hash = differenceHash(tiny)
  return {
    hash,
    flags: assessPhoto({
      grey: { data: small.data, width: small.info.width, height: small.info.height },
      width: photo.width,
      height: photo.height,
      hash,
      otherHashes,
    }),
  }
}
