'use client'

import { useState, type ReactNode } from 'react'
import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Input, Textarea } from '@/ui/form-controls'
import { runWorkflow, type ActionState } from './actions'
import { FormMessage } from './FormMessage'
import { useFormAction } from './useFormAction'

export interface WorkflowView {
  readonly assetId: string
  readonly revisionId: string
  readonly revisionStatus: 'draft' | 'submitted' | 'changes_requested' | 'approved' | 'rejected'
  readonly availability: 'available' | 'reserved' | 'sold' | 'withdrawn'
  readonly managedByStaff: boolean
  readonly authorization: {
    readonly reference: string
    readonly detail: string
    readonly current: boolean
  } | null
  readonly published: boolean
  /** The latest version is the one the public sees. */
  readonly latestIsPublished: boolean
  readonly hasStalePhotos: boolean
}

function Step({ title, state, children }: { title: string; state: string; children?: ReactNode }) {
  return (
    <section className="border-line flex flex-col gap-3 border-t py-4 first:border-t-0 first:pt-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-base font-bold">{title}</h3>
        <p className="text-sm font-semibold">{state}</p>
      </div>
      {children}
    </section>
  )
}

/**
 * The four separate decisions, in order: review, commercial authorization, publication,
 * availability. Only offers what the current state allows; the database is the one that enforces it.
 */
