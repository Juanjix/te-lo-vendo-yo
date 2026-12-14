/**
 * Media URL allow-listing ported from V5 `validadores.js → mediaUrl()`.
 * Only two shapes are accepted:
 *  1. Own media paths: "media/a/b.jpg" or "/media/a.mp4" (letters, digits, _ and - only).
 *  2. https URLs whose host is explicitly allow-listed (no credentials, no "..", no "//", no query).
 * Everything else (javascript:, data:, http:, protocol-relative, SVG, traversal) returns null.
 */
export type MediaKind = 'image' | 'video'

const IMAGE_EXT = /\.(jpe?g|png|webp|avif)$/i
const VIDEO_EXT = /\.(mp4|webm)$/i
const OWN_MEDIA_PATH = /^\/?media\/[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*\.[A-Za-z0-9]{3,4}$/
const HTTPS_URL = /^https:\/\/([a-z0-9-]+(\.[a-z0-9-]+)+)(:443)?(\/[^\s?#@\\]*)$/i
const MAX_URL_LENGTH = 400

export function normalizeMediaUrl(
  url: unknown,
  kind: MediaKind,
  allowedHosts: readonly string[] = [],
): string | null {
  if (typeof url !== 'string' || url === '' || url.length > MAX_URL_LENGTH) return null
  const extension = kind === 'video' ? VIDEO_EXT : IMAGE_EXT
  const withoutQuery = url.split('?')[0] ?? ''
  if (!extension.test(withoutQuery) || (url.includes('?') && kind === 'video')) return null

  if (OWN_MEDIA_PATH.test(url)) return `/${url.replace(/^\//, '')}`

  const match = HTTPS_URL.exec(url)
  const host = match?.[1]?.toLowerCase()
  const path = match?.[4]
  if (!host || !path || path.includes('..') || path.includes('//')) return null
  const allowed = allowedHosts.some((candidate) => String(candidate).toLowerCase() === host)
  return allowed ? `https://${host}${path}` : null
}
