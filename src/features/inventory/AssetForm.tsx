'use client'

import { useEffect, useState, type ReactNode } from 'react'
import {
  CONDITION_LABELS,
  DRIVETRAIN_LABELS,
  FUEL_LABELS,
  TRANSMISSION_LABELS,
} from '@/domain/inventory/labels'
import { COLOMBIAN_DEPARTMENTS } from '@/domain/smart-listing/categories'
import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Input, Select, Textarea } from '@/ui/form-controls'
import { saveDraft } from './actions'
import { FormMessage } from './FormMessage'
import { useFormAction } from './useFormAction'

export type AssetFormValues = Readonly<Record<string, string>>

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <fieldset className="border-ink flex flex-col gap-5 border-t-2 pt-5">
      <legend className="float-left w-full text-xl font-bold">{title}</legend>
      {note ? <p className="text-ink-muted clear-both text-sm">{note}</p> : null}
      <div className="clear-both grid gap-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  )
}

function Options({ labels, empty }: { labels: Readonly<Record<string, string>>; empty: string }) {
  return (
    <>
      <option value="">{empty}</option>
      {Object.entries(labels).map(([value, label]) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </>
  )
}

/** Draft editor. «Required» means required to send to review: a draft can be saved incomplete. */
export function AssetForm({
  assetId,
  revisionId,
  version,
  kind,
  values: v,
}: {
  assetId: string
  revisionId: string
  version: string
  kind: 'machinery' | 'vehicle'
  values: AssetFormValues
}) {
  const { state, pending, onSubmit } = useFormAction(saveDraft, { ok: true, message: '', version })
  const [dirty, setDirty] = useState(false)
  const error = (key: string) => state.errors?.[key]
  const machinery = kind === 'machinery'

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  useEffect(() => {
    if (state.errors) document.querySelector<HTMLElement>('#editor [aria-invalid="true"]')?.focus()
  }, [state])

  return (
    <form
      id="editor"
      noValidate
      onChange={() => setDirty(true)}
      onSubmit={(event) => {
        setDirty(false)
        onSubmit(event)
      }}
      className="flex flex-col gap-10"
    >
      <input type="hidden" name="asset_id" value={assetId} />
      <input type="hidden" name="revision_id" value={revisionId} />
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="version" value={state.version ?? version} />

      <Section
        title="Qué es"
        note="Los campos con * hacen falta para enviar a revisión. Podés guardar el borrador incompleto."
      >
        <div className="sm:col-span-2">
          <FormField id="title" label="Título comercial" required error={error('title')}>
            <Input name="title" defaultValue={v.title} maxLength={120} />
          </FormField>
        </div>
        <FormField id="brand" label="Marca" required error={error('brand')}>
          <Input name="brand" defaultValue={v.brand} maxLength={60} />
        </FormField>
        <FormField id="model" label="Modelo" required error={error('model')}>
          <Input name="model" defaultValue={v.model} maxLength={80} />
        </FormField>
        <FormField id="year" label="Año" required error={error('year')}>
          <Input name="year" defaultValue={v.year} inputMode="numeric" maxLength={4} />
        </FormField>
        {machinery ? (
          <>
            <FormField
              id="hours_used"
              label="Horas de trabajo"
              required
              error={error('hours_used')}
              hint="Lo que marca el horómetro"
            >
              <Input name="hours_used" defaultValue={v.hours_used} inputMode="numeric" />
            </FormField>
            <FormField
              id="operating_weight_kg"
              label="Peso operativo (kg)"
              error={error('operating_weight_kg')}
            >
              <Input
                name="operating_weight_kg"
                defaultValue={v.operating_weight_kg}
                inputMode="numeric"
              />
            </FormField>
            <FormField id="attachments" label="Implementos incluidos" error={error('attachments')}>
              <Input name="attachments" defaultValue={v.attachments} maxLength={500} />
            </FormField>
            <FormField
              id="engine_model"
              label="Modelo del motor"
              error={error('engine_model')}
              hint="Solo si está verificado en la placa o la ficha del fabricante"
            >
              <Input name="engine_model" defaultValue={v.engine_model} maxLength={60} />
            </FormField>
            <FormField
              id="net_power_kw"
              label="Potencia neta (kW)"
              error={error('net_power_kw')}
              hint="De la ficha del fabricante. Si no se sabe, dejalo vacío"
            >
              <Input name="net_power_kw" defaultValue={v.net_power_kw} inputMode="numeric" />
            </FormField>
          </>
        ) : (
          <>
            <FormField
              id="mileage_km"
              label="Kilometraje"
              required
              error={error('mileage_km')}
              hint="Lo que marca el tablero"
            >
              <Input name="mileage_km" defaultValue={v.mileage_km} inputMode="numeric" />
            </FormField>
            <FormField id="transmission" label="Transmisión" required error={error('transmission')}>
              <Select name="transmission" defaultValue={v.transmission}>
                <Options labels={TRANSMISSION_LABELS} empty="Elegí una" />
              </Select>
            </FormField>
            <FormField id="fuel" label="Combustible" required error={error('fuel')}>
              <Select name="fuel" defaultValue={v.fuel}>
                <Options labels={FUEL_LABELS} empty="Elegí uno" />
              </Select>
            </FormField>
            <FormField id="drivetrain" label="Tracción" error={error('drivetrain')}>
              <Select name="drivetrain" defaultValue={v.drivetrain}>
                <Options labels={DRIVETRAIN_LABELS} empty="Sin informar" />
              </Select>
            </FormField>
            <FormField
              id="engine_cc"
              label="Cilindrada (cm³)"
              error={error('engine_cc')}
              hint="Si no se sabe, dejalo vacío"
            >
              <Input name="engine_cc" defaultValue={v.engine_cc} inputMode="numeric" />
            </FormField>
            <FormField id="color" label="Color" error={error('color')}>
              <Input name="color" defaultValue={v.color} maxLength={40} />
            </FormField>
          </>
        )}
      </Section>

      <Section title="Estado">
        <FormField id="condition" label="Estado general" required error={error('condition')}>
          <Select name="condition" defaultValue={v.condition}>
            <Options labels={CONDITION_LABELS} empty="Elegí uno" />
          </Select>
        </FormField>
        <div className="sm:col-span-2">
          <FormField
            id="known_defects"
            label="Defectos conocidos"
            error={error('known_defects')}
            hint="Uno por renglón. Se publican tal cual."
          >
            <Textarea name="known_defects" defaultValue={v.known_defects} maxLength={2000} />
          </FormField>
        </div>
        <div className="sm:col-span-2">
          <FormField
            id="description"
            label="Descripción"
            error={error('description')}
            hint="No incluyas teléfonos, direcciones ni datos del propietario."
          >
            <Textarea name="description" defaultValue={v.description} maxLength={4000} rows={6} />
          </FormField>
        </div>
      </Section>

      <Section title="Ubicación y precio">
        <FormField
          id="location_department"
          label="Departamento"
          required
          error={error('location_department')}
        >
          <Select name="location_department" defaultValue={v.location_department}>
            <option value="">Elegí uno</option>
            {COLOMBIAN_DEPARTMENTS.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
        </FormField>
        <FormField
          id="location_city"
          label="Ciudad o municipio"
          required
          error={error('location_city')}
        >
          <Input name="location_city" defaultValue={v.location_city} maxLength={80} />
        </FormField>
        <FormField
          id="asking_price_cop"
          label="Precio pedido (COP)"
          error={error('asking_price_cop')}
          hint="Pesos enteros. Ejemplo: 385.000.000"
        >
          <Input name="asking_price_cop" defaultValue={v.asking_price_cop} inputMode="numeric" />
        </FormField>
        <FormField
          id="price_visibility"
          label="Cómo se muestra el precio"
          optionalLabel="por defecto, a consultar"
        >
          <Select name="price_visibility" defaultValue={v.price_visibility}>
            <option value="on_request">A consultar (no se publica)</option>
            <option value="shown">Mostrar el precio</option>
          </Select>
        </FormField>
      </Section>

      <Section
        title="Datos internos"
        note="Solo los ve el equipo. Nunca aparecen en la ficha pública."
      >
        <FormField
          id="serial_or_vin"
          label={machinery ? 'Número de serie' : 'VIN'}
          error={error('serial_or_vin')}
        >
          <Input
            name="serial_or_vin"
            defaultValue={v.serial_or_vin}
            maxLength={40}
            autoComplete="off"
          />
        </FormField>
        <FormField id="plate" label="Placa" error={error('plate')}>
          <Input name="plate" defaultValue={v.plate} maxLength={10} autoComplete="off" />
        </FormField>
        <FormField id="private_address" label="Dirección exacta" error={error('private_address')}>
          <Input
            name="private_address"
            defaultValue={v.private_address}
            maxLength={200}
            autoComplete="off"
          />
        </FormField>
        {machinery ? null : (
          <FormField id="documents_up_to_date" label="Documentos al día">
            <Select name="documents_up_to_date" defaultValue={v.documents_up_to_date}>
              <option value="">Sin verificar</option>
              <option value="yes">Sí</option>
              <option value="no">No</option>
            </Select>
          </FormField>
        )}
      </Section>

      <div className="border-ink bg-paper sticky bottom-0 flex flex-col gap-3 border-t-2 py-4">
        <FormMessage state={state} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" name="intent" value="save" disabled={pending}>
            {pending ? 'Guardando…' : 'Guardar borrador'}
          </Button>
          <Button type="submit" name="intent" value="submit" variant="secondary" disabled={pending}>
            Guardar y enviar a revisión
          </Button>
          {dirty ? <p className="text-ink-muted text-sm">Hay cambios sin guardar.</p> : null}
        </div>
      </div>
    </form>
  )
}
