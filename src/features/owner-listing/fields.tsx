'use client'

import type { ReactNode } from 'react'
import {
  CONDITION_LABELS,
  DRIVETRAIN_LABELS,
  FUEL_LABELS,
  MAINTENANCE_LABELS,
  OPERATING_STATE_LABELS,
  TRANSMISSION_LABELS,
  type AssetKindCode,
} from '@/domain/inventory/labels'
import {
  categoryNoun,
  suggestDescription,
  suggestTitle,
  type OwnerField,
} from '@/domain/listing/owner-draft'
import { CATEGORY_GUIDES, COLOMBIAN_DEPARTMENTS } from '@/domain/smart-listing/categories'
import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Checkbox, Input, Select, Textarea } from '@/ui/form-controls'
import { cx } from '@/ui/cx'
import type { DraftAutosave } from './useDraftAutosave'

/** Fields of the three written steps. Ids are the field names, so a correction can point at them. */
export interface StepProps {
  readonly kind: AssetKindCode
  readonly draft: DraftAutosave
}

function Text({
  draft,
  field,
  label,
  hint,
  required,
  numeric,
  maxLength = 80,
}: {
  draft: DraftAutosave
  field: OwnerField
  label: string
  hint?: ReactNode
  required?: boolean
  numeric?: boolean
  maxLength?: number
}) {
  return (
    <FormField
      id={field}
      label={label}
      hint={hint}
      required={required ?? false}
      error={draft.errors[field]}
    >
      <Input
        value={draft.values[field]}
        onChange={(e) => draft.change({ [field]: e.target.value })}
        maxLength={maxLength}
        autoComplete="off"
        {...(numeric ? { inputMode: 'numeric' as const } : {})}
      />
    </FormField>
  )
}

function Options({
  draft,
  field,
  label,
  options,
  required,
}: {
  draft: DraftAutosave
  field: OwnerField
  label: string
  options: Readonly<Record<string, string>>
  required?: boolean
}) {
  return (
    <FormField id={field} label={label} required={required ?? false} error={draft.errors[field]}>
      <Select
        value={draft.values[field]}
        onChange={(e) => draft.change({ [field]: e.target.value })}
      >
        <option value="">Elegí una opción</option>
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </Select>
    </FormField>
  )
}

