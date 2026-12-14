import { V5_LISTING_PRICE_RANGE, parseCopAmount } from '@/domain/validation/money'
import { integerInRange } from '@/domain/validation/integers'
import { sanitizeText } from '@/domain/validation/text'
import {
  isPhotoUsable,
  listingTitle,
  type ListingDraft,
  type PhotoStatus,
} from '@/domain/smart-listing/draft'
import { photoSlotsFor } from '@/domain/smart-listing/photo-slots'
import type { AssetMedia, AssetPreview, AssetSpec } from '@/features/assets/types'

/** Simulated "photo" shown for a slot. Same illustration for every slot: it is a stand-in, not a capture. */
export function simulatedPhotoSrc(
  category: 'vehicle' | 'machinery',
  status: PhotoStatus | undefined,
): string {
  const suffix = status === 'warning-light' ? '-dark' : status === 'warning-blur' ? '-blur' : ''
  return `/prototype-media/sim-${category}${suffix}.svg`
}

/** Maps the in-memory draft to the public presentation model, so the preview uses the real detail components. */
export function draftToPreview(draft: ListingDraft): AssetPreview {
  const category = draft.category || 'vehicle'
  const price = parseCopAmount(draft.price, V5_LISTING_PRICE_RANGE)
  const usage = integerInRange(draft.usage.replace(/\./g, '').trim(), 0, 2_000_000) ?? 0
  const media: AssetMedia[] = photoSlotsFor(category)
    .filter((slot) => slot.visibility === 'public' && isPhotoUsable(draft.photos[slot.id]))
    .map((slot) => ({
      src: simulatedPhotoSrc(category, draft.photos[slot.id]),
      alt: `Foto simulada: ${slot.title.toLowerCase()}`,
      width: 1200,
      height: 750,
      caption: slot.title,
    }))
  const specs: AssetSpec[] =
    category === 'machinery'
      ? [{ label: 'Categoría', value: draft.machineryCategory || 'Sin completar' }]
      : [
          { label: 'Tipo', value: draft.vehicleType || 'Sin completar' },
          { label: 'Transmisión', value: draft.transmission || 'Sin completar' },
          { label: 'Combustible', value: draft.fuel || 'Sin completar' },
        ]
  const defects = sanitizeText(draft.knownDefects, 600)
  return {
    isExample: true,
    kind: category,
    referenceCode: 'BORRADOR',
    title: listingTitle(draft),
    brand: sanitizeText(draft.brand, 80) || 'Marca sin completar',
    model: sanitizeText(draft.model, 80),
    year: integerInRange(draft.year.trim(), 1900, 2100) ?? 0,
    priceCop: price.ok ? price.value : null,
    availability: 'available',
    location: {
      city: sanitizeText(draft.city, 80) || 'Ciudad sin completar',
      department: draft.department || '—',
    },
    usage:
      category === 'machinery'
        ? { kind: 'hours', value: usage }
        : { kind: 'mileage', value: usage },
    highlights: [],
    specs: [
      ...specs,
      { label: 'Documentación', value: 'La revisa el equipo', pendingVerification: true },
    ],
    condition: {
      general: draft.generalCondition || 'Sin completar',
      maintenance: draft.maintenance || 'Sin completar',
      knownDefects: draft.noKnownDefects || !defects ? [] : [defects],
    },
    description:
      'Vista previa del borrador. El equipo revisa y completa la descripción antes de publicar.',
    media,
  }
}
