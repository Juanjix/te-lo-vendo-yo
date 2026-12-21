import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isOwnerPortalEnabled } from '@/config/flags'
import { AccountPage } from '@/features/owner-account/AccountPage'
import { ConfirmLinkForm } from '@/features/owner-account/forms'

export const metadata: Metadata = {
  title: 'Confirmar',
  robots: { index: false },
  // The address holds a one-time token.
  referrer: 'no-referrer',
}

/** Destination of the links in our e-mails. */
export default async function ConfirmPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  if (!isOwnerPortalEnabled()) notFound()
  const { token_hash: token, type } = await searchParams
  if (typeof token !== 'string' || !/^[\w-]{10,200}$/.test(token)) notFound()
  const recovery = type === 'recovery'
  return (
    <AccountPage
      title={recovery ? 'Cambiá tu contraseña' : 'Confirmá tu correo'}
      lead={
        recovery
          ? 'Tocá el botón para elegir una contraseña nueva.'
          : 'Un toque más y tu cuenta queda lista.'
      }
    >
      <ConfirmLinkForm token={token} recovery={recovery} />
    </AccountPage>
  )
}