function Choices({
  draft,
  field,
  legend,
  options,
  required,
}: {
  draft: DraftAutosave
  field: OwnerField
  legend: string
  options: Readonly<Record<string, string>>
  required?: boolean
}) {
  return (
    <fieldset id={field} tabIndex={-1} className="flex flex-col gap-3">
      <legend className="pb-2 text-sm font-semibold">
        {legend}
        {required ? (
          <span aria-hidden="true" className="text-danger">
            {' '}
            *
          </span>
        ) : (
          <span className="text-ink-muted font-normal"> (opcional)</span>
        )}
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {Object.entries(options).map(([value, text]) => (
          <label
            key={value}
            className={cx(
              'flex min-h-12 cursor-pointer items-center gap-3 border-2 px-4 py-2 transition-standard',
              draft.values[field] === value
                ? 'border-ink bg-paper-raised'
                : 'border-line-strong hover:border-ink',
            )}
          >
            <input
              type="radio"
              name={field}
              value={value}
              checked={draft.values[field] === value}
              onChange={() => draft.change({ [field]: value })}
              className="accent-ink size-5 shrink-0"
            />
            {text}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function DataStep({
  kind,
  draft,
  categories,
}: StepProps & { categories: readonly { code: string; label: string }[] }) {
  return (
    <div className="grid max-w-2xl gap-6 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <FormField
          id="category_code"
          label={kind === 'machinery' ? 'Tipo de máquina' : 'Tipo de vehículo'}
          required
        >
          <Select
            value={draft.values.category_code}
            onChange={(e) => draft.change({ category_code: e.target.value })}
          >
            {categories.map((c) => (
              <option key={c.code} value={c.code}>
                {categoryNoun(c.code, c.label)}
              </option>
            ))}
          </Select>
        </FormField>
      </div>
      <Text draft={draft} field="brand" label="Marca" required />
      <Text
        draft={draft}
        field="model"
        label="Modelo o referencia"
        hint="Suele estar en la placa, en la carrocería o en los papeles."
        required
      />
      <Text
        draft={draft}
        field="year"
        label="Año"
        hint="Cuatro cifras."
        numeric
        maxLength={4}
        required
      />
      <div className="hidden sm:block" />
      <FormField id="location_department" label="Departamento" required>
        <Select
          value={draft.values.location_department}
          onChange={(e) => draft.change({ location_department: e.target.value })}
        >
          <option value="">Elegí una opción</option>
          {COLOMBIAN_DEPARTMENTS.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </Select>
      </FormField>
      <Text
        draft={draft}
        field="location_city"
        label="Municipio o ciudad"
        hint="No pongas la dirección: se acuerda antes de la visita."
        required
      />
      {kind === 'machinery' ? (
        <>
          <Text
            draft={draft}
            field="operating_weight_kg"
            label="Peso operativo en kilos"
            hint="Si no lo sabés, dejalo vacío."
            numeric
            maxLength={10}
          />
          <Text
            draft={draft}
            field="attachments"
            label="Implementos que incluye"
            hint="Por ejemplo: balde de 1 m³ y martillo."
            maxLength={300}
          />
          <Text
            draft={draft}
            field="engine_model"
            label="Modelo del motor"
            hint="Solo si lo leíste en la placa del motor o en el manual. Si no, dejalo vacío."
            maxLength={60}
          />
          <Text
            draft={draft}
            field="net_power_kw"
            label="Potencia neta en kW"
            hint="De la ficha del fabricante. Si no la sabés, dejala vacía."
            numeric
            maxLength={5}
          />
        </>
      ) : (
        <>
          <Options
            draft={draft}
            field="transmission"
            label="Transmisión"
            options={TRANSMISSION_LABELS}
            required
          />
          <Options draft={draft} field="fuel" label="Combustible" options={FUEL_LABELS} required />
          <Options
            draft={draft}
            field="documents_up_to_date"
            label="¿Tiene los papeles al día?"
            options={{ yes: 'Sí', no: 'No' }}
          />
          <Options draft={draft} field="drivetrain" label="Tracción" options={DRIVETRAIN_LABELS} />
          <Text
            draft={draft}
            field="engine_cc"
            label="Cilindrada en cm³"
            hint="Está en la tarjeta de propiedad. Si no la sabés, dejala vacía."
            numeric
            maxLength={6}
          />
          <Text draft={draft} field="color" label="Color" maxLength={40} />
        </>
      )}
    </div>
  )
}

export function StateStep({ kind, draft }: StepProps) {
  const { values, change } = draft
  const usage = kind === 'machinery' ? 'hours_used' : 'mileage_km'
  const unknown = values.usage_unknown === 'yes'
  const guide = CATEGORY_GUIDES[kind]
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <Choices
        draft={draft}
        field="operating_state"
        legend="¿Funciona?"
        options={OPERATING_STATE_LABELS}
        required
      />
      <Choices
        draft={draft}
        field="condition"
        legend="¿Cómo está en general?"
        options={CONDITION_LABELS}
        required
      />
      <div className="flex flex-col gap-3">
        <FormField
          id={usage}
          label={guide.usageLabel}
          hint={guide.usageHint}
          error={draft.errors[usage]}
          required={!unknown}
        >
          <Input
            value={unknown ? '' : values[usage]}
            onChange={(e) => change({ [usage]: e.target.value })}
            disabled={unknown}
            inputMode="numeric"
            autoComplete="off"
            maxLength={12}
          />
        </FormField>
        <Checkbox
          id="usage_unknown"
          label={
            kind === 'machinery'
              ? 'No sé las horas o el horómetro no funciona. Se publica como «Sin informar».'
              : 'No sé el kilometraje o el tablero no funciona. Se publica como «Sin informar».'
          }
          checked={unknown}
          onChange={(e) =>
            change({
              usage_unknown: e.target.checked ? 'yes' : '',
              ...(e.target.checked ? { [usage]: '' } : {}),
            })
          }
        />
      </div>
      <Choices
        draft={draft}
        field="maintenance"
        legend="¿Tenés registros de mantenimiento?"
        options={MAINTENANCE_LABELS}
      />
      <div className="flex flex-col gap-3">
        <FormField
          id="known_defects"
          label="Defectos que conocés"
          hint="Uno por línea: golpes, fugas, desgaste. Se publican, así nadie se sorprende en la visita."
          error={draft.errors.known_defects}
          required={values.no_known_defects !== 'yes'}
        >
          <Textarea
            value={values.known_defects}
            onChange={(e) => change({ known_defects: e.target.value })}
            disabled={values.no_known_defects === 'yes'}
            maxLength={2000}
          />
        </FormField>
        <Checkbox
          id="no_known_defects"
          label="No conozco ningún defecto."
          checked={values.no_known_defects === 'yes'}
          onChange={(e) =>
            change({
              no_known_defects: e.target.checked ? 'yes' : '',
              ...(e.target.checked ? { known_defects: '' } : {}),
            })
          }
        />
      </div>
    </div>
  )
}

export function PriceStep({ kind, draft }: StepProps) {
  const { values, change } = draft
  const title = suggestTitle(values)
  const description = suggestDescription(kind, values)
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <div className="flex flex-col gap-4">
        <Text
          draft={draft}
          field="asking_price_cop"
          label="Precio que pedís, en pesos colombianos"
          hint="Sin centavos. Si todavía no lo definiste, dejalo vacío y sale «Precio a consultar»."
          numeric
          maxLength={20}
        />
        <Checkbox
          id="price_visibility"
          label="Mostrar el precio en la publicación. Si no lo marcás, sale «Precio a consultar»."
          checked={values.price_visibility === 'shown'}
          disabled={!values.asking_price_cop.trim()}
          onChange={(e) => change({ price_visibility: e.target.checked ? 'shown' : 'on_request' })}
        />
      </div>
      <div className="flex flex-col items-start gap-1">
        <div className="w-full">
          <Text
            draft={draft}
            field="title"
            label="Título"
            hint="Lo primero que lee un comprador."
            maxLength={120}
            required
          />
        </div>
        {title && title !== values.title ? (
          <Button variant="ghost" onClick={() => change({ title })} className="-ml-5 text-left">
            Usar: {title}
          </Button>
        ) : null}
      </div>
      <div className="flex flex-col items-start gap-1">
        <div className="w-full">
          <FormField
            id="description"
            label="Descripción"
            hint="Contá para qué se usó y qué incluye. No pongas teléfonos ni direcciones."
            error={draft.errors.description}
          >
            <Textarea
              value={values.description}
              onChange={(e) => change({ description: e.target.value })}
              maxLength={4000}
              rows={8}
            />
          </FormField>
        </div>
        {description && description !== values.description ? (
          <Button
            variant="ghost"
            className="-ml-5"
            onClick={() => {
              if (
                !values.description.trim() ||
                window.confirm('¿Reemplazamos tu descripción por la armada con tus respuestas?')
              )
                change({ description })
            }}
          >
            Armarla con lo que ya respondí
          </Button>
        ) : null}
      </div>
      <FormField
        id="owner_note"
        label="Algo más para el equipo"
        hint="No se publica. Por ejemplo: horarios para verlo o dudas."
      >
        <Textarea
          value={values.owner_note}
          onChange={(e) => change({ owner_note: e.target.value })}
          maxLength={1000}
        />
      </FormField>
    </div>
  )
}
