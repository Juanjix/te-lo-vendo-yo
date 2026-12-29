/**
 * Smart Listing content (framework-independent, unit-tested): the form values, what each save sends,
 * what is missing, and texts composed ONLY from what the owner typed. The database has the last word
 * on ranges (constraints) and on what is needed to submit (private.missing_for_owner).
 */
import { parseAssetDraft, sanitizeParagraphs } from '../inventory/draft-form'
import {
  CONDITION_LABELS,
  FUEL_LABELS,
  MAINTENANCE_LABELS,
  OPERATING_STATE_LABELS,
  TRANSMISSION_LABELS,
  type AssetKindCode,
} from '../inventory/labels'
import { formatCop } from '../validation/money'

export const OWNER_FIELDS = [
  'category_code',
  'brand',
  'model',
  'year',
  'location_department',
  'location_city',
  'transmission',
  'fuel',
  'documents_up_to_date',
  'drivetrain',
  'engine_cc',
  'color',
  'operating_weight_kg',
  'attachments',
  'engine_model',
  'net_power_kw',
  'operating_state',
  'condition',
  'usage_unknown',
  'hours_used',
  'mileage_km',
  'maintenance',
  'known_defects',
  'no_known_defects',
  'asking_price_cop',
  'price_visibility',
  'title',
  'description',
  'owner_note',
] as const
export type OwnerField = (typeof OWNER_FIELDS)[number]
export type OwnerValues = Record<OwnerField, string>

/** Fields that only make sense together travel together. */
const GROUPS: readonly (readonly OwnerField[])[] = [
  ['asking_price_cop', 'price_visibility'],
  ['usage_unknown', 'hours_used', 'mileage_km'],
  ['known_defects', 'no_known_defects'],
]

const FIELDS_OF_KIND: Record<AssetKindCode, readonly OwnerField[]> = {
  machinery: ['hours_used', 'operating_weight_kg', 'attachments', 'engine_model', 'net_power_kw'],
  vehicle: [
    'mileage_km',
    'transmission',
    'fuel',
    'documents_up_to_date',
    'drivetrain',
    'engine_cc',
    'color',
  ],
}
const otherKind = (kind: AssetKindCode): AssetKindCode =>
  kind === 'machinery' ? 'vehicle' : 'machinery'
export const fieldsFor = (kind: AssetKindCode): readonly OwnerField[] =>
  OWNER_FIELDS.filter((f) => !FIELDS_OF_KIND[otherKind(kind)].includes(f))

/** Only what changed since the last confirmed save, completed with its group. */
export function changedValues(
  kind: AssetKindCode,
  current: OwnerValues,
  saved: OwnerValues,
): Partial<OwnerValues> {
  const allowed = fieldsFor(kind)
  const changed = new Set(allowed.filter((f) => current[f] !== saved[f]))
  for (const group of GROUPS)
    if (group.some((f) => changed.has(f)))
      for (const f of group) if (allowed.includes(f)) changed.add(f)
  return Object.fromEntries([...changed].map((f) => [f, current[f]]))
}

export interface ParsedPatch {
  /** Database shape: ready for save_owner_draft. */
  readonly patch: Record<string, string | number | boolean | null>
  /** Fields that were not saved, with what to fix. The rest of the patch is saved. */
  readonly errors: Record<string, string>
}

const choice = (labels: Readonly<Record<string, string>>, value: string) =>
  Object.hasOwn(labels, value) ? value : null

