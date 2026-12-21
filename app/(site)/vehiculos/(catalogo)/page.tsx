import type { Metadata } from 'next'
import type { SearchParams } from '@/domain/inventory/catalog-query'
import { CatalogPage } from '@/features/catalog/CatalogPage'

export const metadata: Metadata = {
  title: 'Carros y camionetas en venta',
  description:
    'Carros y camionetas de terceros en Colombia: kilometraje, estado y defectos a la vista.',
  alternates: { canonical: '/vehiculos' },
  openGraph: {
    title: 'Carros y camionetas en venta',
    url: '/vehiculos',
    locale: 'es_CO',
    type: 'website',
  },
}

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <CatalogPage kind="vehicle" searchParams={searchParams} />
}
