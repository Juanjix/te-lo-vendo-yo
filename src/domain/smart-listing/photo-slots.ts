/**
 * Photo slot definitions for the Smart Listing prototype (RFC-002.1).
 * Configuration as data, per category — never one universal list (Addendum 001 §7).
 * These are ILLUSTRATIVE definitions for design validation, not the final requirements.
 */
export type ListingCategory = 'vehicle' | 'machinery'
export type SlotVisibility = 'public' | 'verification-only'

export interface PhotoSlotDefinition {
  readonly id: string
  readonly category: ListingCategory
  readonly title: string
  readonly instructions: string
  readonly referenceImage: string
  /** Own render of a well-framed photo, for the views that have one. */
  readonly exampleImage?: string
  readonly required: boolean
  readonly order: number
  readonly visibility: SlotVisibility
  readonly safetyNote?: string
  readonly validation: {
    readonly minWidth: number
    readonly minHeight: number
    readonly maxBytes: number
  }
}

const DEFAULT_VALIDATION = { minWidth: 1200, minHeight: 800, maxBytes: 15 * 1024 * 1024 }
const ref = (id: string) => `/prototype-media/slots/${id}.svg`
const WITH_EXAMPLE = new Set([
  'vehicle-front-34',
  'vehicle-left',
  'vehicle-right',
  'vehicle-rear-34',
  'machinery-overall-34',
  'machinery-side',
])
const example = (id: string) =>
  WITH_EXAMPLE.has(id) ? { exampleImage: `/prototype-media/slots/ejemplo-${id}.webp` } : {}

const vehicle = (
  order: number,
  id: string,
  title: string,
  instructions: string,
  required: boolean,
  safetyNote?: string,
): PhotoSlotDefinition => ({
  id: `vehicle.${id}`,
  category: 'vehicle',
  title,
  instructions,
  referenceImage: ref(`vehicle-${id}`),
  ...example(`vehicle-${id}`),
  required,
  order,
  visibility: 'public',
  validation: DEFAULT_VALIDATION,
  ...(safetyNote ? { safetyNote } : {}),
})

const machine = (
  order: number,
  id: string,
  title: string,
  instructions: string,
  required: boolean,
  options: { safetyNote?: string; visibility?: SlotVisibility } = {},
): PhotoSlotDefinition => ({
  id: `machinery.${id}`,
  category: 'machinery',
  title,
  instructions,
  referenceImage: ref(`machinery-${id}`),
  ...example(`machinery-${id}`),
  required,
  order,
  visibility: options.visibility ?? 'public',
  validation: DEFAULT_VALIDATION,
  ...(options.safetyNote ? { safetyNote: options.safetyNote } : {}),
})

export const PHOTO_SLOTS: readonly PhotoSlotDefinition[] = [
  vehicle(
    1,
    'front-34',
    'Frente en diagonal',
    'Parate en una esquina delantera, a unos 3 pasos. Que se vea todo el frente y un lado.',
    true,
  ),
  vehicle(
    2,
    'left',
    'Lado izquierdo',
    'De costado, centrado, con las dos ruedas completas en la foto.',
    true,
  ),
  vehicle(
    3,
    'right',
    'Lado derecho',
    'Igual que el otro lado: centrado y con las dos ruedas.',
    true,
  ),
  vehicle(
    4,
    'rear-34',
    'Trasera en diagonal',
    'Desde una esquina de atrás. Que se vea la parte trasera y un lado.',
    true,
  ),
  vehicle(
    5,
    'interior-front',
    'Interior delantero',
    'Desde la puerta del conductor, mostrando asientos, volante y tablero.',
    true,
  ),
  vehicle(
    6,
    'interior-rear',
    'Asientos traseros',
    'Abrí una puerta de atrás y mostrá los asientos completos.',
    false,
  ),
  vehicle(
    7,
    'dashboard',
    'Tablero y kilometraje',
    'Con el vehículo encendido o en contacto, que se lea el kilometraje.',
    true,
    'Hacelo con el vehículo detenido y el freno de mano puesto.',
  ),
  vehicle(
    8,
    'engine',
    'Motor',
    'Solo si podés abrir el capó con seguridad. Con el motor apagado y frío.',
    false,
    'Motor apagado y frío. No toques piezas calientes.',
  ),
  vehicle(
    9,
    'defects',
    'Defectos visibles',
    'Golpes, rayones, óxido o desgaste. Mostrarlos genera confianza.',
    false,
  ),

  machine(
    1,
    'overall-34',
    'Vista general en diagonal',
    'A unos 10 pasos, desde una esquina, con la máquina completa en la foto.',
    true,
  ),
  machine(
    2,
    'side',
    'Perfil',
    'De costado, con el brazo recogido si es posible, toda la máquina en la foto.',
    true,
  ),
  machine(3, 'rear', 'Trasera', 'Desde atrás, centrada.', true, {
    safetyNote: 'Nunca te pares detrás de una máquina encendida.',
  }),
  machine(
    4,
    'cab',
    'Cabina del operador',
    'Desde la puerta abierta: asiento, mandos y tablero.',
    true,
    {
      safetyNote: 'Subí y bajá con tres puntos de apoyo. Máquina apagada.',
    },
  ),
  machine(5, 'hour-meter', 'Horómetro', 'Que se lean claramente las horas de trabajo.', true),
  machine(
    6,
    'undercarriage',
    'Tren de rodaje o llantas',
    'De cerca, mostrando el desgaste real de orugas, rodillos o llantas.',
    true,
    {
      safetyNote: 'Máquina apagada y estacionada. No te metas debajo.',
    },
  ),
  machine(
    7,
    'hydraulics',
    'Componentes hidráulicos',
    'Cilindros y mangueras que se vean sin acercarte a partes móviles.',
    false,
    {
      safetyNote: 'Solo si la máquina está apagada. No hace falta encenderla ni moverla.',
    },
  ),
  machine(
    8,
    'attachments',
    'Implementos',
    'Balde, martillo u otros implementos que se venden con la máquina.',
    false,
  ),
  machine(
    9,
    'defects',
    'Defectos visibles',
    'Fisuras, soldaduras, fugas o desgaste. Mostrarlos genera confianza.',
    false,
  ),
  machine(
    10,
    'id-plate',
    'Placa de identificación',
    'La placa con el número de serie. No se publica: solo la usamos para verificar.',
    false,
    {
      visibility: 'verification-only',
    },
  ),
]

export function photoSlotsFor(category: ListingCategory): PhotoSlotDefinition[] {
  return PHOTO_SLOTS.filter((slot) => slot.category === category).sort((a, b) => a.order - b.order)
}
