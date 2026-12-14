import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { arePrototypesEnabled } from '@/config/flags'
import { BuyerInquiryForm } from '@/features/buyer-inquiry/BuyerInquiryForm'
import { AssetStatus } from '@/features/assets/AssetStatus'
import { MobileContactBar } from '@/features/assets/ContactCta'
import { getExampleAsset } from '@/features/assets/fixtures'
import { formatPrice, formatUsage } from '@/features/assets/format'
import { ImageGallery } from '@/features/assets/ImageGallery'
import { SpecList } from '@/features/assets/SpecList'
import { Button, buttonClasses } from '@/ui/Button'
import { Container } from '@/ui/Container'
import { cx } from '@/ui/cx'

type Props = { searchParams: Promise<{ tipo?: string; caso?: string }> }

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { tipo, caso } = await searchParams
  const asset = getExampleAsset(tipo, caso)
  // Plain text: React/Next escape it once (regression guard for V5 defect D3).
  return { title: `Ejemplo: ${asset.title}`, description: asset.description.slice(0, 155) }
}

export default async function AssetDetailPrototype({ searchParams }: Props) {
  if (!arePrototypesEnabled()) notFound()
  const { tipo, caso } = await searchParams
  const asset = getExampleAsset(tipo, caso)
  const usage = formatUsage(asset.usage)
  const facts = [
    ['Año', String(asset.year)],
    [usage.label, usage.value],
    ['Ubicación', `${asset.location.city}, ${asset.location.department}`],
  ] as const

  return (
    <>
      <Container className="flex flex-col gap-8 py-8 lg:py-12">
        <nav aria-label="Ejemplos de ficha" className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-ink-muted font-mono text-xs tracking-label uppercase">
            Ver ejemplo:
          </span>
          {(
            [
              ['maquinaria', 'Maquinaria'],
              ['vehiculo', 'Vehículo'],
            ] as const
          ).map(([value, label]) => {
            const active =
              (asset.kind === 'vehicle' ? 'vehiculo' : 'maquinaria') === value && caso !== 'escape'
            return (
              <Link
                key={value}
                href={`/preview/ficha-activo?tipo=${value}`}
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'inline-flex min-h-11 items-center border-2 px-3 font-semibold',
                  active ? 'border-ink bg-ink text-paper' : 'border-line-strong hover:border-ink',
                )}
              >
                {label}
              </Link>
            )
          })}
        </nav>

        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="bg-ink text-paper px-2 py-0.5 font-mono text-xs tracking-label uppercase">
              Ejemplo · no es inventario real
            </span>
            <span className="text-ink-muted font-mono text-xs">{asset.referenceCode}</span>
            <AssetStatus availability={asset.availability} kind={asset.kind} />
          </div>
          <h1 className="text-3xl measure-heading" data-testid="asset-title">
            {asset.title}
          </h1>
          <p className="text-ink-muted text-lg" data-testid="asset-brand">
            {asset.brand} · {asset.model} · {asset.year}
          </p>
        </header>

        <div className="grid gap-10 lg:grid-cols-[1.6fr_1fr] lg:items-start">
          <div className="flex flex-col gap-10">
            <ImageGallery media={asset.media} title={asset.title} />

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

            <section aria-labelledby="descripcion" className="flex flex-col gap-4">
              <h2 id="descripcion" className="text-2xl">
                Descripción
              </h2>
              <p className="max-w-text" data-testid="asset-description">
                {asset.description}
              </p>
            </section>

            <section aria-labelledby="especificaciones" className="flex flex-col gap-4">
              <h2 id="especificaciones" className="text-2xl">
                Especificaciones técnicas
              </h2>
              <SpecList specs={asset.specs} />
              <p className="text-ink-muted text-sm">
                Los datos marcados «por verificar» los confirma el equipo antes de publicar. Revisá
                siempre el activo en persona antes de comprar.
              </p>
            </section>
          </div>

          <aside
            aria-labelledby="consultar-title"
            className="flex flex-col gap-6 lg:sticky lg:top-24"
          >
            <div className="border-ink bg-paper-raised flex flex-col gap-4 border-2 p-5">
              <p
                className="tabular text-2xl font-black whitespace-nowrap"
                data-testid="asset-price"
              >
                {formatPrice(asset.priceCop)}
              </p>
              <dl className="hidden gap-y-2 text-sm lg:grid lg:grid-cols-2">
                {facts.map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-ink-muted">{label}</dt>
                    <dd className="tabular text-right font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              <a
                href="#consultar"
                className={cx(buttonClasses('primary', 'lg'), 'hidden lg:inline-flex')}
              >
                {asset.availability === 'reserved'
                  ? 'Anotarme en espera'
                  : 'Consultar por este activo'}
              </a>
              <p className="text-ink-muted border-line border-t pt-3 text-xs">
                Precio de ejemplo. En una ficha real, el precio publicado lo define el propietario.
              </p>
            </div>

            <div
              id="consultar"
              className="border-ink flex scroll-mt-24 flex-col gap-4 border-2 p-5"
            >
              <h2 id="consultar-title" className="text-xl">
                {asset.availability === 'reserved'
                  ? 'Anotarme por si se libera'
                  : 'Consultar por este activo'}
              </h2>
              <p className="text-ink-muted text-sm">
                Te responde una persona del equipo. Solo te pedimos lo necesario.
              </p>
              <BuyerInquiryForm referenceCode={asset.referenceCode} />
              <div className="border-line flex flex-col gap-2 border-t pt-4">
                <Button variant="secondary" disabled aria-describedby="wa-note">
                  Escribir por WhatsApp
                </Button>
                <p id="wa-note" className="text-ink-muted text-xs">
                  Desactivado en el prototipo. Un clic en WhatsApp no cuenta como consulta recibida.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </Container>
      <MobileContactBar asset={asset} targetId="consultar" />
    </>
  )
}
