import type { Metadata } from 'next'
import { AccountPage, AccountUnavailable } from '@/features/owner-account/AccountPage'
import { ProfileForm } from '@/features/owner-account/forms'
import { requireOwner } from '@/server/auth/owner'

export const metadata: Metadata = { title: 'Mis datos' }

export default async function ProfilePage() {
  const session = await requireOwner('/cuenta/perfil')
  const profile =
    session === 'unavailable'
      ? null
      : (
          await session.db
            .from('profiles')
            .select('display_name, surname, phone_e164, location_department, location_city')
            .eq('id', session.userId)
            .maybeSingle()
        ).data
  return (
    <AccountPage
      title="Mis datos"
      lead="Los usa el equipo para contactarte. No aparecen en tus publicaciones."
    >
      {session === 'unavailable' || !profile ? (
        <AccountUnavailable />
      ) : (
        <>
          <p>
            <span className="text-ink-muted text-sm">Correo: </span>
            {session.email}
          </p>
          <ProfileForm
            initial={{
              name: profile.display_name,
              surname: profile.surname ?? '',
              phone: profile.phone_e164?.replace(/^\+57/, '') ?? '',
              location_department: profile.location_department ?? '',
              location_city: profile.location_city ?? '',
            }}
          />
        </>
      )}
    </AccountPage>
  )
}
