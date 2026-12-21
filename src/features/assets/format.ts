import { formatCop } from '@/domain/validation'
import type { Availability, AssetKind, AssetPreview } from './types'

export function formatPrice(priceCop: number | null): string {
  return priceCop == null ? 'Precio a consultar' : `$ ${formatCop(priceCop)} COP`
}

export function formatUsage({ kind, value }: AssetPreview['usage']): {
  label: string
  value: string
} {
  const unit = kind === 'hours' ? 'h' : 'km'
  return {
    label: kind === 'hours' ? 'Horas de trabajo' : 'Kilometraje',
    value: value == null ? 'Sin informar' : `${formatCop(value)} ${unit}`,
  }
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
