'use client'

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from 'react'
import { INQUIRY_CONSENT } from '@/config/consents'
import { INTEREST_LABELS } from '@/domain/leads/inquiry'
import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Checkbox, Input, Select, Textarea } from '@/ui/form-controls'
import { sendInquiry, type InquiryState } from './actions'
import { WhatsAppLink } from './WhatsAppLink'

/** Short inquiry. It is stored first; WhatsApp is offered afterwards, as an extra. */
export function InquiryForm({ slug, whatsappUrl }: { slug: string; whatsappUrl: string | null }) {
  const [state, dispatch, pending] = useActionState(sendInquiry, {
    status: 'editing',
  } satisfies InquiryState as InquiryState)
  const form = useRef<HTMLFormElement>(null)
  const result = useRef<HTMLDivElement>(null)
  // One key per inquiry: a double tap or a retry without signal cannot create two.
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
        data-testid="inquiry-received"
      >
        <p className="text-lg font-bold">Recibimos tu consulta</p>
        <p>
          Una persona del equipo te va a contactar. Tu número de consulta es{' '}
          <strong className="font-mono" data-testid="inquiry-reference">
            {state.reference}
          </strong>
          .
        </p>
        {whatsappUrl ? (
          <>
            <WhatsAppLink href={whatsappUrl} slug={slug} secondary>
              Seguir por WhatsApp
            </WhatsAppLink>
            <p className="text-ink-muted text-sm">
              Es opcional: la consulta ya quedó registrada. Se abre WhatsApp con un mensaje escrito
              que podés cambiar.
            </p>
          </>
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
    <form ref={form} noValidate onSubmit={submit} className="flex flex-col gap-4">
      {state.message ? (
        <p
          role="alert"
          tabIndex={-1}
          className="border-danger bg-danger-bg border-l-4 px-3 py-2 text-sm font-semibold"
        >
          {state.message}
        </p>
      ) : null}
      <input type="hidden" name="slug" value={slug} />
      <div className="hidden" aria-hidden="true">
        <label>
          No completes este campo
          <input name="asunto_2" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <FormField id="inquiry-interest" label="Qué necesitás" required>
        <Select name="interest" defaultValue="information">
          {Object.entries(INTEREST_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Select>
      </FormField>
      <FormField id="inquiry-name" label="Tu nombre" required error={errors.name}>
        <Input name="name" autoComplete="name" maxLength={80} />
      </FormField>
      <FormField id="inquiry-phone" label="Celular" required error={errors.phone}>
        <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={25} />
      </FormField>
      <FormField id="inquiry-message" label="Mensaje" error={errors.message}>
        <Textarea name="message" maxLength={600} className="min-h-20" />
      </FormField>
      <div className="flex flex-col gap-1">
        <Checkbox
          id="inquiry-consent"
          name="consent"
          label={INQUIRY_CONSENT.text}
          aria-invalid={errors.consent ? true : undefined}
          aria-describedby={errors.consent ? 'inquiry-consent-error' : undefined}
        />
        {errors.consent ? (
          <p id="inquiry-consent-error" className="text-danger text-sm font-medium">
            ✕ {errors.consent}
          </p>
        ) : null}
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? 'Enviando…' : 'Enviar consulta'}
      </Button>
    </form>
  )
}
