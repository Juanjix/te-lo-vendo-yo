import type { Metadata } from 'next'
import { headers } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { AssetKindCode } from '@/domain/inventory/labels'
import { AssetDetail } from '@/features/assets/AssetDetail'
import { MobileContactBar } from '@/features/assets/ContactCta'
import { demoCreditsFor } from '@/features/demo/demo-listing'
import { DemoListingNotice } from '@/features/demo/DemoListingNotice'
import { getListing, listingPath, type PublicListing } from '@/server/marketplace/listings'
import { ButtonLink } from '@/ui/Button'
import { Container } from '@/ui/Container'
import { InquiryPanel } from './InquiryPanel'

const CATALOG = {
  machinery: { href: '/maquinaria', label: 'Maquinaria' },
  vehicle: { href: '/vehiculos', label: 'Carros y camionetas' },
} as const

export async function listingMetadata(kind: AssetKindCode, slug: string): Promise<Metadata> {
  const result = await getListing(kind, slug)
  if (!result.ok || !result.data) return { title: 'Activo no disponible', robots: { index: false } }
  const asset = result.data
  const title = `${asset.title} (${asset.year})`
  const description =
    asset.description.replace(/\s+/g, ' ').slice(0, 155) ||
    `${asset.brand} ${asset.model} ${asset.year} en ${asset.location.city}.`
  const url = listingPath(kind, asset.slug)
  const cover = asset.media[0]
  return {
    title,
    description,
    alternates: { canonical: url },
    ...(asset.isExample ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: 'website',
      locale: 'es_CO',
      siteName: 'TE LO VENDO YO',
      title,
      description,
      url,
      ...(cover ? { images: [{ url: cover.src, alt: cover.alt }] } : {}),
    },
  }
}

/** Only facts shown on the page. The price is omitted when it is on request. */
function structuredData(asset: PublicListing) {
  const availability = { available: 'InStock', reserved: 'Reserved', sold: 'SoldOut' }[
    asset.availability
  ]
  return {
    '@context': 'https://schema.org',
    '@type': asset.kind === 'vehicle' ? ['Product', 'Vehicle'] : 'Product',
    name: asset.title,
    sku: asset.referenceCode,
    brand: { '@type': 'Brand', name: asset.brand },
    model: asset.model,
    ...(asset.kind === 'vehicle'
      ? {
          vehicleModelDate: String(asset.year),
          ...(asset.usage.value != null
            ? {
                mileageFromOdometer: {
                  '@type': 'QuantitativeValue',
                  value: asset.usage.value,
                  unitCode: 'KMT',
                },
              }
            : {}),
        }
      : {}),
    ...(asset.description ? { description: asset.description } : {}),
    ...(asset.media.length ? { image: asset.media.map((m) => m.large ?? m.src) } : {}),
    ...(asset.priceCop != null
      ? {
          offers: {
            '@type': 'Offer',
            price: asset.priceCop,
            priceCurrency: 'COP',
            itemCondition: 'https://schema.org/UsedCondition',
            availability: `https://schema.org/${availability}`,
          },
        }
      : {}),
  }
}

export async function ListingPage({ kind, slug }: { kind: AssetKindCode; slug: string }) {
  const catalog = CATALOG[kind]
  const result = await getListing(kind, slug)
  if (!result.ok) {
    return (
      <Container className="py-section flex flex-col items-start gap-5">
        <h1 className="text-3xl">No pudimos cargar esta ficha</h1>
        <p className="text-lg">Puede ser una falla momentánea.</p>
        <ButtonLink href={listingPath(kind, slug)}>Intentar de nuevo</ButtonLink>
      </Container>
    )
  }
  const asset = result.data
  if (!asset) notFound()
  const nonce = (await headers()).get('x-nonce') ?? undefined
  return (
    <>
      {/* A demonstration listing is not an offer: no product data for search engines. */}
      {asset.isExample ? null : (
        <script
          type="application/ld+json"
          nonce={nonce}
          // `<` is escaped so listing text can never close the script element.
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(structuredData(asset)).replace(/</g, '\\u003c'),
          }}
        />
      )}
      <Container className="flex flex-col gap-6 py-6 lg:py-10">
        <nav aria-label="Ruta" className="text-sm">
          <Link
            href={catalog.href}
            className="inline-flex min-h-11 items-center underline underline-offset-4"
          >
            {catalog.label}
          </Link>
        </nav>
        <AssetDetail
          asset={asset}
          badge={
            asset.isExample ? (
              <span className="bg-signal text-ink px-2.5 py-1 text-xs font-semibold">
                Ficha de ejemplo
              </span>
            ) : null
          }
          aside={
            asset.isExample ? (
              <DemoListingNotice credits={demoCreditsFor(asset.title)} />
            ) : (
              <InquiryPanel asset={asset} catalogHref={catalog.href} />
            )
          }
        />
      </Container>
      {asset.availability !== 'sold' && !asset.isExample ? (
        <MobileContactBar asset={asset} targetId="consultar" />
      ) : null}
    </>
  )
}

export function ListingNotFound({ kind }: { kind: AssetKindCode }) {
  const catalog = CATALOG[kind]
  return (
    <Container className="py-section flex flex-col items-start gap-5">
      <h1 className="text-3xl">Este activo no está publicado</h1>
      <p className="text-ink-muted max-w-text text-lg">
        Puede que se haya retirado o que el enlace esté incompleto.
      </p>
      <ButtonLink href={catalog.href}>Ver {catalog.label.toLowerCase()}</ButtonLink>
    </Container>
  )
}
