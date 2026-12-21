'use client'

import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Input, Select } from '@/ui/form-controls'
import { createAsset } from './actions'
import { FormMessage } from './FormMessage'
import { useFormAction } from './useFormAction'

export function NewAssetForm({
  categories,
}: {
  categories: readonly { code: string; label: string; kind: 'machinery' | 'vehicle' }[]
}) {
  const { state, pending, onSubmit } = useFormAction(createAsset)
  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-xl flex-col gap-6">
      <FormMessage state={state} />
      <FormField
        id="category"
        label="Qué es"
        required
        error={state.errors?.category}
        hint="Define qué datos te vamos a pedir. No se puede cambiar después."
      >
        <Select name="category" defaultValue="">
          <option value="">Elegí una categoría</option>
          {(['machinery', 'vehicle'] as const).map((kind) => (
            <optgroup key={kind} label={kind === 'machinery' ? 'Maquinaria' : 'Vehículos'}>
              {categories
                .filter((c) => c.kind === kind)
                .map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
            </optgroup>
          ))}
        </Select>
      </FormField>
      <FormField
        id="title"
        label="Título comercial"
        required
        error={state.errors?.title}
        hint="Lo que va a leer el comprador. Ejemplo: Excavadora sobre orugas de 20 toneladas"
      >
        <Input name="title" maxLength={120} autoComplete="off" />
      </FormField>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Creando…' : 'Crear borrador'}
        </Button>
      </div>
    </form>
  )
}
