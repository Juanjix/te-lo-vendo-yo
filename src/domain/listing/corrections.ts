/** Corrections asked by the team: every one points at something the owner can touch. */
import { sanitizeText } from '../validation/text'
import type { OwnerField, OwnerStep } from './owner-draft'

export const FIELD_TARGETS: Readonly<
  Partial<Record<OwnerField, { label: string; step: OwnerStep }>>
> = {
  category_code: { label: 'Categoría', step: 'datos' },
  brand: { label: 'Marca', step: 'datos' },
  model: { label: 'Modelo', step: 'datos' },
  year: { label: 'Año', step: 'datos' },
  location_city: { label: 'Ubicación', step: 'datos' },
  transmission: { label: 'Transmisión', step: 'datos' },
  fuel: { label: 'Combustible', step: 'datos' },
  drivetrain: { label: 'Tracción', step: 'datos' },
  engine_cc: { label: 'Cilindrada', step: 'datos' },
  color: { label: 'Color', step: 'datos' },
  operating_weight_kg: { label: 'Peso operativo', step: 'datos' },
  attachments: { label: 'Implementos', step: 'datos' },
  engine_model: { label: 'Modelo del motor', step: 'datos' },
  net_power_kw: { label: 'Potencia neta', step: 'datos' },
  operating_state: { label: 'Si funciona', step: 'estado' },
  condition: { label: 'Estado general', step: 'estado' },
  hours_used: { label: 'Horas de trabajo', step: 'estado' },
  mileage_km: { label: 'Kilometraje', step: 'estado' },
  maintenance: { label: 'Mantenimiento', step: 'estado' },
  known_defects: { label: 'Defectos conocidos', step: 'estado' },
  asking_price_cop: { label: 'Precio', step: 'precio' },
  title: { label: 'Título', step: 'precio' },
  description: { label: 'Descripción', step: 'precio' },
}

export interface CorrectionItem {
  readonly kind: 'field' | 'photo' | 'general'
  readonly target: string | null
  readonly message: string
}

/** Target values of the form: `field:brand`, `photo:machinery.cab` or `general`. */
export function parseCorrections(
  targets: readonly string[],
  messages: readonly string[],
): { ok: true; items: CorrectionItem[] } | { ok: false; message: string } {
  const items: CorrectionItem[] = []
  for (let i = 0; i < Math.min(targets.length, 30); i++) {
    const message = sanitizeText(messages[i], 500)
    const target = targets[i] ?? ''
    if (!message && !target) continue
    if (message.length < 3)
      return { ok: false, message: 'Escribí qué hay que corregir en cada punto.' }
    const [kind, name = ''] = target.split(':', 2)
    if (kind === 'field' && Object.hasOwn(FIELD_TARGETS, name))
      items.push({ kind, target: name, message })
    else if (kind === 'photo' && /^(machinery|vehicle)\.[a-z0-9-]+$/.test(name))
      items.push({ kind, target: name, message })
    else if (kind === 'general') items.push({ kind, target: null, message })
    else return { ok: false, message: 'Elegí a qué dato o foto se refiere cada punto.' }
  }
  return items.length
    ? { ok: true, items }
    : { ok: false, message: 'Agregá al menos una corrección.' }
}

type Slot = { readonly id: string; readonly title: string }
const slotTitle = (slots: readonly Slot[], id: string) =>
  slots.find((s) => s.id === id)?.title ?? 'otra foto'

export function correctionLabel(
  kind: string,
  target: string | null,
  slots: readonly Slot[],
): string {
  if (kind === 'photo') return `Foto: ${slotTitle(slots, target ?? '')}`
  return FIELD_TARGETS[target as OwnerField]?.label ?? 'General'
}

/** Keys of private.missing_for_owner, for the team. */
export function missingLabels(keys: readonly string[], slots: readonly Slot[]): string[] {
  return keys.map((key) => {
    if (key.startsWith('photo:')) return `foto de ${slotTitle(slots, key.slice(6)).toLowerCase()}`
    if (key === 'corrections') return 'correcciones por resolver'
    if (key === 'location_department') return 'departamento'
    return (FIELD_TARGETS[key as OwnerField]?.label ?? key).toLowerCase()
  })
}
