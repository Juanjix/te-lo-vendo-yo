'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/ui/Button'
import { Checkbox, Input, Textarea } from '@/ui/form-controls'
import { FormField } from '@/ui/FormField'
import { ErrorSummary } from '../prototype/ErrorSummary'
import { SimulationControls, type SimulatedOutcome } from '../prototype/SimulationControls'
import { validateBuyerInquiry, type BuyerInquiryErrors, type BuyerInquiryValues } from './model'

const empty: BuyerInquiryValues = { name: '', phone: '', message: '', consent: false }
const ORDER = ['name', 'phone', 'message', 'consent'] as const

/** Minimal buyer inquiry — NON-OPERATIONAL PROTOTYPE. Simulated in memory; nothing is sent. */
export function BuyerInquiryForm({ referenceCode }: { referenceCode: string }) {
  const [values, setValues] = useState(empty)
  const [errors, setErrors] = useState<BuyerInquiryErrors>({})
  const [status, setStatus] = useState<'editing' | 'submitting' | 'success' | 'error'>('editing')
  const [outcome, setOutcome] = useState<SimulatedOutcome>('success')
  const summaryRef = useRef<HTMLDivElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  // Move focus to the outcome message once it is rendered (success replaces the form).
  useEffect(() => {
    if (status === 'success' || status === 'error') resultRef.current?.focus()
  }, [status])
  const id = (field: string) => `consulta-${field}`

  const set = <K extends keyof BuyerInquiryValues>(field: K, value: BuyerInquiryValues[K]) => {
    setValues((previous) => ({ ...previous, [field]: value }))
    if (errors[field]) setErrors((previous) => ({ ...previous, [field]: undefined }))
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const found = validateBuyerInquiry(values)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setStatus('submitting')
    window.setTimeout(() => {
      setStatus(outcome)
    }, 500)
  }

  if (status === 'success') {
    return (
      <div
        ref={resultRef}
        tabIndex={-1}
        role="status"
        className="border-success bg-success-bg flex flex-col gap-2 border-2 p-5"
      >
        <p className="text-success font-mono text-xs tracking-label uppercase">
          Simulación · nada fue enviado
        </p>
        <p className="font-semibold">
          Así se vería la confirmación de tu consulta por {referenceCode}.
        </p>
        <Button
          variant="ghost"
          onClick={() => {
            setValues(empty)
            setStatus('editing')
          }}
        >
          Hacer otra consulta
        </Button>
      </div>
    )
  }

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-busy={status === 'submitting'}
      className="flex flex-col gap-4"
    >
      <ErrorSummary
        ref={summaryRef}
        errors={ORDER.flatMap((field) =>
          errors[field] ? [{ fieldId: id(field), message: errors[field] }] : [],
        )}
      />
      {status === 'error' ? (
        <div
          ref={resultRef}
          tabIndex={-1}
          role="alert"
          className="border-danger bg-danger-bg border-2 p-4 text-sm"
        >
          <p className="text-danger font-semibold">
            No pudimos registrar tu consulta (simulado). Tus datos siguen aquí.
          </p>
        </div>
      ) : null}
      <FormField id={id('name')} label="Tu nombre" error={errors.name} required>
        <Input
          value={values.name}
          onChange={(e) => set('name', e.target.value)}
          autoComplete="name"
          maxLength={80}
        />
      </FormField>
      <FormField id={id('phone')} label="Celular (WhatsApp)" error={errors.phone} required>
        <Input
          value={values.phone}
          onChange={(e) => set('phone', e.target.value)}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          maxLength={25}
        />
      </FormField>
      <FormField id={id('message')} label="Mensaje" error={errors.message}>
        <Textarea
          value={values.message}
          onChange={(e) => set('message', e.target.value)}
          maxLength={600}
          className="min-h-20"
        />
      </FormField>
      <Checkbox
        id={id('consent')}
        checked={values.consent}
        onChange={(e) => set('consent', e.target.checked)}
        aria-invalid={errors.consent ? true : undefined}
        aria-describedby={errors.consent ? `${id('consent')}-error` : undefined}
        label="Autorizo que me contacten sobre este activo."
      />
      {errors.consent ? (
        <p id={`${id('consent')}-error`} className="text-danger text-sm font-medium">
          <span aria-hidden="true">✕ </span>
          {errors.consent}
        </p>
      ) : null}
      <SimulationControls name="buyer-outcome" value={outcome} onChange={setOutcome} />
      <Button type="submit" disabled={status === 'submitting'}>
        {status === 'submitting' ? 'Enviando (simulado)…' : 'Enviar consulta'}
      </Button>
    </form>
  )
}
