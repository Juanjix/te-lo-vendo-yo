import type { Metadata } from 'next'
import { redirect, notFound } from 'next/navigation'
import { isOwnerPortalEnabled } from '@/config/flags'
import { AccountPage, AccountUnavailable } from '@/features/owner-account/AccountPage'
import { RegisterForm } from '@/features/owner-account/forms'
import { isOwnerPortalOpen } from '@/server/features'
import { readSession } from '@/server/auth/session'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Crear una cuenta', robots: { index: false } }

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  if (!isOwnerPortalEnabled()) notFound()
  const session = await readSession()
  if (session.kind === 'user') redirect('/cuenta')
  if (!(await isOwnerPortalOpen()))
    return (
      <AccountPage
        title="Todavía no abrimos el registro"
        lead="Estamos preparando las cuentas de propietarios. Cuando abran, vas a poder crear la tuya desde acá."
      >
        <p>
          <TextLink href="/vender">Mirá cómo va a funcionar</TextLink>
        </p>
      </AccountPage>
    )
  if ((await searchParams).enviado)
    return (
      <AccountPage
        title="Revisá tu correo"
        lead="Si la dirección es correcta, en unos minutos te llega un mensaje con un enlace. Abrilo y confirmá para empezar a publicar."
      >
        <div className="flex max-w-text flex-col gap-3" data-testid="registration-sent">
          <p>
            ¿No llega? Mirá en correo no deseado. Si ya tenías una cuenta con esa dirección, no
            enviamos un mensaje nuevo: <TextLink href="/cuenta/ingresar">ingresá</TextLink> o{' '}
            <TextLink href="/cuenta/recuperar">elegí otra contraseña</TextLink>.
          </p>
        </div>
      </AccountPage>
    )
  return (
    <AccountPage
      title="Creá tu cuenta"
      lead="Para publicar tu maquinaria o tu vehículo, guardar borradores y seguir el estado de cada publicación."
    >
      {session.kind === 'unavailable' ? <AccountUnavailable /> : <RegisterForm />}
      <p>
        ¿Ya tenés cuenta? <TextLink href="/cuenta/ingresar">Ingresá</TextLink>
      </p>
    </AccountPage>
  )
}
