/** Public photo variants (framework-independent). Written only by the promotion step. */
/** Always prepared: a photo is public only with these three (database check, TLV05). */
export const PUBLIC_WIDTHS = [480, 960, 1600] as const
/** Optional, for wide screens and the expanded view: only when the master is wider than 1600. */
export const WIDE_WIDTH = 2400
export const PUBLIC_BUCKET = 'listing-media'

export const publicVariantPath = (assetId: string, mediaId: string, width: number) =>
  `${assetId}/${mediaId}/${width}.webp`

/** Widths to prepare for a master of this width: never an enlarged copy. */
export const publicWidthsFor = (masterWidth: number): readonly number[] =>
  masterWidth > PUBLIC_WIDTHS[PUBLIC_WIDTHS.length - 1]!
    ? [...PUBLIC_WIDTHS, WIDE_WIDTH]
    : PUBLIC_WIDTHS

/**
 * `maxWidth` is what the database recorded (asset_media.public_max_width): 2400 is offered only
 * when that file exists, so a photo prepared before the 2400 variant never points at a missing file.
 */
export function publicPhotoUrls(
  origin: string,
  publicPath: string,
  originalWidth: number,
  maxWidth: number | null = null,
) {
  const base = `${origin}/storage/v1/object/public/${PUBLIC_BUCKET}/${publicPath.replace(/[^/]+$/, '')}`
  const widths = maxWidth === WIDE_WIDTH ? [...PUBLIC_WIDTHS, WIDE_WIDTH] : PUBLIC_WIDTHS
  const seen = new Set<number>()
  const srcSet = widths
    .flatMap((width) => {
      const real = Math.min(width, originalWidth) // variants are never enlarged
      if (seen.has(real)) return []
      seen.add(real)
      return [`${base}${width}.webp ${real}w`]
    })
    .join(', ')
  const largest = widths[widths.length - 1]!
  return { src: `${base}960.webp`, large: `${base}${largest}.webp`, srcSet }
}
