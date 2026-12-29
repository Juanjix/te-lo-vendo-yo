import type { LoadedAsset } from '@/server/inventory/queries'
import {
  CONDITION_LABELS,
  DRIVETRAIN_LABELS,
  FUEL_LABELS,
  MAINTENANCE_LABELS,
  OPERATING_STATE_LABELS,
  TRANSMISSION_LABELS,
} from '@/domain/inventory/labels'
import { formatCop } from '@/domain/validation/money'
import type { AssetFormValues } from './AssetForm'

type Revision = LoadedAsset['latest']
const num = (value: number | null | undefined) => (value == null ? '' : formatCop(value))

export function formValues({ latest: r, privateDetails: p }: LoadedAsset): AssetFormValues {
  const docs = r.vehicle_specs?.documents_up_to_date
  return {
    title: r.title,
    description: r.description,
    known_defects: r.known_defects,
    brand: r.brand,
    model: r.model,
    year: r.year == null ? '' : String(r.year),
    condition: r.condition ?? '',
    location_department: r.location_department ?? '',
    location_city: r.location_city ?? '',
    asking_price_cop: num(r.asking_price_cop),
    price_visibility: r.price_visibility,
    hours_used: num(r.machinery_specs?.hours_used),
    operating_weight_kg: num(r.machinery_specs?.operating_weight_kg),
    attachments: r.machinery_specs?.attachments ?? '',
    engine_model: r.machinery_specs?.engine_model ?? '',
    net_power_kw: num(r.machinery_specs?.net_power_kw),
    mileage_km: num(r.vehicle_specs?.mileage_km),
    transmission: r.vehicle_specs?.transmission ?? '',
    fuel: r.vehicle_specs?.fuel ?? '',
    documents_up_to_date: docs == null ? '' : docs ? 'yes' : 'no',
    drivetrain: r.vehicle_specs?.drivetrain ?? '',
    engine_cc: num(r.vehicle_specs?.engine_cc),
    color: r.vehicle_specs?.color ?? '',
    serial_or_vin: p?.serial_or_vin ?? '',
    plate: p?.plate ?? '',
    private_address: p?.private_address ?? '',
  }
}

/** Read-only summary of a locked version. */
export function summaryRows(r: Revision): [string, string][] {
  const m = r.machinery_specs
  const v = r.vehicle_specs
  const unknown = (specs: unknown) => (specs && r.usage_unknown ? 'No lo sabe' : null)
  const rows: [string, string | null | undefined][] = [
    ['Marca y modelo', `${r.brand} ${r.model}`.trim()],
    ['Año', r.year ? String(r.year) : ''],
    ['Horas de trabajo', m?.hours_used != null ? `${num(m.hours_used)} h` : unknown(m)],
    ['Peso operativo', m?.operating_weight_kg != null ? `${num(m.operating_weight_kg)} kg` : null],
    ['Implementos', m?.attachments],
    ['Motor', m?.engine_model],
    ['Potencia neta', m?.net_power_kw != null ? `${num(m.net_power_kw)} kW` : null],
    ['Kilometraje', v?.mileage_km != null ? `${num(v.mileage_km)} km` : unknown(v)],
    ['Transmisión', v?.transmission && TRANSMISSION_LABELS[v.transmission]],
    ['Combustible', v?.fuel && FUEL_LABELS[v.fuel]],
    ['Tracción', v?.drivetrain && DRIVETRAIN_LABELS[v.drivetrain]],
    ['Cilindrada', v?.engine_cc != null ? `${num(v.engine_cc)} cm³` : null],
    ['Color', v?.color],
    [
      'Papeles al día',
      v?.documents_up_to_date == null ? null : v.documents_up_to_date ? 'Sí' : 'No',
    ],
    ['Funcionamiento', r.operating_state && OPERATING_STATE_LABELS[r.operating_state]],
    ['Mantenimiento', r.maintenance && MAINTENANCE_LABELS[r.maintenance]],
    ['Estado general', r.condition && CONDITION_LABELS[r.condition]],
    [
      'Defectos conocidos',
      r.known_defects ||
        (r.no_known_defects ? 'Declara que no conoce ninguno' : 'Ninguno informado'),
    ],
    ['Ubicación', [r.location_city, r.location_department].filter(Boolean).join(', ')],
    [
      'Precio pedido',
      r.asking_price_cop != null
        ? `$ ${num(r.asking_price_cop)} COP (${r.price_visibility === 'shown' ? 'se muestra' : 'a consultar, no se publica'})`
        : 'A consultar',
    ],
    ['Descripción', r.description],
  ]
  return rows.filter((row): row is [string, string] => Boolean(row[1]))
}
