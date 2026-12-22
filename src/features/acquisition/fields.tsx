import { Field } from '@/features/commerce/forms'

export interface ProspectDetails {
  readonly contact_name?: string | null
  readonly email?: string | null
  readonly location?: string | null
  readonly source_reference?: string | null
  readonly machine_count?: number | null
  readonly machine_types?: string | null
  readonly notes?: string | null
}

/** What is known of the owner beyond the quick entry. Only what the work needs. */
export function ProspectDetailFields({ defaults = {} }: { defaults?: ProspectDetails }) {
  const value = (v: string | number | null | undefined) =>
    v === null || v === undefined ? undefined : String(v)
  return (
    <>
      <Field
        name="contact_name"
        label="Persona de contacto"
        optionalLabel="si es una empresa"
        maxLength={80}
        defaultValue={value(defaults.contact_name)}
      />
      <Field
        name="email"
        label="Correo"
        type="email"
        maxLength={160}
        defaultValue={value(defaults.email)}
      />
      <Field
        name="location"
        label="Ubicación"
        maxLength={120}
        placeholder="Municipio y departamento"
        defaultValue={value(defaults.location)}
      />
      <div className="grid grid-cols-3 gap-3">
        <Field
          name="machine_count"
          label="Máquinas"
          optionalLabel="aprox."
          inputMode="numeric"
          maxLength={3}
          defaultValue={value(defaults.machine_count)}
        />
        <div className="col-span-2">
          <Field
            name="machine_types"
            label="De qué tipo"
            maxLength={200}
            placeholder="Retroexcavadora, volqueta"
            defaultValue={value(defaults.machine_types)}
          />
        </div>
      </div>
      <Field
        name="source_reference"
        label="Publicación o referencia"
        optionalLabel="dónde se lo vio"
        maxLength={300}
        hint="El enlace o la descripción de la publicación. No copies datos de otras personas."
        defaultValue={value(defaults.source_reference)}
      />
      <Field
        name="notes"
        label="Notas"
        rows
        maxLength={1000}
        defaultValue={value(defaults.notes)}
      />
    </>
  )
}
