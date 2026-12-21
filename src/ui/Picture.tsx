/* eslint-disable @next/next/no-img-element -- Deliberate (RFC-002 CSP spike, reassessed in RFC-002.1):
   next/image emits inline `style` attributes that the strict CSP blocks unless their exact hashes are
   allowed through style-src-attr 'unsafe-hashes'. Until RFC-005 decides the image service, this
   component keeps the same contract next/image would need: explicit dimensions, srcset/sizes,
   priority and lazy loading. See docs/design/homepage-redesign.md §Imágenes. */
import { cx } from './cx'

export interface ImageSource {
  /** Builds the URL for a given width. Identity for static SVG placeholders; Supabase/Netlify transforms later. */
  readonly loader?: (src: string, width: number) => string
  readonly widths?: readonly number[]
}

export function Picture({
  src,
  alt,
  width,
  height,
  priority = false,
  sizes,
  source,
  srcSet: providedSrcSet,
  onError,
  className,
}: {
  src: string
  alt: string
  /** Intrinsic dimensions: reserve space and prevent layout shift (CLS). */
  width: number
  height: number
  priority?: boolean
  /** Required whenever `source.widths` is set, e.g. "(min-width: 1024px) 60vw, 100vw". */
  sizes?: string
  source?: ImageSource
  /** Ready-made srcset (serialisable, unlike `source`). */
  srcSet?: string
  onError?: () => void
  className?: string
}) {
  const srcSet =
    providedSrcSet ??
    (source?.loader && source.widths?.length
      ? source.widths.map((w) => `${source.loader!(src, w)} ${w}w`).join(', ')
      : undefined)
  return (
    <img
      src={src}
      srcSet={srcSet}
      sizes={srcSet ? (sizes ?? '100vw') : undefined}
      alt={alt}
      width={width}
      height={height}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      onError={onError}
      className={cx('block h-auto w-full', className)}
    />
  )
}
