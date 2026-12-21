import type { Metadata } from 'next'
import Link from 'next/link'
import { whatsappNumber } from '@/config/contact'
import { SellerRequestForm } from '@/features/commerce/SellerRequestForm'
import { areSellerRequestsOpen } from '@/server/features'
import { Container } from '@/ui/Container'
import { EmptyState } from '@/ui/EmptyState'
import { TextLink } from '@/ui/TextLink'
import { adviceUrl } from '../advice'

export const metadata: Metadata = {
  title: 'Pedir asesoría para vender',
  description: 'Contanos qué querés vender y una persona del equipo te llama.',
}

export default async function SellerRequestPage() {
  const open = await areSellerRequestsOpen()
  const number = whatsappNumber()
  return (
    <Container className="py-10 lg:py-16">
      <div className="flex max-w-xl flex-col gap-6">
        <Link
          href="/vender"
          className="inline-flex min-h-11 items-center self-start text-sm underline underline-offset-4"
        >
          Volver a las formas de vender
        </Link>
        <h1 className="font-poster text-3xl sm:text-4xl">Lo vendemos por vos</h1>
        {open ? (
          <>
            <p className="text-lg">
              Contanos qué tenés. Una persona del equipo te llama y acuerdan cómo seguir. Pedirla no
              te compromete a nada.
            </p>
            <SellerRequestForm whatsappUrl={number ? adviceUrl(number) : null} />
          </>
        ) : (
          <EmptyState
            headingLevel={2}
            title="Todavía no recibimos pedidos desde acá"
            description={
              number
                ? 'Podés escribirnos por WhatsApp: el mensaje nos llega cuando lo enviás.'
                : 'Cuando esté abierto, vas a poder pedir la asesoría desde esta página.'
            }
            action={
              number ? (
                <TextLink href={adviceUrl(number)} external>
                  Escribir por WhatsApp
                </TextLink>
              ) : null
            }
          />
        )}
      </div>
    </Container>
  )
}
