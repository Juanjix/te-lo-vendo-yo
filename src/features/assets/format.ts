import { formatCop } from '@/domain/validation'
import type { Availability, AssetKind, AssetPreview } from './types'

export function formatPrice(priceCop: number | null): string {
  return priceCop == null ? 'Precio a consultar' : `$ ${formatCop(priceCop)} COP`
}

export function formatUsage(usage: AssetPreview['usage']): { label: string; value: string } {
  return usage.kind === 'hours'
    ? { label: 'Horas de trabajo', value: `${formatCop(usage.value)} h` }
    : { label: 'Kilometraje', value: `${formatCop(usage.value)} km` }
}

export function availabilityLabel(availability: Availability, kind: AssetKind): string {
  const feminine = kind === 'machinery' // "máquina"
  switch (availability) {
    case 'available':
      return 'Disponible'
    case 'reserved':
      return feminine ? 'Reservada' : 'Reservado'
    case 'sold':
      return feminine ? 'Vendida' : 'Vendido'
  }
}
