/** Category-adaptive guidance for the Smart Listing prototype (illustrative, pending UX validation). */
import type { ListingCategory } from './photo-slots'

export interface CategoryGuide {
  readonly category: ListingCategory
  readonly label: string
  readonly usageLabel: string
  readonly usageHint: string
  readonly usageMax: number
  readonly preparation: readonly string[]
  readonly safety: readonly string[]
}

export const CATEGORY_GUIDES: Record<ListingCategory, CategoryGuide> = {
  vehicle: {
    category: 'vehicle',
    label: 'Carro o camioneta',
    usageLabel: 'Kilometraje',
    usageHint: 'Lo que marca el tablero. Ejemplo: 68000',
    usageMax: 2_000_000,
    preparation: [
      'Lavalo por fuera y aspiralo por dentro, si podés.',
      'Sacá objetos personales y papeles visibles.',
      'Buscá luz de día pareja: mañana o tarde, sin sol de frente.',
      'Elegí un fondo despejado, sin otros carros pegados.',
      'Limpiá el lente de la cámara con un paño suave.',
      'Mostrá el estado real, también los detalles.',
    ],
    safety: [
      'Estacioná en un lugar plano, fuera de la vía.',
      'Freno de mano puesto mientras tomás las fotos.',
      'Para el motor, esperá a que esté frío.',
    ],
  },
  machinery: {
    category: 'machinery',
    label: 'Maquinaria pesada',
    usageLabel: 'Horas de trabajo',
    usageHint: 'Lo que marca el horómetro. Ejemplo: 8450',
    usageMax: 200_000,
    preparation: [
      'Si es posible, quitale el barro grueso a la máquina.',
      'Estacionala en terreno plano, con el implemento apoyado en el suelo.',
      'Buscá luz de día pareja y un fondo sin otras máquinas encima.',
      'Limpiá el lente de la cámara con un paño suave.',
      'Mostrá el estado real: el comprador lo va a ver igual en la visita.',
    ],
    safety: [
      'Todas las fotos se toman con la máquina apagada. No hace falta encenderla.',
      'No te acerques a partes móviles ni te metas debajo.',
      'Subí a la cabina con tres puntos de apoyo.',
      'Si hay personas trabajando cerca, avisales antes.',
    ],
  },
}

export const GENERAL_CONDITIONS = [
  'Excelente',
  'Bueno',
  'Regular',
  'Necesita reparaciones',
] as const
export const MAINTENANCE_RECORDS = [
  'Tengo registros completos',
  'Tengo algunos registros',
  'No tengo registros',
] as const

/** Colombia's 32 departments plus the Capital District. */
export const COLOMBIAN_DEPARTMENTS = [
  'Amazonas',
  'Antioquia',
  'Arauca',
  'Atlántico',
  'Bogotá D. C.',
  'Bolívar',
  'Boyacá',
  'Caldas',
  'Caquetá',
  'Casanare',
  'Cauca',
  'Cesar',
  'Chocó',
  'Córdoba',
  'Cundinamarca',
  'Guainía',
  'Guaviare',
  'Huila',
  'La Guajira',
  'Magdalena',
  'Meta',
  'Nariño',
  'Norte de Santander',
  'Putumayo',
  'Quindío',
  'Risaralda',
  'San Andrés y Providencia',
  'Santander',
  'Sucre',
  'Tolima',
  'Valle del Cauca',
  'Vaupés',
  'Vichada',
] as const
