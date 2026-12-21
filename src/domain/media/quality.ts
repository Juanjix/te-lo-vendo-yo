/**
 * Automatic observations about a photo (framework-independent, deterministic).
 * They help the owner take a better photo. They are advice: they never reject a photo, and they say
 * nothing about the mechanical state of the asset.
 *
 * Input: a small greyscale version of the photo (the server produces it with sharp).
 */
export const QUALITY_FLAGS = ['dark', 'bright', 'blurry', 'small', 'duplicate'] as const
export type QualityFlag = (typeof QUALITY_FLAGS)[number]

export const QUALITY_ADVICE: Readonly<Record<QualityFlag, string>> = {
  dark: 'Se ve oscura. Si podés, repetila con luz de día o girá para que el sol quede detrás tuyo.',
  bright: 'Tiene demasiada luz y se pierden detalles. Probá a la sombra o a otra hora.',
  blurry: 'Parece movida o desenfocada. Apoyá los codos y esperá a que enfoque antes de tomarla.',
  small: 'Tiene poca resolución. Si la reenviaron por un chat, buscá la foto original.',
  duplicate:
    'Se parece mucho a otra foto que ya subiste. Fijate que muestre lo que pide este paso.',
}
export const QUALITY_LABELS: Readonly<Record<QualityFlag, string>> = {
  dark: 'oscura',
  bright: 'muy clara',
  blurry: 'posiblemente movida',
  small: 'poca resolución',
  duplicate: 'parecida a otra',
}

export interface GreyImage {
  readonly data: ArrayLike<number>
  readonly width: number
  readonly height: number
}

export const RECOMMENDED_WIDTH = 1200
export const RECOMMENDED_HEIGHT = 800
/** Thresholds chosen with synthetic images and kept permissive: a false alarm annoys the owner. */
const DARK_MEAN = 55
const BRIGHT_MEAN = 215
const CLIPPED = 0.45
const BLUR_VARIANCE = 18
const DUPLICATE_BITS = 5

export function isDark({ data }: GreyImage): boolean {
  return mean(data) < DARK_MEAN
}

export function isBright({ data }: GreyImage): boolean {
  let clipped = 0
  for (let i = 0; i < data.length; i++) if (data[i]! >= 250) clipped++
  return mean(data) > BRIGHT_MEAN && clipped / data.length > CLIPPED
}

function mean(data: ArrayLike<number>): number {
  let sum = 0
  for (let i = 0; i < data.length; i++) sum += data[i]!
  return data.length ? sum / data.length : 0
}

/** Variance of the Laplacian: sharp edges give high values, a moved or unfocused photo low ones. */
export function sharpness({ data, width, height }: GreyImage): number {
  let sum = 0
  let squares = 0
  let count = 0
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x
      const value = 4 * data[i]! - data[i - 1]! - data[i + 1]! - data[i - width]! - data[i + width]!
      sum += value
      squares += value * value
      count++
    }
  if (!count) return 0
  const average = sum / count
  return squares / count - average * average
}

/** 64-bit difference hash of a 9 × 8 greyscale image, as 16 hexadecimal digits. */
export function differenceHash(data: ArrayLike<number>): string {
  if (data.length !== 72) throw new Error('differenceHash needs a 9 × 8 image')
  let hash = ''
  for (let row = 0; row < 8; row++) {
    let byte = 0
    for (let x = 0; x < 8; x++) {
      const i = row * 9 + x
      byte = (byte << 1) | (data[i]! > data[i + 1]! ? 1 : 0)
    }
    hash += byte.toString(16).padStart(2, '0')
  }
  return hash
}

export function hashDistance(a: string, b: string): number {
  let bits = 0
  for (let i = 0; i < 16; i++) {
    let diff = parseInt(a[i] ?? '0', 16) ^ parseInt(b[i] ?? '0', 16)
    while (diff) {
      bits += diff & 1
      diff >>= 1
    }
  }
  return bits
}

export function isDuplicate(hash: string, others: readonly (string | null)[]): boolean {
  // Flat images (a wall, a test colour) all hash to zeros: they say nothing about similarity.
  if (/^(0+|f+)$/.test(hash)) return others.includes(hash)
  return others.some((other) => other != null && hashDistance(hash, other) <= DUPLICATE_BITS)
}

export function assessPhoto(input: {
  readonly grey: GreyImage
  readonly width: number
  readonly height: number
  readonly hash: string
  readonly otherHashes: readonly (string | null)[]
}): QualityFlag[] {
  const flags: QualityFlag[] = []
  const long = Math.max(input.width, input.height)
  const short = Math.min(input.width, input.height)
  if (isDark(input.grey)) flags.push('dark')
  else if (isBright(input.grey)) flags.push('bright')
  // A dark photo has no visible edges: calling it blurry too would be a guess.
  if (!flags.includes('dark') && sharpness(input.grey) < BLUR_VARIANCE) flags.push('blurry')
  if (long < RECOMMENDED_WIDTH || short < RECOMMENDED_HEIGHT) flags.push('small')
  if (isDuplicate(input.hash, input.otherHashes)) flags.push('duplicate')
  return flags
}

export function toQualityFlags(values: readonly string[] | null | undefined): QualityFlag[] {
  return (values ?? []).filter((v): v is QualityFlag =>
    (QUALITY_FLAGS as readonly string[]).includes(v),
  )
}
