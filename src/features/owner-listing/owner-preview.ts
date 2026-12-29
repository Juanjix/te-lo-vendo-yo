import { suggestTitle, type OwnerValues } from '@/domain/listing/owner-draft'
import {
  CONDITION_LABELS,
  DRIVETRAIN_LABELS,
  FUEL_LABELS,
  MAINTENANCE_LABELS,
  OPERATING_STATE_LABELS,
  TRANSMISSION_LABELS,
  type AssetKindCode,
} from '@/domain/inventory/labels'
import type { AssetPreview } from '@/features/assets/types'

export const PENDING = 'Sin completar'
const digits = (value: string) => {
  const only = value.replace(/\D/g, '')
  return only ? Number(only) : null
}
const labelOf = (labels: Readonly<Record<string, string>>, value: string) => labels[value] ?? null
/** Optional data: without an answer there is no row (never «Sin completar»). */
const optional = (label: string, value: string) => (value ? [{ label, value }] : [])

export const ownerPhotoUrl = (id: string, large = false) =>
  `/cuenta/fotos/${id}${large ? '?t=g' : ''}`

/** Draft → public presentation model: the owner sees the very page buyers will see. */
export function ownerPreview(input: {
  kind: AssetKindCode
  reference: string
  categoryLabel: string
  values: OwnerValues
  photos: readonly { id: string; slotId: string; width: number; height: number }[]
  slots: readonly { id: string; title: string; isPrivate: boolean }[]
}): AssetPreview {
  const { kind, values: v } = input
  const slots = new Map(input.slots.map((s) => [s.id, s]))
  const machinery = kind === 'machinery'
  const title = v.title.trim() || suggestTitle(v) || PENDING
  const usage = v.usage_unknown === 'yes' ? null : digits(machinery ? v.hours_used : v.mileage_km)
  const weight = v.operating_weight_kg.trim()
  return {
    isExample: false,
    kind,
    referenceCode: input.reference,
    title,
    brand: v.brand.trim() || 'Marca sin completar',
    model: v.model.trim(),
    year: digits(v.year),
    priceCop: v.price_visibility === 'shown' ? digits(v.asking_price_cop) : null,
    availability: 'available',
    location: {
      city: v.location_city.trim() || PENDING,
      department: v.location_department || PENDING,
    },
    usage: machinery ? { kind: 'hours', value: usage } : { kind: 'mileage', value: usage },
    highlights: [],
    specs: [
      { label: 'Categoría', value: input.categoryLabel },
      { label: 'Marca', value: v.brand.trim() || PENDING },
      { label: 'Modelo', value: v.model.trim() || PENDING },
      ...(machinery
        ? [
            ...(weight ? [{ label: 'Peso operativo', value: `${weight} kg` }] : []),
            ...(v.attachments.trim()
              ? [{ label: 'Implementos', value: v.attachments.trim() }]
              : []),
            ...optional('Motor', v.engine_model.trim()),
            ...optional('Potencia neta', v.net_power_kw.trim() && `${v.net_power_kw.trim()} kW`),
          ]
        : [
            {
              label: 'Transmisión',
              value: labelOf(TRANSMISSION_LABELS, v.transmission) ?? PENDING,
            },
            { label: 'Combustible', value: labelOf(FUEL_LABELS, v.fuel) ?? PENDING },
            ...optional('Tracción', labelOf(DRIVETRAIN_LABELS, v.drivetrain) ?? ''),
            ...optional('Cilindrada', v.engine_cc.trim() && `${v.engine_cc.trim()} cm³`),
            ...optional('Color', v.color.trim()),
          ]),
    ],
    description: v.description,
    condition: {
      general: labelOf(CONDITION_LABELS, v.condition) ?? PENDING,
      operating: labelOf(OPERATING_STATE_LABELS, v.operating_state) ?? PENDING,
      maintenance: labelOf(MAINTENANCE_LABELS, v.maintenance),
      knownDefects:
        v.no_known_defects === 'yes' ? [] : v.known_defects.split('\n').filter((l) => l.trim()),
    },
    media: input.photos
      .filter((p) => !slots.get(p.slotId)?.isPrivate)
      .map((p, index) => {
        const caption = slots.get(p.slotId)?.title ?? `Foto ${index + 1}`
        return {
          src: ownerPhotoUrl(p.id, true),
          large: ownerPhotoUrl(p.id, true),
          alt: `${title}: ${caption.toLowerCase()}`,
          caption,
          width: p.width,
          height: p.height,
        }
      }),
  }
}
