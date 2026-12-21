'use client'

import { useActionState, useEffect, useRef } from 'react'
import { removeFactor, startFactor, verifyFactor, type FactorState } from './actions'
import { Button } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Input } from '@/ui/form-controls'

const INITIAL: FactorState = { error: null }

function FactorError({ message }: { message: string | null }) {
  return message ? (
    <p
      role="alert"
      className="border-danger bg-danger-bg border-l-4 px-4 py-3 text-sm font-semibold"
    >
      {message}
    </p>
  ) : null
}

/** Enters the code of an authenticator that is already set up. */
export function CodeForm({
  factors,
  next,
}: {
  factors: readonly { id: string; name: string }[]
  next: string
}) {
  const [state, action, pending] = useActionState(verifyFactor, INITIAL)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (state.error) input.current?.select()
  }, [state])
  return (
    <form action={action} className="flex max-w-sm flex-col gap-5" noValidate>
      <input type="hidden" name="siguiente" value={next} />
      <FactorError message={state.error} />
      {factors.length > 1 ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="pb-1 text-sm font-semibold">Qué autenticador usás</legend>
          {factors.map((factor, index) => (
            <label key={factor.id} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="radio"
                name="factor"
                value={factor.id}
                defaultChecked={index === 0}
                className="accent-ink size-5"
              />
              {factor.name}
            </label>
          ))}
        </fieldset>
      ) : (
        <input type="hidden" name="factor" value={factors[0]?.id ?? ''} />
      )}
      <FormField id="code" label="Código de 6 números" required>
        <Input
          ref={input}
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={7}
          className="tabular text-xl"
        />
      </FormField>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Verificando…' : 'Verificar'}
        </Button>
      </div>
    </form>
  )
}

/** Adds an authenticator app: QR (or typed key) and a first code to prove it works. */
export function EnrolForm({ next, label }: { next: string; label: string }) {
  const [started, start, starting] = useActionState(startFactor, INITIAL)
  const [state, verify, pending] = useActionState(verifyFactor, INITIAL)
  const { enrolment } = started
  if (!enrolment) {
    return (
      <form action={start} className="flex flex-col items-start gap-4">
        <FactorError message={started.error} />
        <Button type="submit" disabled={starting}>
          {starting ? 'Preparando…' : label}
        </Button>
      </form>
    )
  }
  return (
    <form action={verify} className="flex max-w-lg flex-col gap-6" noValidate>
      <input type="hidden" name="siguiente" value={next} />
      <input type="hidden" name="factor" value={enrolment.factorId} />
      <ol className="flex list-decimal flex-col gap-6 pl-5">
        <li>
          <p className="pb-3 font-semibold">
            Escaneá este código con tu app de autenticación (Google Authenticator, Microsoft
            Authenticator u otra).
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element -- one-time data: URI from Auth */}
          <img
            src={enrolment.qr}
            alt="Código QR para la app de autenticación"
            width={200}
            height={200}
            className="border-line border bg-white"
          />
          <details className="pt-3 text-sm">
            <summary className="min-h-11 cursor-pointer py-2 underline underline-offset-4">
              No puedo escanearlo
            </summary>
            <p>Escribí esta clave en la app, como «basada en tiempo»:</p>
            <p className="font-mono break-all select-all" data-testid="factor-secret">
              {enrolment.secret}
            </p>
          </details>
        </li>
        <li className="flex flex-col gap-3">
          <FactorError message={state.error} />
          <FormField id="code" label="Escribí los 6 números que muestra la app" required>
            <Input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              className="tabular text-xl"
            />
          </FormField>
        </li>
      </ol>
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? 'Verificando…' : 'Activar y entrar'}
        </Button>
      </div>
    </form>
  )
}

export function RemoveFactorButton({ id, name }: { id: string; name: string }) {
  const [state, action, pending] = useActionState(removeFactor, INITIAL)
  return (
    <form action={action} className="flex flex-col items-start gap-2">
      <input type="hidden" name="factor" value={id} />
      <Button type="submit" variant="ghost" disabled={pending} aria-label={`Quitar ${name}`}>
        Quitar
      </Button>
      <FactorError message={state.error} />
    </form>
  )
}
