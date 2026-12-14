'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { MACHINERY_CATEGORIES, VEHICLE_TYPES } from '@/domain/assets/catalog'
import { Button } from '@/ui/Button'
import { Checkbox, Input, Select, Textarea } from '@/ui/form-controls'
import { FormField } from '@/ui/FormField'
import { TextLink } from '@/ui/TextLink'
import { cx } from '@/ui/cx'
import { ErrorSummary } from '../prototype/ErrorSummary'
import { SimulationControls, type SimulatedOutcome } from '../prototype/SimulationControls'
import {
  emptySellerIntake,
  SELLER_FIELD_ORDER,
  validateSellerIntake,
  type SellerIntakeErrors,
  type SellerIntakeField,
  type SellerIntakeValues,
} from './model'

type Status = 'editing' | 'submitting' | 'success' | 'error'

const fieldId = (field: SellerIntakeField) => `vender-${field}`

/**
 * Seller acquisition form — NON-OPERATIONAL PROTOTYPE.
 * Submission is simulated in memory: nothing is sent, stored or forwarded to WhatsApp.
 */
export function SellerIntakeForm() {
  const [values, setValues] = useState<SellerIntakeValues>(emptySellerIntake)
  const [errors, setErrors] = useState<SellerIntakeErrors>({})
  const [status, setStatus] = useState<Status>('editing')
  const [outcome, setOutcome] = useState<SimulatedOutcome>('success')
  const summaryRef = useRef<HTMLDivElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)

  // Move focus to the outcome message once it is rendered (success replaces the form).
  useEffect(() => {
    if (status === 'success' || status === 'error') resultRef.current?.focus()
  }, [status])

  const set = <K extends SellerIntakeField>(field: K, value: SellerIntakeValues[K]) => {
    setValues((previous) => ({ ...previous, [field]: value }))
    if (errors[field]) setErrors((previous) => ({ ...previous, [field]: undefined }))
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const found = validateSellerIntake(values)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      setStatus('editing')
      requestAnimationFrame(() => summaryRef.current?.focus())
      return
    }
    setStatus('submitting')
    // Simulated latency. No network request is made.
    window.setTimeout(() => {
      setStatus(outcome)
    }, 600)
  }

  const reset = () => {
    setValues(emptySellerIntake)
    setErrors({})
    setStatus('editing')
  }

  const summary = SELLER_FIELD_ORDER.flatMap((field) => {
    const message = errors[field]
    return message ? [{ fieldId: fieldId(field), message }] : []
  })

  if (status === 'success') {
    return (
      <div
        ref={resultRef}
        tabIndex={-1}
        role="status"
        className="border-success bg-success-bg flex flex-col gap-4 border-2 p-6 sm:p-8"
        data-testid="seller-success"
      >
        <p className="text-success font-mono text-xs tracking-label uppercase">
          Simulación · nada fue enviado
        </p>
        <h3 className="text-2xl">Así se vería la confirmación</h3>
        <p className="max-w-text">
          En la versión real, tu solicitud quedaría <strong>guardada primero</strong> y recién
          después te ofreceríamos seguir la conversación por WhatsApp con una referencia. En este
          prototipo no se guardó ni se envió ningún dato.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" disabled aria-describedby="wa-disabled-note">
            Continuar por WhatsApp
          </Button>
          <Button variant="ghost" onClick={reset}>
            Volver a empezar
          </Button>
        </div>
        <p id="wa-disabled-note" className="text-ink-muted text-sm">
          El botón de WhatsApp está desactivado en el prototipo: no abre ninguna conversación.
        </p>
      </div>
    )
  }

  const isMachinery = values.assetType === 'machinery'
  const isVehicle = values.assetType === 'vehicle'
  const categories = isVehicle ? VEHICLE_TYPES : MACHINERY_CATEGORIES

  return (
    <form
      noValidate
      onSubmit={onSubmit}
      aria-busy={status === 'submitting'}
      className="flex flex-col gap-8"
    >
      <ErrorSummary ref={summaryRef} errors={summary} />

      {status === 'error' ? (
        <div
          ref={resultRef}
          tabIndex={-1}
          role="alert"
          className="border-danger bg-danger-bg flex flex-col gap-2 border-2 p-4"
          data-testid="seller-error"
        >
          <h3 className="text-danger text-lg">No pudimos registrar tu solicitud (simulado)</h3>
          <p className="text-sm">
            Tus datos siguen en el formulario. Probá de nuevo en unos minutos. En la versión real
            también te daríamos un número de WhatsApp para no perder el contacto.
          </p>
        </div>
      ) : null}

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-xl font-black font-condensed">1. ¿Qué querés vender?</legend>
        <div
          id={fieldId('assetType')}
          tabIndex={-1}
          className="grid gap-3 sm:grid-cols-2"
          aria-describedby={errors.assetType ? `${fieldId('assetType')}-error` : undefined}
        >
          {(
            [
              [
                'machinery',
                'Maquinaria pesada',
                'Excavadoras, retroexcavadoras, cargadores, volquetas y equipos de construcción.',
              ],
              ['vehicle', 'Carro o camioneta', 'Vehículos particulares y camionetas de trabajo.'],
            ] as const
          ).map(([option, title, description]) => {
            const checked = values.assetType === option
            return (
              <label
                key={option}
                className={cx(
                  'flex cursor-pointer gap-3 border-2 p-4 transition-standard has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ink',
                  checked ? 'border-ink bg-paper-raised' : 'border-line-strong hover:border-ink',
                )}
              >
                <input
                  type="radio"
                  name="assetType"
                  value={option}
                  checked={checked}
                  onChange={() => {
                    set('assetType', option)
                    set('category', '')
                  }}
                  className="accent-ink mt-1 size-5 shrink-0"
                />
                <span className="flex flex-col gap-1">
                  <span className="font-semibold">{title}</span>
                  <span className="text-ink-muted text-sm">{description}</span>
                </span>
              </label>
            )
          })}
        </div>
        {errors.assetType ? (
          <p id={`${fieldId('assetType')}-error`} className="text-danger text-sm font-medium">
            <span aria-hidden="true">✕ </span>
            {errors.assetType}
          </p>
        ) : null}
      </fieldset>

      {values.assetType ? (
        <fieldset className="flex flex-col gap-5">
          <legend className="mb-3 text-xl font-black font-condensed">
            2. Datos básicos del activo
          </legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField
              id={fieldId('category')}
              label={isMachinery ? 'Tipo de máquina' : 'Tipo de vehículo'}
              error={errors.category}
              required
            >
              <Select
                value={values.category}
                onChange={(event) => set('category', event.target.value)}
              >
                <option value="">Elegí una opción</option>
                {categories.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField
              id={fieldId('brandModel')}
              label="Marca y modelo"
              error={errors.brandModel}
              required
            >
              <Input
                value={values.brandModel}
                onChange={(event) => set('brandModel', event.target.value)}
                autoComplete="off"
                maxLength={80}
              />
            </FormField>
            <FormField
              id={fieldId('year')}
              label="Año"
              hint="Si no lo sabés, dejalo vacío."
              error={errors.year}
            >
              <Input
                value={values.year}
                onChange={(event) => set('year', event.target.value)}
                inputMode="numeric"
                maxLength={4}
              />
            </FormField>
            <FormField
              id={fieldId('usage')}
              label={isMachinery ? 'Horas de trabajo' : 'Kilometraje'}
              hint={isMachinery ? 'Lo que marca el horómetro.' : 'Lo que marca el tablero.'}
              error={errors.usage}
            >
              <Input
                value={values.usage}
                onChange={(event) => set('usage', event.target.value)}
                inputMode="numeric"
                maxLength={9}
              />
            </FormField>
            <div className="sm:col-span-2">
              <FormField
                id={fieldId('city')}
                label="¿Dónde está?"
                hint="Ciudad y departamento. No necesitamos la dirección exacta."
                error={errors.city}
                required
              >
                <Input
                  value={values.city}
                  onChange={(event) => set('city', event.target.value)}
                  autoComplete="address-level2"
                  maxLength={80}
                />
              </FormField>
            </div>
          </div>
        </fieldset>
      ) : null}

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-3 text-xl font-black font-condensed">
          {values.assetType ? 3 : 2}. ¿Cómo te contactamos?
        </legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField id={fieldId('name')} label="Tu nombre" error={errors.name} required>
            <Input
              value={values.name}
              onChange={(event) => set('name', event.target.value)}
              autoComplete="name"
              maxLength={80}
            />
          </FormField>
          <FormField
            id={fieldId('phone')}
            label="Celular (WhatsApp)"
            hint="Ej. 300 123 4567"
            error={errors.phone}
            required
          >
            <Input
              value={values.phone}
              onChange={(event) => set('phone', event.target.value)}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={25}
            />
          </FormField>
          <div className="sm:col-span-2">
            <FormField
              id={fieldId('notes')}
              label="¿Algo más que debamos saber?"
              hint="Estado general, papeles, si está trabajando… Máximo 600 caracteres."
              error={errors.notes}
            >
              <Textarea
                value={values.notes}
                onChange={(event) => set('notes', event.target.value)}
                maxLength={600}
              />
            </FormField>
          </div>
        </div>
      </fieldset>

      <div className="flex flex-col gap-3">
        <div className="bg-paper-sunken flex flex-col gap-2 p-4 text-sm">
          <p className="font-semibold">Tus datos</p>
          <p className="text-ink-muted">
            Los usaríamos solo para contactarte sobre la venta de tu activo. Este prototipo no
            guarda nada. La política de tratamiento de datos está en revisión legal:{' '}
            <TextLink href="/privacidad">ver el estado de la política</TextLink>.
          </p>
        </div>
        <Checkbox
          id={fieldId('consent')}
          checked={values.consent}
          onChange={(event) => set('consent', event.target.checked)}
          aria-invalid={errors.consent ? true : undefined}
          aria-describedby={errors.consent ? `${fieldId('consent')}-error` : undefined}
          label="Autorizo el tratamiento de mis datos personales para ser contactado sobre la venta de mi activo."
        />
        {errors.consent ? (
          <p id={`${fieldId('consent')}-error`} className="text-danger text-sm font-medium">
            <span aria-hidden="true">✕ </span>
            {errors.consent}
          </p>
        ) : null}
      </div>

      <SimulationControls name="seller-outcome" value={outcome} onChange={setOutcome} />

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" size="lg" disabled={status === 'submitting'}>
          {status === 'submitting' ? 'Enviando (simulado)…' : 'Quiero que vendan mi activo'}
        </Button>
        <p className="text-ink-muted text-sm">Prototipo no operativo: no se envía nada.</p>
      </div>
    </form>
  )
}