export function parseOwnerPatch(
  kind: AssetKindCode,
  raw: Readonly<Record<string, unknown>>,
  now: Date = new Date(),
): ParsedPatch {
  const allowed = new Set<string>(fieldsFor(kind))
  const sent: Record<string, string> = {}
  for (const [key, value] of Object.entries(raw))
    if (allowed.has(key) && typeof value === 'string') sent[key] = value.slice(0, 5000)

  const parsed = parseAssetDraft(kind, sent, now)
  const errors: Record<string, string> = parsed.ok ? {} : { ...parsed.errors }
  // A second pass without the wrong fields gives the content of the right ones.
  const valid = parsed.ok
    ? parsed
    : parseAssetDraft(
        kind,
        Object.fromEntries(Object.entries(sent).filter(([key]) => !(key in errors))),
        now,
      )
  if (errors.asking_price_cop) errors.price_visibility = errors.asking_price_cop
  const content = (valid.ok ? valid.content : {}) as unknown as Record<string, unknown>
  const patch: ParsedPatch['patch'] = {}
  for (const key of Object.keys(sent)) {
    if (key in errors) continue
    if (key in content) patch[key] = content[key] as string | number | boolean | null
  }
  if ('category_code' in sent) patch.category_code = sent.category_code!
  if ('operating_state' in sent)
    patch.operating_state = choice(OPERATING_STATE_LABELS, sent.operating_state!)
  if ('maintenance' in sent) patch.maintenance = choice(MAINTENANCE_LABELS, sent.maintenance!)
  if ('usage_unknown' in sent) {
    patch.usage_unknown = sent.usage_unknown === 'yes'
    // «No lo sé» replaces the number instead of living next to it.
    if (patch.usage_unknown) {
      const usage = kind === 'machinery' ? 'hours_used' : 'mileage_km'
      patch[usage] = null
      delete errors[usage]
    }
  }
  if ('no_known_defects' in sent) {
    patch.no_known_defects = sent.no_known_defects === 'yes'
    if (patch.no_known_defects) patch.known_defects = ''
  }
  if ('owner_note' in sent) patch.owner_note = sanitizeParagraphs(sent.owner_note, 1000)
  delete errors.price_visibility
  return { patch, errors }
}

// ---------------------------------------------------------------------------
// Steps and what is missing
// ---------------------------------------------------------------------------
export const OWNER_STEPS = [
  { id: 'datos', title: 'Qué es y dónde está' },
  { id: 'estado', title: 'Cómo está' },
  { id: 'fotos', title: 'Fotos' },
  { id: 'precio', title: 'Precio y descripción' },
  { id: 'revision', title: 'Revisar y enviar' },
] as const
export type OwnerStep = (typeof OWNER_STEPS)[number]['id']
export const toOwnerStep = (value: unknown): OwnerStep | null =>
  OWNER_STEPS.find((s) => s.id === value)?.id ?? null

/** Keys of private.missing_for_owner → step, field to focus and what to say. */
const MISSING: Readonly<Record<string, { step: OwnerStep; field: string; message: string }>> = {
  brand: { step: 'datos', field: 'brand', message: 'Falta la marca.' },
  model: { step: 'datos', field: 'model', message: 'Falta el modelo o la referencia.' },
  year: { step: 'datos', field: 'year', message: 'Falta el año.' },
  location_department: {
    step: 'datos',
    field: 'location_department',
    message: 'Elegí el departamento.',
  },
  location_city: {
    step: 'datos',
    field: 'location_city',
    message: 'Falta el municipio o la ciudad.',
  },
  transmission: { step: 'datos', field: 'transmission', message: 'Elegí la transmisión.' },
  fuel: { step: 'datos', field: 'fuel', message: 'Elegí el combustible.' },
  operating_state: { step: 'estado', field: 'operating_state', message: 'Contanos si funciona.' },
  condition: { step: 'estado', field: 'condition', message: 'Elegí cómo está en general.' },
  hours_used: {
    step: 'estado',
    field: 'hours_used',
    message: 'Escribí las horas, o marcá que no las sabés.',
  },
  mileage_km: {
    step: 'estado',
    field: 'mileage_km',
    message: 'Escribí el kilometraje, o marcá que no lo sabés.',
  },
  known_defects: {
    step: 'estado',
    field: 'known_defects',
    message: 'Contanos los defectos que conocés, o marcá que no conocés ninguno.',
  },
  title: { step: 'precio', field: 'title', message: 'Escribí un título de al menos 5 letras.' },
}

export interface MissingItem {
  readonly step: OwnerStep
  /** Form field to focus, or photo slot id for photos. */
  readonly field: string
  readonly message: string
}

export interface SlotState {
  readonly id: string
  readonly title: string
  readonly required: boolean
  readonly count: number
}

