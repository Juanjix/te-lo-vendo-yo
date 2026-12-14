/* eslint-disable @next/next/no-img-element -- Deliberate: next/image adds an inline `style` attribute
   that a strict CSP (style-src without 'unsafe-inline') blocks. Prototype media are small SVGs that do not
   need optimisation. Revisit with real photographs (image CDN + srcset) in RFC-005. */
import { cx } from './cx'

export function Picture({
  src,
  alt,
  width,
  height,
  priority = false,
  className,
}: {
  src: string
  alt: string
  width: number
  height: number
  priority?: boolean
  className?: string
}) {
  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      className={cx('block h-auto w-full', className)}
    />
  )
}
