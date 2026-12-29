'use client'

import { useRef, useState } from 'react'
import { FIELD_TARGETS } from '@/domain/listing/corrections'
import type { OwnerField } from '@/domain/listing/owner-draft'
import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Select, Textarea } from '@/ui/form-controls'
import { requestCorrections } from './actions'
import { FormMessage } from './FormMessage'
import { useFormAction } from './useFormAction'

/** Composer of itemised corrections: each one names the field or the photo. */
export function CorrectionsForm({
  assetId,
  revisionId,
  kind,
  slots,
}: {
  assetId: string
  revisionId: string
  kind: 'machinery' | 'vehicle'
  slots: readonly { id: string; title: string }[]
}) {
  const { state, pending, onSubmit } = useFormAction(requestCorrections)
  const [rows, setRows] = useState([0])
  const next = useRef(1)
  const other: readonly OwnerField[] =
    kind === 'machinery'
      ? ['mileage_km', 'transmission', 'fuel', 'drivetrain', 'engine_cc', 'color']
      : ['hours_used', 'operating_weight_kg', 'attachments', 'engine_model', 'net_power_kw']
  const fields = Object.entries(FIELD_TARGETS).filter(([k]) => !other.includes(k as OwnerField))
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" data-testid="corrections-form">
      <input type="hidden" name="asset_id" value={assetId} />
      <input type="hidden" name="revision_id" value={revisionId} />
      <FormMessage state={state} />
      {rows.map((row, index) => (
        <fieldset key={row} className="border-line flex flex-col gap-3 border-l-4 pl-4">
          <legend className="sr-only">Corrección {index + 1}</legend>
          <FormField id={`target-${row}`} label={`${index + 1}. Qué hay que corregir`} required>
            <Select name="target" defaultValue="">
              <option value="">Elegí un dato o una foto</option>
              <optgroup label="Datos">
                {fields.map(([key, target]) => (
                  <option key={key} value={`field:${key}`}>
                    {target.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Fotos">
                {slots.map((slot) => (
                  <option key={slot.id} value={`photo:${slot.id}`}>
                    {slot.title}
                  </option>
                ))}
              </optgroup>
              <option value="general">Otra cosa</option>
            </Select>
          </FormField>
          <FormField id={`correction-${row}`} label="Qué le pedís" required>
            <Textarea name="correction" maxLength={500} className="min-h-20" />
          </FormField>
          {rows.length > 1 ? (
            <div>
              <Button
                variant="ghost"
                className="-ml-5"
                onClick={() => setRows((all) => all.filter((r) => r !== row))}
              >
                Quitar este punto
              </Button>
            </div>
          ) : null}
        </fieldset>
      ))}
      {rows.length < 30 ? (
        <div>
          <Button variant="secondary" onClick={() => setRows((all) => [...all, next.current++])}>
            Agregar otro punto
          </Button>
        </div>
      ) : null}
      <FormField id="corrections-message" label="Mensaje general para el propietario">
        <Textarea name="message" maxLength={2000} className="min-h-20" />
      </FormField>
      <FormField id="internal_note" label="Nota interna" hint="No la ve el propietario.">
        <Textarea name="internal_note" maxLength={2000} className="min-h-20" />
      </FormField>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Enviando…' : 'Pedir correcciones'}
        </Button>
      </div>
    </form>
  )
}
