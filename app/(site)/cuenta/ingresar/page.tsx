import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { isOwnerPortalEnabled } from '@/config/flags'
import { safeOwnerRedirect } from '@/domain/auth/owner-auth'
import { AccountPage, AccountUnavailable } from '@/features/owner-account/AccountPage'
import { SignInForm } from '@/features/owner-account/forms'
import { readSession } from '@/server/auth/session'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Ingresar', robots: { index: false } }

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  if (!isOwnerPortalEnabled()) notFound()
  const params = await searchParams
  const next = safeOwnerRedirect(params.siguiente)
  const session = await readSession()
  if (session.kind === 'user') redirect(next)
  return (
    <AccountPage
      title="Ingresá a tu cuenta"
      notice={params.salida ? 'Cerraste la sesión.' : null}
      {...(params.siguiente ? { lead: 'Ingresá para seguir donde estabas.' } : {})}
    >
      {session.kind === 'unavailable' ? <AccountUnavailable /> : <SignInForm next={next} />}
      <div className="flex flex-col gap-2">
        <p>
          <TextLink href="/cuenta/recuperar">Olvidé mi contraseña</TextLink>
        </p>
        <p>
          ¿Primera vez? <TextLink href="/cuenta/registro">Creá tu cuenta</TextLink>
        </p>
      </div>
    </AccountPage>
  )
}
