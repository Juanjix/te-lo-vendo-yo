import type { Metadata } from 'next'
import { ListingPage, listingMetadata } from '@/features/catalog/ListingPage'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return listingMetadata('machinery', (await params).slug)
}

export default async function Page({ params }: Props) {
  return <ListingPage kind="machinery" slug={(await params).slug} />
}
