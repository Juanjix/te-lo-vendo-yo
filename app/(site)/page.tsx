import type { Metadata } from 'next'
import { HomePage } from '@/features/home-final/HomePage'

export const metadata: Metadata = {
  title: { absolute: 'TE LO VENDO YO · Vendemos tu maquinaria, tu carro o tu camioneta' },
}

export default function Page() {
  return <HomePage />
}
