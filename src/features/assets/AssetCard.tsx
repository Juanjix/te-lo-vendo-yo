import Link from 'next/link'
import { Picture } from '@/ui/Picture'
import { AssetStatus } from './AssetStatus'
import { formatPrice, formatUsage } from './format'
import type { AssetPreview } from './types'

export function AssetCard({ asset, href }: { asset: AssetPreview; href: string }) {
  const cover = asset.media[0]
  const usage = formatUsage(asset.usage)
  return (
    <article className="group border-ink bg-paper-raised relative flex flex-col border-2">
      {asset.isExample ? (
        <p className="bg-ink text-paper absolute top-0 left-0 z-10 px-2 py-1 font-mono text-xs tracking-label uppercase">
          Ejemplo · no es inventario real
        </p>
      ) : null}
      {cover ? (
        <Picture src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} />
      ) : null}
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-ink-muted font-mono text-xs">{asset.referenceCode}</p>
          <AssetStatus availability={asset.availability} kind={asset.kind} />
        </div>
        <h3 className="text-xl">
          <Link href={href} className="after:absolute after:inset-0 hover:underline">
            {asset.title}
          </Link>
        </h3>
        <p className="text-ink-muted text-sm">
          {asset.brand} · {asset.model} · {asset.year}
        </p>
        <dl className="border-line mt-auto grid grid-cols-2 gap-x-4 gap-y-1 border-t pt-3 text-sm">
          <dt className="text-ink-muted">{usage.label}</dt>
          <dd className="tabular text-right font-semibold">{usage.value}</dd>
          <dt className="text-ink-muted">Ubicación</dt>
          <dd className="text-right font-semibold">{asset.location.city}</dd>
        </dl>
        <p className="tabular text-xl font-black">{formatPrice(asset.priceCop)}</p>
      </div>
    </article>
  )
}
