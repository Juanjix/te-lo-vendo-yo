/** Spanish labels for database enums. Single source for the admin area and the public catalogue. */
export type AssetKindCode = 'machinery' | 'vehicle'

export const CONDITION_LABELS = {
  excellent: 'Excelente',
  good: 'Bueno',
  fair: 'Regular',
  needs_repair: 'Necesita reparaciones',
} as const
export type ConditionCode = keyof typeof CONDITION_LABELS

export const OPERATING_STATE_LABELS = {
  working: 'Funciona bien',
  working_with_issues: 'Funciona, con detalles',
  not_working: 'No funciona',
} as const
export type OperatingStateCode = keyof typeof OPERATING_STATE_LABELS

export const MAINTENANCE_LABELS = {
  complete: 'Registros completos',
  partial: 'Algunos registros',
  none: 'Sin registros',
} as const
export type MaintenanceCode = keyof typeof MAINTENANCE_LABELS

export const TRANSMISSION_LABELS = { manual: 'Manual', automatic: 'Automática' } as const
export type TransmissionCode = keyof typeof TRANSMISSION_LABELS

export const FUEL_LABELS = {
  gasoline: 'Gasolina',
  diesel: 'Diésel',
  hybrid: 'Híbrido',
  electric: 'Eléctrico',
  gas: 'Gas',
} as const
export type FuelCode = keyof typeof FUEL_LABELS

export const DRIVETRAIN_LABELS = {
  '4x2': '4x2',
  '4x4': '4x4',
  awd: 'Tracción integral (AWD)',
} as const
export type DrivetrainCode = keyof typeof DRIVETRAIN_LABELS

export const KIND_LABELS = { machinery: 'Maquinaria', vehicle: 'Vehículo' } as const

export const AVAILABILITY_LABELS = {
  available: 'Disponible',
  reserved: 'Reservado',
  sold: 'Vendido',
  withdrawn: 'Archivado',
} as const
export type AvailabilityCode = keyof typeof AVAILABILITY_LABELS

export const REVISION_STATUS_LABELS = {
  draft: 'Borrador',
  submitted: 'En revisión',
  changes_requested: 'Con correcciones pendientes',
  approved: 'Aprobada',
  rejected: 'Rechazada',
} as const
export type RevisionStatusCode = keyof typeof REVISION_STATUS_LABELS

export const LISTING_STATUS_LABELS = {
  published: 'Publicada',
  paused: 'Pausada',
  withdrawn: 'Retirada',
} as const
export type ListingStatusCode = keyof typeof LISTING_STATUS_LABELS

const AUDIT_LABELS: Readonly<Record<string, string>> = {
  'asset.created': 'Se creó un activo',
  'asset.availability_changed': 'Cambió la disponibilidad',
  'revision.created': 'Se abrió una versión',
  'revision.submitted': 'Se envió una versión a revisión',
  'revision.resubmitted': 'Se reenvió una versión corregida',
  'revision.approved': 'Se aprobó una versión',
  'revision.changes_requested': 'Se pidieron correcciones',
  'revision.rejected': 'Se rechazó una versión',
  'listing.published': 'Se publicó',
  'listing.withdrawn': 'Se retiró de la publicación',
  'authorization.recorded': 'Se registró la autorización comercial',
  'authorization.revoked': 'Se revocó la autorización comercial',
  'lead.received': 'Entró una consulta',
  'lead.contacted': 'Se contactó a una persona interesada',
  'lead.archived': 'Se archivó una consulta',
  'lead.reopened': 'Se reabrió una consulta',
  'opportunity.created': 'Se abrió una oportunidad',
  'opportunity.new': 'Se reabrió una oportunidad',
  'opportunity.contacted': 'Una oportunidad pasó a contactada',
  'opportunity.negotiating': 'Una oportunidad pasó a negociación',
  'opportunity.reserved': 'Una oportunidad quedó reservada',
  'opportunity.won': 'Se ganó una oportunidad',
  'opportunity.lost': 'Se perdió una oportunidad',
  'offer.created': 'Se registró una oferta',
  'offer.under_review': 'Una oferta pasó a evaluación',
  'offer.accepted': 'Se aceptó una oferta',
  'offer.rejected': 'Se rechazó una oferta',
  'offer.withdrawn': 'Se retiró una oferta',
  'reservation.created': 'Se reservó un activo',
  'reservation.cancelled': 'Se canceló una reserva',
  'reservation.expired': 'Venció una reserva',
  'reservation.fulfilled': 'Una reserva terminó en venta',
  'sale.created': 'Se registró una venta',
  'sale.attributed': 'Se decidió la atribución de una venta',
  'opportunity.qualified': 'Se calificó a una persona interesada',
  'sale.corrected': 'Se corrigió una venta',
  'sale.annulled': 'Se anuló una venta',
  'commission.created': 'Se registró una comisión',
  'commission.confirmed': 'Se confirmó una comisión para cobrar',
  'commission.void': 'Se anuló una comisión',
  'commission.collected': 'Se registró un cobro de comisión',
  'commission.collection_reversed': 'Se revirtió un cobro de comisión',
  'seller_request.created': 'Entró un pedido de asesoría',
  'seller_request.contacted': 'Se contactó a quien pidió asesoría',
  'seller_request.archived': 'Se archivó un pedido de asesoría',
  'seller_request.new': 'Se reabrió un pedido de asesoría',
  'person.anonymized': 'Se eliminaron los datos de una persona',
  'staff.granted': 'Se habilitó una cuenta del equipo',
  'staff.revoked': 'Se deshabilitó una cuenta del equipo',
}
export const auditLabel = (action: string): string => AUDIT_LABELS[action] ?? 'Otra actividad'

/** Fields reported by submit_revision() (error TLV03) → form field and what to say. */
export const MISSING_FIELD_MESSAGES: Readonly<Record<string, readonly [string, string][]>> = {
  title: [['title', 'Escribí un título de al menos 5 letras.']],
  brand: [['brand', 'Falta la marca.']],
  model: [['model', 'Falta el modelo.']],
  year: [['year', 'Falta el año.']],
  condition: [['condition', 'Elegí el estado general.']],
  location_department: [['location_department', 'Elegí el departamento.']],
  location_city: [['location_city', 'Falta la ciudad.']],
  hours_used: [['hours_used', 'Faltan las horas de trabajo.']],
  vehicle_specs: [
    ['mileage_km', 'Completá kilometraje, transmisión y combustible.'],
    ['transmission', 'Completá kilometraje, transmisión y combustible.'],
    ['fuel', 'Completá kilometraje, transmisión y combustible.'],
  ],
}

export function missingFieldErrors(detail: string | null | undefined): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const key of (detail ?? '').split(','))
    for (const [field, message] of MISSING_FIELD_MESSAGES[key.trim()] ?? []) errors[field] = message
  return errors
}
