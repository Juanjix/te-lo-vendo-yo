import Link from 'next/link'
import { Picture } from '@/ui/Picture'
import { AssetStatus } from './AssetStatus'
import { formatCop } from '@/domain/validation/money'
import { formatUsage } from './format'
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
  const facts = [
    ['Año', asset.year == null ? 'Sin completar' : String(asset.year)],
    [asset.usage.kind === 'hours' ? 'Horas' : 'Kilómetros', usage.value],
    ['Ciudad', asset.location.city],
  ] as const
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
        {asset.media.length > 1 ? (
          <p className="bg-night/80 text-on-night tabular absolute bottom-3 left-3 px-2 py-0.5 font-mono text-xs">
            {asset.media.length} fotos
          </p>
        ) : null}
      </div>
      <div className="flex flex-col gap-3 pt-4">
        <h3 className="text-xl">
          <Link href={href} className="after:absolute after:inset-0 group-hover:underline">
            {asset.title}
          </Link>
        </h3>
        <dl className="border-line grid grid-cols-3 border-y text-sm">
          {facts.map(([label, value]) => (
            <div
              key={label}
              className="border-line flex min-w-0 flex-col gap-0.5 border-r py-2 pr-2 last:border-r-0 [&:not(:first-child)]:pl-3"
            >
              <dt className="text-ink-muted text-xs">{label}</dt>
              <dd className="tabular font-semibold break-words hyphens-auto">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="tabular text-xl font-black">
          {asset.priceCop == null ? (
            <span className="text-lg font-bold">Precio a consultar</span>
          ) : (
            <>
              $ {formatCop(asset.priceCop)} <span className="text-sm font-bold">COP</span>
            </>
          )}
        </p>
      </div>
    </article>
  )
}
