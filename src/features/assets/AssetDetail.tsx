import type { ReactNode } from 'react'
import { AssetStatus } from './AssetStatus'
import { formatCop } from '@/domain/validation/money'
import { formatUsage } from './format'
import { ImageGallery } from './ImageGallery'
import { SpecList } from './SpecList'
import type { AssetPreview } from './types'

/**
 * Shared asset detail body (RFC-002.1). Used by the public detail prototype AND by the Smart Listing
 * preview, so owners see exactly what buyers will see. `aside` receives the commercial panel.
 */
export function AssetDetail({
  asset,
  badge,
  aside,
  sectionAction,
  showStatus = true,
  titleAs: Title = 'h1',
}: {
  /** The Smart Listing preview lives inside a page that already has an h1. */
  titleAs?: 'h1' | 'h2'
  asset: AssetPreview
  /** Drafts have no market availability yet. */
  showStatus?: boolean
  /** Label shown above the title, e.g. "Ficha de ejemplo" or "Borrador: todavía no es público". */
  badge: ReactNode
  aside: ReactNode
  /** Optional per-section action (Smart Listing preview: "Editar"). */
  sectionAction?: (section: 'identity' | 'photos' | 'condition' | 'specs' | 'price') => ReactNode
}) {
  const usage = formatUsage(asset.usage)
  const facts = [
    ['Año', asset.year == null ? 'Sin completar' : String(asset.year)],
    [usage.label, usage.value],
    ['Ubicación', `${asset.location.city}, ${asset.location.department}`],
  ] as const

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {badge}
          {showStatus ? <AssetStatus availability={asset.availability} kind={asset.kind} /> : null}
          <span className="text-ink-muted font-mono text-xs">Ref. {asset.referenceCode}</span>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-2">
            <Title className="text-3xl measure-heading" data-testid="asset-title">
              {asset.title}
            </Title>
            <p className="text-ink-muted text-lg" data-testid="asset-brand">
              {asset.brand} {asset.model}
              {asset.year == null ? null : ` · ${asset.year}`}
            </p>
          </div>
          {sectionAction?.('identity')}
        </div>
        {/* Phones and tablets: the price right under the title (the side panel comes after the
            description). Desktop shows it in the side panel only. */}
        <p className="tabular text-2xl font-black lg:hidden">
          {asset.priceCop == null ? (
            <span className="text-xl font-bold">Precio a consultar</span>
          ) : (
            <>
              $ {formatCop(asset.priceCop)} <span className="text-base font-bold">COP</span>
            </>
          )}
        </p>
        {asset.highlights.length > 0 ? (
          <ul className="flex flex-wrap gap-2" aria-label="Lo más destacado">
            {asset.highlights.map((highlight) => (
              <li key={highlight} className="bg-paper-sunken px-3 py-1 text-sm">
                {highlight}
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="flex flex-col gap-12 lg:col-span-8">
          <div className="flex flex-col gap-2">
            <ImageGallery media={asset.media} title={asset.title} />
            {sectionAction?.('photos')}
          </div>

          <dl className="border-ink grid grid-cols-3 border-y-2 lg:hidden">
            {facts.map(([label, value]) => (
              <div
                key={label}
                className="border-line flex flex-col gap-1 border-r py-3 pr-2 last:border-r-0 [&:not(:first-child)]:pl-3"
              >
                <dt className="text-ink-muted text-xs">{label}</dt>
                <dd className="tabular text-sm font-semibold">{value}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="estado" className="grid gap-6 md:grid-cols-2">
            <div className="flex items-baseline justify-between gap-4 md:col-span-2">
              <h2 id="estado" className="text-2xl">
                {asset.condition.maintenance ? 'Estado y mantenimiento' : 'Estado informado'}
              </h2>
              {sectionAction?.('condition')}
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <h3 className="text-ink-muted text-sm font-semibold">Estado general</h3>
                <p data-testid="asset-condition">{asset.condition.general}</p>
              </div>
              {asset.condition.operating ? (
                <div>
                  <h3 className="text-ink-muted text-sm font-semibold">Funcionamiento</h3>
                  <p>{asset.condition.operating}</p>
                </div>
              ) : null}
              {asset.condition.maintenance ? (
                <div>
                  <h3 className="text-ink-muted text-sm font-semibold">Mantenimiento</h3>
                  <p>{asset.condition.maintenance}</p>
                </div>
              ) : null}
            </div>
            <div className="border-signal bg-paper-raised flex flex-col gap-2 border-l-4 p-4">
              <h3 className="font-bold">Defectos conocidos</h3>
              {asset.condition.knownDefects.length > 0 ? (
                <ul className="list-disc pl-5 text-sm" data-testid="asset-defects">
                  {asset.condition.knownDefects.map((defect) => (
                    <li key={defect}>{defect}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-ink-muted text-sm">El propietario no informó defectos.</p>
              )}
              <p className="text-ink-muted text-xs">
                Los contamos de entrada: así nadie se sorprende en la visita.
              </p>
            </div>
          </section>

          <section aria-labelledby="especificaciones" className="flex flex-col gap-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="especificaciones" className="text-2xl">
                Especificaciones técnicas
              </h2>
              {sectionAction?.('specs')}
            </div>
            <SpecList specs={asset.specs} />
          </section>

          <section aria-labelledby="descripcion" className="flex flex-col gap-3">
            <h2 id="descripcion" className="text-2xl">
              Descripción
            </h2>
            <p className="max-w-text whitespace-pre-line" data-testid="asset-description">
              {asset.description || 'Sin descripción. Consultanos y te contamos más.'}
            </p>
            <p className="text-ink-muted text-sm">
              {asset.specs.some((spec) => spec.pendingVerification)
                ? 'Lo marcado «por verificar» lo confirma el equipo antes de publicar. '
                : null}
              Revisá siempre el activo en persona antes de comprar.
            </p>
          </section>
        </div>

        <aside
          aria-label="Precio y consulta"
          className="flex flex-col gap-6 lg:sticky lg:top-24 lg:col-span-4"
        >
          <div className="bg-paper-raised flex flex-col gap-4 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-ink-muted text-sm">Precio publicado</p>
                <p className="tabular text-2xl font-black" data-testid="asset-price">
                  {asset.priceCop == null ? (
                    'Precio a consultar'
                  ) : (
                    <>
                      $ {formatCop(asset.priceCop)} <span className="text-base font-bold">COP</span>
                    </>
                  )}
                </p>
                <p className="text-ink-muted text-xs">Pesos colombianos</p>
              </div>
              {sectionAction?.('price')}
            </div>
            <dl className="hidden gap-y-2 text-sm lg:grid lg:grid-cols-2">
              {facts.map(([label, value]) => (
                <div key={label} className="contents">
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="tabular text-right font-semibold">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
          {aside}
        </aside>
      </div>
    </div>
  )
}
