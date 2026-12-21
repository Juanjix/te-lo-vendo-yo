import type { Metadata } from 'next'
import type { SearchParams } from '@/domain/inventory/catalog-query'
import { CatalogPage } from '@/features/catalog/CatalogPage'

export const metadata: Metadata = {
  title: 'Maquinaria pesada en venta',
  description:
    'Maquinaria pesada y equipos de construcción de terceros en Colombia: horas, estado y defectos a la vista.',
  alternates: { canonical: '/maquinaria' },
  openGraph: {
    title: 'Maquinaria pesada en venta',
    url: '/maquinaria',
    locale: 'es_CO',
    type: 'website',
  },
}

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <CatalogPage kind="machinery" searchParams={searchParams} />
}
