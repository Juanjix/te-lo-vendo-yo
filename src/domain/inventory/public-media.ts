/** Public photo variants (framework-independent). Written only by the promotion step. */
export const PUBLIC_WIDTHS = [480, 960, 1600] as const
export const PUBLIC_BUCKET = 'listing-media'

export const publicVariantPath = (assetId: string, mediaId: string, width: number) =>
  `${assetId}/${mediaId}/${width}.webp`

export function publicPhotoUrls(origin: string, publicPath: string, originalWidth: number) {
  const base = `${origin}/storage/v1/object/public/${PUBLIC_BUCKET}/${publicPath.replace(/[^/]+$/, '')}`
  const seen = new Set<number>()
  const srcSet = PUBLIC_WIDTHS.flatMap((width) => {
    const real = Math.min(width, originalWidth) // variants are never enlarged
    if (seen.has(real)) return []
    seen.add(real)
    return [`${base}${width}.webp ${real}w`]
  }).join(', ')
  return { src: `${base}960.webp`, large: `${base}1600.webp`, srcSet }
}
