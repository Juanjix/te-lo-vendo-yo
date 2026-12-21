import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ownerListingState } from '@/domain/listing/owner-state'
import { AssetDetail } from '@/features/assets/AssetDetail'
import { AccountUnavailable } from '@/features/owner-account/AccountPage'
import { DiscardDraft, NewVersionForm } from '@/features/owner-listing/controls'
import { ownerPreview } from '@/features/owner-listing/owner-preview'
import { OwnerListingWizard } from '@/features/owner-listing/OwnerListingWizard'
import { StateBadge } from '@/features/owner-listing/StateBadge'
import { requireOwner } from '@/server/auth/owner'
import { listingPath } from '@/server/marketplace/listings'
import { loadMyListing, type LoadedListing } from '@/server/owner/listings'
import { Container } from '@/ui/Container'
import { TextLink } from '@/ui/TextLink'

export const metadata: Metadata = { title: 'Mi publicación' }

const when = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
})
const EVENTS: Readonly<Record<string, string>> = {
  submitted: 'La enviaste a revisión',
  changes_requested: 'El equipo pidió correcciones',
  approved: 'El equipo la aprobó',
  rejected: 'El equipo no la aprobó',
}

export default async function MyListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { id } = await params
  const session = await requireOwner(`/cuenta/publicaciones/${id}`)
  const listing =
    session === 'unavailable'
      ? ({ kind: 'error' } as const)
      : await loadMyListing(session.db, session.userId, id)
  if (listing.kind === 'missing') notFound()
  if (listing.kind === 'error')
    return (
      <Container className="py-10 lg:py-16">
        <AccountUnavailable />
      </Container>
    )

  const { asset, revision, facts, events } = listing
  const state = ownerListingState(facts)
  const editable =
    (revision.status === 'draft' || revision.status === 'changes_requested') &&
    facts.availability !== 'sold' &&
    facts.availability !== 'withdrawn'
  const sent = Boolean((await searchParams).enviada) && revision.status === 'submitted'
  const message = events.find((e) => e.revision_id === revision.id && e.message_to_owner)

  return (
    <Container className="flex flex-col gap-8 py-8 lg:py-12">
      <div className="flex flex-col items-start gap-3">
        <TextLink href="/cuenta">Mis publicaciones</TextLink>
        <h1 className="text-4xl measure-heading">
          {listing.values.title || (editable ? 'Tu publicación' : asset.category)}
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <StateBadge state={state} />
          <span className="text-ink-muted font-mono text-xs">Ref. {asset.reference}</span>
        </div>
        <p className="text-ink-muted max-w-text">{state.detail}</p>
        {state.live && listing.slug ? (
          <TextLink href={listingPath(asset.kind, listing.slug)}>Ver la publicación</TextLink>
        ) : null}
      </div>

      {sent ? <Sent reference={asset.reference} /> : null}
      {message && revision.status !== 'submitted' && revision.status !== 'approved' ? (
        <section
          aria-labelledby="mensaje"
          className="border-signal bg-paper-raised max-w-3xl border-l-4 p-5"
        >
          <h2 id="mensaje" className="pb-1 text-lg">
            Mensaje del equipo
          </h2>
          <p className="whitespace-pre-line">{message.message_to_owner}</p>
        </section>
      ) : null}

      {editable ? (
        <>
          <OwnerListingWizard
            key={revision.id}
            listing={{
              asset,
              revision,
              values: listing.values,
              photos: listing.photos,
              slots: listing.slots,
              corrections: listing.corrections,
              categories: listing.categories,
              hasPhone: listing.hasPhone,
            }}
          />
          {revision.status === 'draft' ? (
            <DiscardDraft
              assetId={asset.id}
              revisionId={revision.id}
              isNew={revision.number === 1}
            />
          ) : null}
        </>
      ) : (
        <ReadOnly listing={listing} />
      )}

      {events.length ? (
        <section aria-labelledby="historia" className="flex flex-col gap-3">
          <h2 id="historia" className="text-2xl">
            Qué pasó hasta ahora
          </h2>
          <ol className="divide-line border-line flex max-w-3xl flex-col divide-y border-y">
            {events.map((event) => (
              <li key={event.id} className="flex flex-col gap-1 py-3">
                <p className="font-semibold">
                  {EVENTS[event.action] ?? 'Hubo un cambio'}{' '}
                  <span className="text-ink-muted text-sm font-normal">
                    {when.format(new Date(event.created_at))}
                  </span>
                </p>
                {event.message_to_owner ? (
                  <p className="text-sm whitespace-pre-line">{event.message_to_owner}</p>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      ) : null}
    </Container>
  )
}

function Sent({ reference }: { reference: string }) {
  return (
    <section
      role="status"
      aria-labelledby="enviada"
      className="border-success bg-success-bg flex max-w-3xl flex-col gap-4 border-l-4 p-5 sm:p-6"
      data-testid="submission-confirmation"
    >
      <h2 id="enviada" className="text-2xl">
        Recibimos tu publicación
      </h2>
      <p>
        Tu número de referencia es <strong className="font-mono">{reference}</strong>. Todavía no es
        pública.
      </p>
      <ol className="flex list-decimal flex-col gap-2 pl-5">
        <li>Una persona del equipo revisa los datos y las fotos.</li>
        <li>Si falta algo, lo vas a ver acá mismo, punto por punto.</li>
        <li>Si está bien, te contactamos para acordar las condiciones por escrito.</li>
        <li>Recién ahí la publicamos.</li>
      </ol>
    </section>
  )
}

function ReadOnly({ listing }: { listing: LoadedListing }) {
  const { asset, revision, facts } = listing
  const canPropose =
    revision.status !== 'submitted' &&
    (revision.status === 'approved' || revision.number > 1) &&
    facts.availability !== 'sold' &&
    facts.availability !== 'withdrawn'
  return (
    <>
      {canPropose ? (
        <section aria-labelledby="cambios" className="flex max-w-3xl flex-col gap-3">
          <h2 id="cambios" className="text-2xl">
            ¿Cambió algo?
          </h2>
          <p className="text-ink-muted">
            Preparás una versión nueva y el equipo la revisa. Mientras tanto no cambia nada de lo
            publicado.
          </p>
          <NewVersionForm assetId={asset.id} />
        </section>
      ) : null}
      <AssetDetail
        titleAs="h2"
        showStatus={false}
        asset={ownerPreview({
          kind: asset.kind,
          reference: asset.reference,
          categoryLabel: asset.category,
          values: listing.values,
          photos: listing.photos,
          slots: listing.slots,
        })}
        badge={
          <span className="bg-paper-sunken px-2.5 py-1 text-xs font-semibold">
            Lo que enviaste (versión {revision.number})
          </span>
        }
        aside={null}
      />
    </>
  )
}
