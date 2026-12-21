import Link from 'next/link'
import { Picture } from '@/ui/Picture'
import { AssetStatus } from './AssetStatus'
import { formatPrice, formatUsage } from './format'
import type { AssetPreview } from './types'

/** Image-first card: the photograph carries the card; text is short and scannable. */
export function AssetCard({
  asset,
  href,
  sizes = '(min-width: 1024px) 33vw, 100vw',
}: {
  asset: AssetPreview
  href: string
  sizes?: string
}) {
  const cover = asset.media[0]
  const usage = formatUsage(asset.usage)
  return (
    <article className="group relative flex flex-col">
      <div className="bg-night-raised relative aspect-[4/3] overflow-hidden">
        {cover ? (
          <Picture
            src={cover.src}
            srcSet={cover.srcSet}
            alt={cover.alt}
            width={cover.width}
            height={cover.height}
            sizes={sizes}
            className="transition-standard text-on-night h-full w-full object-cover group-hover:scale-[1.02]"
          />
        ) : (
          <p className="text-on-night-muted grid h-full place-items-center text-sm">
            Fotos en preparación
          </p>
        )}
        {asset.isExample ? (
          <p className="bg-paper-raised text-ink absolute top-3 left-3 px-2.5 py-1 text-xs font-semibold">
            Ficha de ejemplo
          </p>
        ) : null}
        <div className="absolute top-3 right-3">
          <AssetStatus availability={asset.availability} kind={asset.kind} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5 pt-4">
        <h3 className="text-xl">
          <Link href={href} className="after:absolute after:inset-0 group-hover:underline">
            {asset.title}
          </Link>
        </h3>
        <p className="text-ink-muted text-sm">
          {asset.year} · {usage.value} · {asset.location.city}
        </p>
        <p className="tabular pt-1 text-lg font-bold">{formatPrice(asset.priceCop)}</p>
      </div>
    </article>
  )
}
