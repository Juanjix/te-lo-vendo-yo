'use client'

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from 'react'
import { SELLER_REQUEST_CONSENT } from '@/config/consents'
import type { InquiryState } from '@/features/leads/actions'
import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Checkbox, Input, Select, Textarea } from '@/ui/form-controls'
import { TextLink } from '@/ui/TextLink'
import { sendSellerRequest } from './actions'

/** Request for help to sell: only what is needed to call back. */
export function SellerRequestForm({ whatsappUrl }: { whatsappUrl: string | null }) {
  const [state, dispatch, pending] = useActionState(sendSellerRequest, {
    status: 'editing',
  } satisfies InquiryState as InquiryState)
  const form = useRef<HTMLFormElement>(null)
  const result = useRef<HTMLDivElement>(null)
  // One key per request: a double tap or a retry without signal cannot create two.
  const key = useRef('')
  const { errors = {} } = state

  useEffect(() => {
    if (state.status === 'received') result.current?.focus()
    if (state.status === 'failed')
      (
        form.current?.querySelector<HTMLElement>('[aria-invalid="true"]') ??
        form.current?.querySelector<HTMLElement>('[role="alert"]')
      )?.focus()
  }, [state])

  if (state.status === 'received')
    return (
      <div
        ref={result}
        tabIndex={-1}
        role="status"
        className="border-success bg-success-bg flex flex-col gap-3 border-l-4 p-4"
        data-testid="request-received"
      >
        <p className="text-lg font-bold">Recibimos tu pedido</p>
        <p>
          Una persona del equipo te va a llamar. Tu número de pedido es{' '}
          <strong className="font-mono">{state.reference}</strong>.
        </p>
        {whatsappUrl ? (
          <p>
            <TextLink href={whatsappUrl} external>
              Escribir también por WhatsApp
            </TextLink>
          </p>
        ) : null}
      </div>
    )

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    key.current ||= crypto.randomUUID()
    const data = new FormData(event.currentTarget)
    data.set('key', key.current)
    startTransition(() => dispatch(data))
  }
  return (
    <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-5">
      {state.message ? (
        <p
          role="alert"
          tabIndex={-1}
          className="border-danger bg-danger-bg border-l-4 px-3 py-2 text-sm font-semibold"
        >
          {state.message}
        </p>
      ) : null}
      <div className="hidden" aria-hidden="true">
        <label>
          No completes este campo
          <input name="asunto_2" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <FormField id="request-kind" label="Qué querés vender" required error={errors.kind}>
        <Select name="kind" defaultValue="">
          <option value="">Elegí una opción</option>
          <option value="machinery">Maquinaria o equipo de construcción</option>
          <option value="vehicle">Carro o camioneta</option>
        </Select>
      </FormField>
      <FormField
        id="request-description"
        label="Contanos qué es"
        required
        hint="Con la marca, el modelo y el año alcanza."
        error={errors.description}
      >
        <Textarea name="description" maxLength={300} className="min-h-20" />
      </FormField>
      <FormField id="request-name" label="Tu nombre" required error={errors.name}>
        <Input name="name" autoComplete="name" maxLength={80} />
      </FormField>
      <FormField id="request-phone" label="Celular" required error={errors.phone}>
        <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={25} />
      </FormField>
      <FormField id="request-city" label="Ciudad donde está" error={errors.city}>
        <Input name="city" autoComplete="address-level2" maxLength={80} />
      </FormField>
      <div className="flex flex-col gap-1">
        <Checkbox
          id="request-consent"
          name="consent"
          label={SELLER_REQUEST_CONSENT.text}
          aria-invalid={errors.consent ? true : undefined}
          aria-describedby={errors.consent ? 'request-consent-error' : undefined}
        />
        {errors.consent ? (
          <p id="request-consent-error" className="text-danger text-sm font-medium">
            ✕ {errors.consent}
          </p>
        ) : null}
      </div>
      <div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? 'Enviando…' : 'Pedir que me llamen'}
        </Button>
      </div>
    </form>
  )
}
