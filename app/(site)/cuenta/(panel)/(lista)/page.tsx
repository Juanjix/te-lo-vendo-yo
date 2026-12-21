import type { Metadata } from 'next'
import Link from 'next/link'
import { ownerListingState } from '@/domain/listing/owner-state'
import { AccountPage, AccountUnavailable } from '@/features/owner-account/AccountPage'
import { StateBadge } from '@/features/owner-listing/StateBadge'
import { listingPath } from '@/server/marketplace/listings'
import { requireOwner } from '@/server/auth/owner'
import { myListings } from '@/server/owner/listings'
import { ButtonLink } from '@/ui/Button'
import { EmptyState } from '@/ui/EmptyState'
import { Picture } from '@/ui/Picture'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Mis publicaciones' }

const date = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'America/Bogota' })

export default async function MyListingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await requireOwner('/cuenta')
  const params = await searchParams
  const listings = session === 'unavailable' ? null : await myListings(session.db)
  const notice = params.bienvenida
    ? 'Listo, tu cuenta está confirmada.'
    : params.clave
      ? 'Cambiaste tu contraseña.'
      : params.descartada
        ? 'Descartaste el borrador.'
        : null
  return (
    <AccountPage title="Mis publicaciones" notice={notice}>
      {listings === null ? (
        <AccountUnavailable />
      ) : listings.length === 0 ? (
        <EmptyState
          headingLevel={2}
          title="Todavía no publicaste nada"
          description="Te guiamos paso a paso: datos, estado y fotos. Podés parar y seguir cuando quieras."
          action={<ButtonLink href="/cuenta/publicaciones/nueva">Publicar mi activo</ButtonLink>}
        />
      ) : (
        <>
          <div>
            <ButtonLink href="/cuenta/publicaciones/nueva">Publicar otro activo</ButtonLink>
          </div>
          <ul className="grid gap-4 lg:grid-cols-2" data-testid="my-listings">
            {listings.map((item) => {
              const state = ownerListingState(item.facts)
              const title = item.title || `${item.category} sin completar`
              return (
                <li key={item.assetId} className="bg-paper-raised flex flex-col sm:flex-row">
                  <div className="bg-paper-sunken text-ink-muted grid aspect-[16/10] shrink-0 place-items-center text-sm sm:aspect-square sm:w-44">
                    {item.cover ? (
                      <Picture
                        src={`/cuenta/fotos/${item.cover}`}
                        alt=""
                        width={480}
                        height={360}
                        className="h-full object-cover"
                      />
                    ) : (
                      'Sin fotos'
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col items-start gap-2 p-5">
                    <StateBadge state={state} />
                    <h2 className="text-xl break-words">
                      <Link
                        href={`/cuenta/publicaciones/${item.assetId}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {title}
                      </Link>
                    </h2>
                    <p className="text-sm">{state.detail}</p>
                    <p className="text-ink-muted text-xs">
                      {item.reference} · Último cambio: {date.format(new Date(item.updatedAt))}
                    </p>
                    <div className="mt-auto flex flex-wrap gap-x-5 pt-2">
                      <TextLink href={`/cuenta/publicaciones/${item.assetId}`}>
                        {state.tone === 'action'
                          ? item.facts.revisionStatus === 'draft'
                            ? 'Seguir completando'
                            : 'Ver y corregir'
                          : 'Ver'}
                      </TextLink>
                      {state.live && item.slug ? (
                        <TextLink href={listingPath(item.kind, item.slug)}>Ver publicada</TextLink>
                      ) : null}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </AccountPage>
  )
}
