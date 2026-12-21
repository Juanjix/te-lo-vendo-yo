import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isOwnerPortalEnabled } from '@/config/flags'
import { AccountPage } from '@/features/owner-account/AccountPage'
import { RecoveryForm } from '@/features/owner-account/forms'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Recuperar la contraseña', robots: { index: false } }

export default async function RecoveryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  if (!isOwnerPortalEnabled()) notFound()
  const sent = Boolean((await searchParams).enviado)
  return (
    <AccountPage
      title={sent ? 'Revisá tu correo' : 'Recuperá tu contraseña'}
      lead={
        sent
          ? 'Si hay una cuenta con esa dirección, te llega un enlace para elegir otra contraseña. Vence en una hora.'
          : 'Escribí tu correo y te enviamos un enlace para elegir otra.'
      }
    >
      {sent ? null : <RecoveryForm />}
      <p>
        <TextLink href="/cuenta/ingresar">Volver a ingresar</TextLink>
      </p>
    </AccountPage>
  )
}
