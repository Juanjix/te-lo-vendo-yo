/**
 * What the owner sees as the state of a listing: one sentence derived from the separate states of
 * the model (version, publication, commercial authorisation, availability). It never says «published»
 * unless the public can actually see it.
 */
import type { AvailabilityCode, ListingStatusCode, RevisionStatusCode } from '../inventory/labels'

export interface ListingFacts {
  readonly revisionStatus: RevisionStatusCode
  readonly availability: AvailabilityCode
  readonly listingStatus: ListingStatusCode | null
  readonly latestIsPublished: boolean
  readonly authorized: boolean
  readonly openCorrections: number
}
export type OwnerStateTone = 'action' | 'waiting' | 'live' | 'closed'
export interface OwnerState {
  readonly label: string
  readonly detail: string
  readonly tone: OwnerStateTone
  /** Visible to the public right now. */
  readonly live: boolean
}

export function ownerListingState(f: ListingFacts): OwnerState {
  const live = f.listingStatus === 'published' && f.authorized && f.availability !== 'withdrawn'
  if (f.availability === 'withdrawn')
    return {
      label: 'Archivada',
      detail: 'El equipo la archivó y no se muestra.',
      tone: 'closed',
      live: false,
    }
  if (f.availability === 'sold')
    return { label: 'Vendida', detail: 'La operación se cerró.', tone: 'closed', live }

  const also = live ? ' La versión publicada sigue a la vista mientras tanto.' : ''
  switch (f.revisionStatus) {
    case 'draft':
      return {
        label: live ? 'Publicada, con cambios sin enviar' : 'Borrador',
        detail: `Falta completarla y enviarla a revisión.${also}`,
        tone: 'action',
        live,
      }
    case 'changes_requested':
      return {
        label: 'Con correcciones pendientes',
        detail:
          (f.openCorrections === 0
            ? 'Resolviste todo lo que pidió el equipo: falta volver a enviarla.'
            : f.openCorrections === 1
              ? 'El equipo pidió una corrección.'
              : `El equipo pidió ${f.openCorrections} correcciones.`) + also,
        tone: 'action',
        live,
      }
    case 'submitted':
      return {
        label: 'En revisión',
        detail: `Una persona del equipo la está mirando. Te avisamos acá si falta algo.${also}`,
        tone: 'waiting',
        live,
      }
    case 'rejected':
      return {
        label: 'No aprobada',
        detail: `El equipo decidió no publicar esta versión y te explicó por qué.${also}`,
        tone: 'closed',
        live,
      }
    case 'approved':
      if (live && f.latestIsPublished)
        return {
          label: f.availability === 'reserved' ? 'Publicada, reservada' : 'Publicada',
          detail:
            f.availability === 'reserved'
              ? 'Hay una operación en curso. Los compradores la ven como reservada.'
              : 'Los compradores ya la pueden ver.',
          tone: 'live',
          live,
        }
      if (f.listingStatus === 'published' && !f.authorized)
        return {
          label: 'Fuera de vista',
          detail: 'Venció la autorización comercial. El equipo te contacta para renovarla.',
          tone: 'waiting',
          live,
        }
      if (f.listingStatus === 'withdrawn' || f.listingStatus === 'paused')
        return {
          label: 'Retirada',
          detail: 'El equipo la retiró del catálogo.',
          tone: 'closed',
          live,
        }
      return {
        label: 'Aprobada, todavía sin publicar',
        detail: f.authorized
          ? `Falta que el equipo la publique.${also}`
          : `Falta acordar por escrito la autorización comercial. El equipo te contacta.${also}`,
        tone: 'waiting',
        live,
      }
  }
}