export function WorkflowPanel({ view }: { view: WorkflowView }) {
  const { state, pending, onSubmit } = useFormAction(runWorkflow)
  const [confirming, setConfirming] = useState<string | null>(null)
  const archived = view.availability === 'withdrawn'
  const closed = archived || view.availability === 'sold'

  const action = (name: string, label: string, variant: 'primary' | 'secondary' = 'secondary') => (
    <Button type="submit" name="do" value={name} variant={variant} disabled={pending}>
      {label}
    </Button>
  )
  /** Irreversible steps ask once more, inline. */
  const confirm = (name: string, label: string, question: string) =>
    confirming === name ? (
      <div
        role="group"
        aria-label={question}
        className="border-danger flex flex-col gap-3 border-l-4 pl-4"
      >
        <p className="text-sm font-semibold">{question}</p>
        <div className="flex flex-wrap gap-2">
          {action(name, `Sí, ${label.toLowerCase()}`)}
          <Button variant="ghost" onClick={() => setConfirming(null)}>
            Cancelar
          </Button>
        </div>
      </div>
    ) : (
      <div>
        <Button variant="secondary" disabled={pending} onClick={() => setConfirming(name)}>
          {label}
        </Button>
      </div>
    )

  return (
    <div className="bg-paper-raised flex flex-col gap-4 p-5" data-testid="workflow">
      <h2 className="text-xl">Camino a la publicación</h2>
      <FormMessage state={state as ActionState} />
      <form
        noValidate
        onSubmit={(event) => {
          setConfirming(null)
          onSubmit(event)
        }}
        className="flex flex-col"
        key={`${view.revisionId}-${view.revisionStatus}-${view.availability}-${view.published}-${view.authorization?.reference}`}
      >
        <input type="hidden" name="asset_id" value={view.assetId} />
        <input type="hidden" name="revision_id" value={view.revisionId} />

        <Step
          title="1. Revisión"
          state={
            {
              draft: 'Borrador',
              changes_requested: 'Hay que corregir',
              submitted: 'Esperando decisión',
              approved: 'Aprobada',
              rejected: 'Rechazada',
            }[view.revisionStatus]
          }
        >
          {view.revisionStatus === 'draft' || view.revisionStatus === 'changes_requested' ? (
            <p className="text-ink-muted text-sm">
              {view.managedByStaff
                ? 'Completá los datos y las fotos, y enviala desde el formulario.'
                : 'La está editando su propietario.'}
            </p>
          ) : null}
          {view.revisionStatus === 'submitted' ? (
            <>
              <div>{action('approve', 'Aprobar versión', 'primary')}</div>
              <FormField
                id="message"
                label="Motivo"
                optionalLabel={
                  view.managedByStaff
                    ? 'obligatorio para devolver o rechazar'
                    : 'obligatorio para rechazar; lo lee el propietario'
                }
                error={state.errors?.message}
              >
                <Textarea name="message" maxLength={2000} className="min-h-20" />
              </FormField>
              {view.managedByStaff ? null : (
                <p className="text-sm">
                  Para pedir cambios usá{' '}
                  <a href="#correcciones" className="font-semibold underline underline-offset-4">
                    Pedir correcciones
                  </a>
                  : le muestran qué dato o foto arreglar.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {view.managedByStaff ? action('request-changes', 'Pedir correcciones') : null}
                {action('reject', 'Rechazar')}
              </div>
            </>
          ) : null}
          {(view.revisionStatus === 'approved' || view.revisionStatus === 'rejected') &&
          view.managedByStaff &&
          !closed ? (
            <div>{action('new-version', 'Editar en una versión nueva')}</div>
          ) : null}
        </Step>

        <Step
          title="2. Autorización comercial"
          state={!view.authorization ? 'Falta' : view.authorization.current ? 'Vigente' : 'Vencida'}
        >
          {view.authorization ? (
            <>
              <p className="text-sm">
                <span className="font-mono">{view.authorization.reference}</span>
                <br />
                <span className="text-ink-muted">{view.authorization.detail}</span>
              </p>
              {confirm(
                'revoke-authorization',
                'Revocar autorización',
                view.published
                  ? '¿Revocar? La publicación se retira en el acto.'
                  : '¿Revocar la autorización?',
              )}
            </>
          ) : archived ? null : (
            <>
              <FormField
                id="agreement_reference"
                label="Referencia del acuerdo"
                required
                error={state.errors?.agreement_reference}
                hint="Dónde está la autorización firmada por el propietario. Sin condiciones ni datos personales."
              >
                <Input name="agreement_reference" maxLength={120} autoComplete="off" />
              </FormField>
              <FormField id="valid_until" label="Vence el" error={state.errors?.valid_until}>
                <Input name="valid_until" type="date" />
              </FormField>
              <div>{action('authorize', 'Registrar autorización')}</div>
            </>
          )}
        </Step>

        <Step
          title="3. Publicación"
          state={
            !view.published
              ? 'No es pública'
              : !view.authorization?.current
                ? 'Oculta'
                : view.latestIsPublished
                  ? 'Publicada'
                  : 'Hay una versión más nueva'
          }
        >
          {view.revisionStatus === 'approved' && !view.latestIsPublished && !closed ? (
            view.authorization?.current ? (
              <div>
                {action(
                  'publish',
                  view.published ? 'Publicar esta versión' : 'Publicar',
                  'primary',
                )}
              </div>
            ) : (
              <p className="text-ink-muted text-sm">
                Para publicar falta la autorización comercial.
              </p>
            )
          ) : null}
          {view.published && !view.authorization?.current ? (
            <p className="text-ink-muted text-sm">
              Venció la autorización y nadie la ve. Para volver a mostrarla: revocá la vencida,
              registrá la nueva y publicá.
            </p>
          ) : null}
          {view.published ? <div>{action('withdraw', 'Retirar de la publicación')}</div> : null}
          {view.hasStalePhotos ? (
            <div>{action('clean-photos', 'Limpiar fotos retiradas')}</div>
          ) : null}
        </Step>

        <Step
          title="4. Disponibilidad"
          state={
            {
              available: 'Disponible',
              reserved: 'Reservado',
              sold: 'Vendido',
              withdrawn: 'Archivado',
            }[view.availability]
          }
        >
          {closed ? (
            <p className="text-ink-muted text-sm">
              {archived
                ? 'Es un estado final y no se puede cambiar.'
                : 'Es un estado final. Si la venta se confirmó desde una oportunidad, se corrige o se anula en Ventas.'}
            </p>
          ) : (
            <>
              <div>
                {view.availability === 'available'
                  ? action('reserved', 'Marcar como reservado')
                  : action('available', 'Volver a disponible')}
              </div>
              <p className="text-ink-muted text-sm">
                Si lo vendió el equipo, confirmá la venta desde la oportunidad del comprador. Este
                botón es para lo que se vendió por fuera: no guarda precio ni comprador.
              </p>
              {confirm(
                'sold',
                'Marcar como vendido',
                '¿Marcar como vendido? No se puede deshacer.',
              )}
              {confirm(
                'withdrawn',
                'Archivar',
                '¿Archivar? Se retira de la publicación y no se puede deshacer.',
              )}
            </>
          )}
        </Step>
      </form>
    </div>
  )
}