/** Mirror of private.missing_for_owner, so the owner sees it before sending. */
export function missingItems(
  kind: AssetKindCode,
  values: OwnerValues,
  slots: readonly SlotState[],
  openCorrections = 0,
): MissingItem[] {
  const blank = (f: OwnerField) => values[f].trim() === ''
  const keys: string[] = []
  for (const f of ['brand', 'model', 'year', 'location_department', 'location_city'] as const)
    if (blank(f)) keys.push(f)
  if (kind === 'vehicle')
    for (const f of ['transmission', 'fuel'] as const) if (blank(f)) keys.push(f)
  for (const f of ['operating_state', 'condition'] as const) if (blank(f)) keys.push(f)
  const usage = kind === 'machinery' ? 'hours_used' : 'mileage_km'
  if (values.usage_unknown !== 'yes' && blank(usage)) keys.push(usage)
  if (values.no_known_defects !== 'yes' && blank('known_defects')) keys.push('known_defects')
  const items = keys.map((k) => MISSING[k]!)
  for (const slot of slots)
    if (slot.required && slot.count === 0)
      items.push({ step: 'fotos', field: slot.id, message: `Falta la foto: ${slot.title}.` })
  if (values.title.trim().length < 5) items.push(MISSING.title!)
  if (openCorrections > 0)
    items.push({
      step: 'revision',
      field: 'correcciones',
      message:
        openCorrections === 1
          ? 'Queda una corrección del equipo por resolver.'
          : `Quedan ${openCorrections} correcciones del equipo por resolver.`,
    })
  return items
}

/** First step with something missing: where to resume a saved draft. */
export function firstIncompleteStep(items: readonly MissingItem[]): OwnerStep {
  return OWNER_STEPS.find((s) => items.some((i) => i.step === s.id))?.id ?? 'revision'
}

// ---------------------------------------------------------------------------
// Texts composed from the owner's own answers
// ---------------------------------------------------------------------------
/** Catalogue labels are plural; a listing is about one asset. Unknown codes fall back to the label. */
const SINGULAR: Readonly<Record<string, string>> = {
  'excavadoras-orugas': 'Excavadora sobre orugas',
  miniexcavadoras: 'Miniexcavadora',
  retroexcavadoras: 'Retroexcavadora',
  'cargadores-frontales': 'Cargador frontal',
  bulldozers: 'Bulldozer',
  motoniveladoras: 'Motoniveladora',
  compactadores: 'Compactador',
  volquetas: 'Volqueta',
  'maquinaria-minera': 'Equipo minero',
  'equipos-construccion': 'Equipo de construcción',
  carros: 'Carro',
  camionetas: 'Camioneta',
}
export const categoryNoun = (code: string, label = ''): string => SINGULAR[code] ?? label

export function suggestTitle(values: OwnerValues): string {
  return [
    categoryNoun(values.category_code),
    values.brand.trim(),
    values.model.trim(),
    values.year.trim(),
  ]
    .filter(Boolean)
    .join(' ')
    .slice(0, 120)
}

const numeric = (value: string) => {
  const digits = value.replace(/\D/g, '')
  return digits ? formatCop(Number(digits)) : ''
}
const label = (labels: Readonly<Record<string, string>>, value: string) =>
  labels[value]?.toLowerCase() ?? ''

/** Every sentence depends on an answer; without the answer there is no sentence. */
export function suggestDescription(kind: AssetKindCode, values: OwnerValues): string {
  const v = Object.fromEntries(Object.entries(values).map(([k, x]) => [k, x.trim()])) as OwnerValues
  const sentence = (value: string, text: string) => (value ? [text] : [])
  const what = [categoryNoun(v.category_code), v.brand, v.model].filter(Boolean).join(' ')
  const place = [v.location_city, v.location_department].filter(Boolean).join(', ')
  const about = [
    ...sentence(what, `${what}${v.year ? `, modelo ${v.year}` : ''}.`),
    ...(kind === 'machinery'
      ? [
          ...sentence(numeric(v.hours_used), `Tiene ${numeric(v.hours_used)} horas de trabajo.`),
          ...sentence(
            numeric(v.operating_weight_kg),
            `Peso operativo: ${numeric(v.operating_weight_kg)} kg.`,
          ),
          ...sentence(v.attachments, `Se entrega con: ${v.attachments.replace(/\.$/, '')}.`),
        ]
      : [
          ...sentence(numeric(v.mileage_km), `Tiene ${numeric(v.mileage_km)} km.`),
          ...sentence(
            v.transmission && v.fuel,
            `Transmisión ${label(TRANSMISSION_LABELS, v.transmission)}, motor a ${label(FUEL_LABELS, v.fuel)}.`,
          ),
        ]),
  ]
  const state = [
    ...sentence(v.operating_state, `${OPERATING_STATE_LABELS[v.operating_state as 'working']}.`),
    ...sentence(v.condition, `Estado general: ${label(CONDITION_LABELS, v.condition)}.`),
    ...sentence(v.maintenance, `Mantenimiento: ${label(MAINTENANCE_LABELS, v.maintenance)}.`),
  ]
  return [about.join(' '), state.join(' '), ...sentence(place, `Está en ${place}.`)]
    .filter(Boolean)
    .join('\n\n')
}
