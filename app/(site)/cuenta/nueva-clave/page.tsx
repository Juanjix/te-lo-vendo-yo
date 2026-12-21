import type { Metadata } from 'next'
import { AccountPage, AccountUnavailable } from '@/features/owner-account/AccountPage'
import { NewPasswordForm } from '@/features/owner-account/forms'
import { requireOwner } from '@/server/auth/owner'

export const metadata: Metadata = { title: 'Contraseña nueva', robots: { index: false } }

export default async function NewPasswordPage() {
  const session = await requireOwner('/cuenta/nueva-clave')
  return (
    <AccountPage
      title="Elegí una contraseña nueva"
      lead="Al guardarla cerramos las otras sesiones."
    >
      {session === 'unavailable' ? <AccountUnavailable /> : <NewPasswordForm />}
    </AccountPage>
  )
}
