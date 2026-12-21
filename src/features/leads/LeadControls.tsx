'use client'

import type { LeadStatus } from '@/domain/leads/inquiry'
import { FormMessage } from '@/features/inventory/FormMessage'
import { useFormAction } from '@/features/inventory/useFormAction'
import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Textarea } from '@/ui/form-controls'
import { updateLead } from './staff-actions'

export function LeadControls({
  id,
  status,
  noteCount,
  managed = false,
}: {
  id: string
  status: LeadStatus
  noteCount: number
  /** With an opportunity, the state is followed there: here only notes remain. */
  managed?: boolean
}) {
  const { state, pending, onSubmit } = useFormAction(updateLead)
  const button = (name: string, label: string, variant: 'primary' | 'secondary' = 'secondary') => (
    <Button type="submit" name="do" value={name} variant={variant} disabled={pending}>
      {label}
    </Button>
  )
  return (
    <div className="bg-paper-raised flex flex-col gap-5 p-5">
      <FormMessage state={state} />
      {managed ? null : (
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <input type="hidden" name="lead" value={id} />
          <h2 className="text-xl">Seguimiento</h2>
          {status === 'new' ? (
            <p className="text-ink-muted text-sm">
              Marcala como contactada cuando hayas hablado con la persona, no antes.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {status === 'new' ? button('contacted', 'Ya hablé con la persona', 'primary') : null}
            {status === 'archived'
              ? button('new', 'Volver a la bandeja')
              : button('archived', 'Archivar')}
          </div>
        </form>
      )}
      {/* A stored note empties the field, so nobody saves it twice. */}
      <form key={noteCount} onSubmit={onSubmit} className="flex flex-col gap-3">
        <input type="hidden" name="lead" value={id} />
        <FormField
          id="note"
          label="Agregar una nota"
          optionalLabel="solo la ve el equipo"
          hint="Lo mínimo para seguir la conversación. Sin documentos ni datos sensibles."
          error={state.errors?.note}
        >
          <Textarea name="note" maxLength={1000} className="min-h-20" />
        </FormField>
        <div>{button('note', 'Guardar la nota')}</div>
      </form>
    </div>
  )
}
