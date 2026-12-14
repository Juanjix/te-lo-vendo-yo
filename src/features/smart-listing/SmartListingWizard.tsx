'use client'

import { useEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { FUELS, MACHINERY_CATEGORIES, TRANSMISSIONS, VEHICLE_TYPES } from '@/domain/assets/catalog'
import {
  CATEGORY_GUIDES,
  COLOMBIAN_DEPARTMENTS,
  GENERAL_CONDITIONS,
  MAINTENANCE_RECORDS,
} from '@/domain/smart-listing/categories'
import {
  EMPTY_DRAFT,
  LISTING_STEPS,
  SIMULATED_SAVED_DRAFT,
  completedSteps,
  validateStep,
  type FieldError,
  type ListingDraft,
  type ListingStepId,
  type PhotoStatus,
} from '@/domain/smart-listing/draft'
import type { ListingCategory } from '@/domain/smart-listing/photo-slots'
import { AssetDetail } from '@/features/assets/AssetDetail'
import { ErrorSummary } from '@/features/prototype/ErrorSummary'
import { SimulationControls, type SimulatedOutcome } from '@/features/prototype/SimulationControls'
import { Button, ButtonLink } from '@/ui/Button'
import { FormField } from '@/ui/FormField'
import { Checkbox, Input, Select, Textarea } from '@/ui/form-controls'
import { Picture } from '@/ui/Picture'
import { cx } from '@/ui/cx'
import { PhotoStep } from './PhotoStep'
import { draftToPreview } from './to-preview'

type Stage = 'inicio' | ListingStepId | 'enviado'
const STEP_IDS = LISTING_STEPS.map((step) => step.id)
const stepIndex = (id: ListingStepId) => STEP_IDS.indexOf(id)

/**
 * Smart Listing prototype (RFC-002.1). Everything lives in component state: nothing is stored,
 * uploaded or sent. Reloading the page discards the draft.
 */
export function SmartListingWizard() {
  const [stage, setStage] = useState<Stage>('inicio')
  const [draft, setDraft] = useState<ListingDraft>(EMPTY_DRAFT)
  const [errors, setErrors] = useState<FieldError[]>([])
  const [furthest, setFurthest] = useState(0)
  const [returnToReview, setReturnToReview] = useState(false)
  const [recovered, setRecovered] = useState(false)
  const [submitOutcome, setSubmitOutcome] = useState<SimulatedOutcome>('success')
  const [submitFailed, setSubmitFailed] = useState(false)
  const [reference, setReference] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const summaryRef = useRef<HTMLDivElement>(null)
  const firstRender = useRef(true)

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    headingRef.current?.focus()
  }, [stage])
  useEffect(() => {
    if (errors.length > 0) summaryRef.current?.focus()
  }, [errors])

  const update = <K extends keyof ListingDraft>(key: K, value: ListingDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }))
  const setPhoto = (slotId: string, status: PhotoStatus) =>
    setDraft((current) => ({ ...current, photos: { ...current.photos, [slotId]: status } }))
  const errorFor = (fieldId: string) => errors.find((error) => error.fieldId === fieldId)?.message

  const goTo = (next: Stage) => {
    setErrors([])
    setSubmitFailed(false)
    if (next !== 'inicio' && next !== 'enviado')
      setFurthest((value) => Math.max(value, stepIndex(next)))
    setStage(next)
  }

  const start = (fromDraft: boolean) => {
    setDraft(fromDraft ? SIMULATED_SAVED_DRAFT : EMPTY_DRAFT)
    setRecovered(fromDraft)
    setFurthest(fromDraft ? stepIndex('fotos') : 0)
    goTo(fromDraft ? 'fotos' : 'tipo')
  }

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (stage === 'inicio' || stage === 'enviado') return
    const found = validateStep(stage, draft)
    if (found.length > 0) {
      setErrors(found)
      return
    }
    if (stage === 'revision') {
      if (submitOutcome === 'error') {
        setSubmitFailed(true)
        return
      }
      setReference(`SIM-${Date.now().toString(36).slice(-6).toUpperCase()}`)
      goTo('enviado')
      return
    }
    if (returnToReview) {
      setReturnToReview(false)
      goTo('revision')
      return
    }
    const next = STEP_IDS[stepIndex(stage) + 1]
    if (next) goTo(next)
  }

  const editStep = (id: ListingStepId) => {
    setReturnToReview(true)
    goTo(id)
  }

  const chooseCategory = (category: ListingCategory) =>
    setDraft((current) =>
      current.category === category
        ? current
        : {
            ...EMPTY_DRAFT,
            category,
            ownerName: current.ownerName,
            ownerPhone: current.ownerPhone,
          },
    )

  if (stage === 'inicio') {
    return (
      <Intro headingRef={headingRef} onStart={() => start(false)} onRecover={() => start(true)} />
    )
  }
  if (stage === 'enviado') {
    return (
      <Confirmation
        headingRef={headingRef}
        reference={reference}
        draft={draft}
        onRestart={() => {
          setDraft(EMPTY_DRAFT)
          setRecovered(false)
          setReturnToReview(false)
          setFurthest(0)
          goTo('inicio')
        }}
      />
    )
  }

  const index = stepIndex(stage)
  const done = completedSteps(draft)
  const category = draft.category || 'vehicle'
  const guide = CATEGORY_GUIDES[category]
  const missingSlots = new Set(
    errors
      .filter((error) => error.fieldId.startsWith('slot-'))
      .map((error) => error.fieldId.slice(5)),
  )

  const nav = (
    <StepNav current={stage} furthest={furthest} done={done} onSelect={(id) => goTo(id)} />
  )

  return (
    <div className="grid gap-8 lg:grid-cols-[16rem_1fr] lg:gap-12">
      <aside aria-label="Pasos de la publicación" className="hidden lg:block">
        <div className="sticky top-24">{nav}</div>
      </aside>

      <form
        noValidate
        onSubmit={onSubmit}
        className="flex min-w-0 flex-col gap-8"
        aria-labelledby="step-title"
      >
        <div className="flex flex-col gap-3 lg:hidden">
          <p className="text-sm font-semibold" data-testid="step-counter">
            Paso {index + 1} de {LISTING_STEPS.length}
          </p>
          <progress
            value={index + 1}
            max={LISTING_STEPS.length}
            aria-label={`Paso ${index + 1} de ${LISTING_STEPS.length}`}
            className="bg-paper-sunken [&::-webkit-progress-bar]:bg-paper-sunken [&::-webkit-progress-value]:bg-signal-ink [&::-moz-progress-bar]:bg-signal-ink h-1.5 w-full appearance-none border-0"
          />
          <details className="text-sm">
            <summary className="min-h-11 cursor-pointer py-2 font-semibold underline underline-offset-4">
              Ver todos los pasos
            </summary>
            <div className="pt-2">{nav}</div>
          </details>
        </div>

        {recovered && stage === 'fotos' ? (
          <p
            role="status"
            className="border-signal bg-paper-raised border-l-4 p-4"
            data-testid="draft-recovered"
          >
            Recuperamos tu borrador (simulado). Ya completaste los primeros pasos: seguí con las
            fotos.
          </p>
        ) : null}

        <div key={stage} className="motion-step flex flex-col gap-8">
          <div className="flex flex-col gap-2">
            <p className="text-ink-muted hidden text-sm font-semibold lg:block">
              Paso {index + 1} de {LISTING_STEPS.length}
            </p>
            <h2 id="step-title" ref={headingRef} tabIndex={-1} className="text-3xl measure-heading">
              {stepHeading(stage, category)}
            </h2>
            <p className="text-ink-muted max-w-text text-lg">{stepLead(stage, category)}</p>
          </div>

          <ErrorSummary ref={summaryRef} errors={errors} />
          {submitFailed ? (
            <div
              role="alert"
              className="border-danger bg-danger-bg text-danger border-2 p-4 font-medium"
            >
              No pudimos enviar tu publicación (error simulado). Tus datos siguen acá: probá de
              nuevo.
            </div>
          ) : null}

          {stage === 'tipo' ? (
            <fieldset
              className="flex flex-col gap-4"
              aria-describedby={errorFor('sl-category-vehicle') ? 'sl-category-error' : undefined}
            >
              <legend className="sr-only">Qué vendés</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                {(['vehicle', 'machinery'] as const).map((option) => (
                  <label
                    key={option}
                    className={cx(
                      'bg-paper-raised flex cursor-pointer flex-col border-4 transition-standard',
                      draft.category === option
                        ? 'border-ink'
                        : 'border-transparent hover:border-line-strong',
                    )}
                  >
                    <Picture
                      src={
                        option === 'vehicle'
                          ? '/prototype-media/vehicle-portrait.svg'
                          : '/prototype-media/machinery-portrait.svg'
                      }
                      alt=""
                      width={760}
                      height={option === 'vehicle' ? 720 : 900}
                      sizes="(min-width: 640px) 40vw, 100vw"
                      className="aspect-[16/9] object-cover"
                    />
                    <span className="flex items-start gap-3 p-5">
                      <input
                        type="radio"
                        name="sl-category"
                        id={`sl-category-${option}`}
                        value={option}
                        checked={draft.category === option}
                        onChange={() => chooseCategory(option)}
                        className="accent-ink mt-1 size-6 shrink-0"
                      />
                      <span className="flex flex-col gap-1">
                        <span className="text-2xl font-black font-condensed">
                          {CATEGORY_GUIDES[option].label}
                        </span>
                        <span className="text-ink-muted text-sm">
                          {option === 'vehicle'
                            ? 'Particulares y de trabajo: sedanes, camionetas, pick-ups.'
                            : 'Excavadoras, retroexcavadoras, cargadores, volquetas y más.'}
                        </span>
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              {errorFor('sl-category-vehicle') ? (
                <p id="sl-category-error" className="text-danger text-sm font-medium">
                  ✕ {errorFor('sl-category-vehicle')}
                </p>
              ) : null}
              <p className="text-ink-muted text-sm">
                Según lo que elijas, te pedimos datos y fotos distintos. Si cambiás después,
                empezamos de nuevo esos pasos.
              </p>
            </fieldset>
          ) : null}

          {stage === 'datos' ? (
            <div className="grid max-w-2xl gap-6 sm:grid-cols-2">
              {category === 'machinery' ? (
                <div className="sm:col-span-2">
                  <FormField
                    id="sl-machinery-category"
                    label="Tipo de máquina"
                    required
                    error={errorFor('sl-machinery-category')}
                  >
                    <Select
                      value={draft.machineryCategory}
                      onChange={(e) => update('machineryCategory', e.target.value)}
                    >
                      <option value="">Elegí una opción</option>
                      {MACHINERY_CATEGORIES.map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </Select>
                  </FormField>
                </div>
              ) : (
                <div className="sm:col-span-2">
                  <FormField
                    id="sl-vehicle-type"
                    label="Tipo de vehículo"
                    required
                    error={errorFor('sl-vehicle-type')}
                  >
                    <Select
                      value={draft.vehicleType}
                      onChange={(e) => update('vehicleType', e.target.value)}
                    >
                      <option value="">Elegí una opción</option>
                      {VEHICLE_TYPES.map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </Select>
                  </FormField>
                </div>
              )}
              <FormField
                id="sl-brand"
                label="Marca"
                required
                hint={
                  category === 'machinery'
                    ? 'Como figura en la placa o en la cabina.'
                    : 'Como figura en la tarjeta de propiedad.'
                }
                error={errorFor('sl-brand')}
              >
                <Input
                  value={draft.brand}
                  onChange={(e) => update('brand', e.target.value)}
                  maxLength={80}
                  autoComplete="off"
                />
              </FormField>
              <FormField
                id="sl-model"
                label="Modelo o referencia"
                required
                hint="Si no la sabés exacta, escribí la que conozcas."
                error={errorFor('sl-model')}
              >
                <Input
                  value={draft.model}
                  onChange={(e) => update('model', e.target.value)}
                  maxLength={80}
                  autoComplete="off"
                />
              </FormField>
              <FormField
                id="sl-year"
                label="Año"
                required
                hint="Cuatro números. Ejemplo: 2016"
                error={errorFor('sl-year')}
              >
                <Input
                  value={draft.year}
                  onChange={(e) => update('year', e.target.value)}
                  inputMode="numeric"
                  maxLength={4}
                  autoComplete="off"
                />
              </FormField>
              {category === 'vehicle' ? (
                <>
                  <FormField
                    id="sl-transmission"
                    label="Transmisión"
                    required
                    error={errorFor('sl-transmission')}
                  >
                    <Select
                      value={draft.transmission}
                      onChange={(e) => update('transmission', e.target.value)}
                    >
                      <option value="">Elegí una opción</option>
                      {TRANSMISSIONS.map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </Select>
                  </FormField>
                  <FormField id="sl-fuel" label="Combustible" required error={errorFor('sl-fuel')}>
                    <Select value={draft.fuel} onChange={(e) => update('fuel', e.target.value)}>
                      <option value="">Elegí una opción</option>
                      {FUELS.map((value) => (
                        <option key={value}>{value}</option>
                      ))}
                    </Select>
                  </FormField>
                </>
              ) : null}
            </div>
          ) : null}

          {stage === 'estado' ? (
            <div className="flex max-w-2xl flex-col gap-8">
              <ChoiceGroup
                name="sl-condition"
                legend="¿Cómo está en general?"
                required
                options={GENERAL_CONDITIONS}
                value={draft.generalCondition}
                onChange={(value) => update('generalCondition', value)}
                error={errorFor('sl-condition-0')}
              />
              <FormField
                id="sl-usage"
                label={guide.usageLabel}
                required
                hint={guide.usageHint}
                error={errorFor('sl-usage')}
              >
                <Input
                  value={draft.usage}
                  onChange={(e) => update('usage', e.target.value)}
                  inputMode="numeric"
                  maxLength={9}
                  autoComplete="off"
                />
              </FormField>
              <ChoiceGroup
                name="sl-maintenance"
                legend="¿Tenés registros de mantenimiento?"
                options={MAINTENANCE_RECORDS}
                value={draft.maintenance}
                onChange={(value) => update('maintenance', value)}
              />
              <div className="flex flex-col gap-3">
                <FormField
                  id="sl-defects"
                  label="Defectos que conocés"
                  required
                  hint="Golpes, fugas, ruidos, reparaciones. Decirlo de entrada evita sorpresas en la visita."
                  error={errorFor('sl-defects')}
                >
                  <Textarea
                    value={draft.knownDefects}
                    onChange={(e) => update('knownDefects', e.target.value)}
                    maxLength={600}
                    disabled={draft.noKnownDefects}
                  />
                </FormField>
                <Checkbox
                  id="sl-no-defects"
                  label="No conozco ningún defecto"
                  checked={draft.noKnownDefects}
                  onChange={(e) => update('noKnownDefects', e.target.checked)}
                />
              </div>
            </div>
          ) : null}

          {stage === 'preparacion' ? (
            <div className="grid gap-8 md:grid-cols-2">
              <section aria-labelledby="prep-title" className="flex flex-col gap-3">
                <h3 id="prep-title" className="text-xl">
                  Prepará el {category === 'vehicle' ? 'vehículo' : 'equipo'} y la cámara
                </h3>
                <ul className="flex flex-col gap-3">
                  {guide.preparation.map((item) => (
                    <li key={item} className="flex gap-3">
                      <span aria-hidden="true" className="bg-signal mt-2 size-2.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
              <section
                aria-labelledby="safety-title"
                className="border-ink flex flex-col gap-4 border-2 p-5"
              >
                <h3 id="safety-title" className="text-xl">
                  Tu seguridad primero
                </h3>
                <ul className="flex list-disc flex-col gap-2 pl-5">
                  {guide.safety.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
                <Checkbox
                  id="sl-safety"
                  label={
                    <span className="font-semibold">Leí las recomendaciones de seguridad *</span>
                  }
                  checked={draft.safetyAcknowledged}
                  onChange={(e) => update('safetyAcknowledged', e.target.checked)}
                  aria-invalid={errorFor('sl-safety') ? true : undefined}
                  aria-describedby={errorFor('sl-safety') ? 'sl-safety-error' : undefined}
                />
                {errorFor('sl-safety') ? (
                  <p id="sl-safety-error" className="text-danger text-sm font-medium">
                    ✕ {errorFor('sl-safety')}
                  </p>
                ) : null}
              </section>
            </div>
          ) : null}

          {stage === 'fotos' && draft.category ? (
            <PhotoStep
              category={draft.category}
              photos={draft.photos}
              onChange={setPhoto}
              missingIds={missingSlots}
            />
          ) : null}

          {stage === 'precio' ? (
            <div className="grid max-w-2xl gap-6 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <FormField
                  id="sl-price"
                  label="Precio que pedís, en pesos colombianos (COP)"
                  required
                  hint="Solo números, sin decimales. Ejemplo: 385.000.000"
                  error={errorFor('sl-price')}
                >
                  <Input
                    value={draft.price}
                    onChange={(e) => update('price', e.target.value)}
                    inputMode="numeric"
                    maxLength={18}
                    autoComplete="off"
                  />
                </FormField>
                <p className="text-ink-muted pt-2 text-sm">
                  No calculamos precios ni valoraciones automáticas. Si querés una opinión, pedí
                  asesoría.
                </p>
              </div>
              <FormField
                id="sl-department"
                label="Departamento"
                required
                error={errorFor('sl-department')}
              >
                <Select
                  value={draft.department}
                  onChange={(e) => update('department', e.target.value)}
                >
                  <option value="">Elegí una opción</option>
                  {COLOMBIAN_DEPARTMENTS.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </Select>
              </FormField>
              <FormField
                id="sl-city"
                label="Municipio o ciudad"
                required
                hint="Dónde se puede ver. No publicamos la dirección."
                error={errorFor('sl-city')}
              >
                <Input
                  value={draft.city}
                  onChange={(e) => update('city', e.target.value)}
                  maxLength={80}
                  autoComplete="off"
                />
              </FormField>
            </div>
          ) : null}

          {stage === 'contacto' ? (
            <div className="flex max-w-xl flex-col gap-6">
              <p className="border-signal-ink text-signal-ink border-l-4 pl-3 text-sm font-semibold">
                Prototipo: lo que escribas acá no se guarda ni se envía.
              </p>
              <FormField
                id="sl-owner-name"
                label="Tu nombre"
                required
                error={errorFor('sl-owner-name')}
              >
                <Input
                  value={draft.ownerName}
                  onChange={(e) => update('ownerName', e.target.value)}
                  maxLength={80}
                  autoComplete="off"
                />
              </FormField>
              <FormField
                id="sl-owner-phone"
                label="Celular o WhatsApp"
                required
                hint="Ejemplo: 300 123 4567"
                error={errorFor('sl-owner-phone')}
              >
                <Input
                  value={draft.ownerPhone}
                  onChange={(e) => update('ownerPhone', e.target.value)}
                  inputMode="tel"
                  maxLength={25}
                  autoComplete="off"
                />
              </FormField>
              <div className="flex flex-col gap-1.5">
                <Checkbox
                  id="sl-consent"
                  label="Acepto que TE LO VENDO YO me contacte por esta publicación. Mis datos no se publican. *"
                  checked={draft.consent}
                  onChange={(e) => update('consent', e.target.checked)}
                  aria-invalid={errorFor('sl-consent') ? true : undefined}
                  aria-describedby={errorFor('sl-consent') ? 'sl-consent-error' : undefined}
                />
                {errorFor('sl-consent') ? (
                  <p id="sl-consent-error" className="text-danger text-sm font-medium">
                    ✕ {errorFor('sl-consent')}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}

          {stage === 'revision' ? (
            <div className="flex flex-col gap-8" data-testid="listing-preview">
              <AssetDetail
                asset={draftToPreview(draft)}
                titleAs="h2"
                showStatus={false}
                badge={
                  <span className="bg-signal text-on-signal px-2.5 py-1 text-xs font-semibold">
                    Borrador: todavía no es público
                  </span>
                }
                sectionAction={(section) => {
                  const target: ListingStepId =
                    section === 'photos'
                      ? 'fotos'
                      : section === 'condition'
                        ? 'estado'
                        : section === 'price'
                          ? 'precio'
                          : 'datos'
                  const label = {
                    identity: 'datos',
                    photos: 'fotos',
                    condition: 'estado',
                    specs: 'especificaciones',
                    price: 'precio',
                  }[section]
                  return (
                    <Button
                      variant="ghost"
                      onClick={() => editStep(target)}
                      aria-label={`Editar ${label}`}
                    >
                      Editar
                    </Button>
                  )
                }}
                aside={
                  <div className="border-ink flex flex-col gap-4 border-2 p-5">
                    <h3 className="text-xl">Antes de enviar</h3>
                    <ul className="flex flex-col gap-2 text-sm" data-testid="completion-list">
                      {LISTING_STEPS.filter((s) => s.id !== 'revision').map((s) => (
                        <li key={s.id} className="flex items-center justify-between gap-3">
                          <span>{s.title}</span>
                          <span
                            className={
                              done.has(s.id) ? 'font-semibold' : 'text-danger font-semibold'
                            }
                          >
                            {done.has(s.id) ? '✓ Completo' : 'Falta'}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-ink-muted text-sm">
                      Tus datos de contacto ({draft.ownerName || 'sin nombre'}) no aparecen en la
                      publicación.
                    </p>
                    <SimulationControls
                      name="sl-submit-outcome"
                      value={submitOutcome}
                      onChange={setSubmitOutcome}
                    />
                  </div>
                }
              />
            </div>
          ) : null}
        </div>

        <div
          data-mobile-cta
          className="border-line bg-paper fixed inset-x-0 bottom-0 z-20 flex items-center justify-between gap-3 border-t-2 px-4 py-3 lg:static lg:border-t-2 lg:px-0 lg:pt-6"
        >
          {index > 0 ? (
            <Button variant="secondary" onClick={() => goTo(STEP_IDS[index - 1]!)}>
              Atrás
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => goTo('inicio')}>
              Salir
            </Button>
          )}
          <Button type="submit" size="lg">
            {stage === 'revision'
              ? 'Enviar a revisión'
              : returnToReview
                ? 'Guardar y volver a la revisión'
                : 'Continuar'}
          </Button>
        </div>
      </form>
    </div>
  )
}

function stepHeading(stage: ListingStepId, category: ListingCategory): string {
  const thing = category === 'machinery' ? 'la máquina' : 'el vehículo'
  return {
    tipo: '¿Qué querés vender?',
    datos: `Contanos qué ${category === 'machinery' ? 'máquina' : 'vehículo'} es`,
    estado: `¿Cómo está ${thing}?`,
    preparacion: 'Antes de sacar las fotos',
    fotos: 'Sacá las fotos, una por una',
    precio: '¿Cuánto pedís y dónde está?',
    contacto: '¿Cómo te contactamos?',
    revision: 'Así la verían los compradores',
  }[stage]
}

function stepLead(stage: ListingStepId, category: ListingCategory): string {
  return {
    tipo: 'Elegí una opción. Te vamos a guiar según lo que vendas.',
    datos: 'Lo básico para identificarlo. Lo que no sepas, lo completamos juntos después.',
    estado:
      'Contalo tal como es. Un comprador que llega informado negocia mejor y no se echa atrás.',
    preparacion:
      'Cinco minutos de preparación hacen la diferencia entre una foto que vende y una que no.',
    fotos:
      category === 'machinery'
        ? 'Te mostramos cómo encuadrar cada foto. Todas se toman con la máquina apagada.'
        : 'Te mostramos cómo encuadrar cada foto. Empezá por las obligatorias.',
    precio: 'El precio es tuyo. Lo publicamos en pesos colombianos.',
    contacto: 'Solo para que una persona del equipo te contacte sobre esta publicación.',
    revision: 'Revisá todo. Si algo no está bien, editalo antes de enviar.',
  }[stage]
}

function StepNav({
  current,
  furthest,
  done,
  onSelect,
}: {
  current: ListingStepId
  furthest: number
  done: ReadonlySet<ListingStepId>
  onSelect: (id: ListingStepId) => void
}) {
  return (
    <ol className="flex flex-col">
      {LISTING_STEPS.map((step, index) => {
        const isCurrent = step.id === current
        const reachable = index <= furthest
        const state = isCurrent
          ? 'actual'
          : done.has(step.id)
            ? 'completo'
            : reachable
              ? 'pendiente'
              : 'bloqueado'
        return (
          <li
            key={step.id}
            className="border-line flex border-l-4 data-[current=true]:border-ink"
            data-current={isCurrent}
          >
            <button
              type="button"
              disabled={!reachable}
              onClick={() => onSelect(step.id)}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left text-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span
                aria-hidden="true"
                className={cx(
                  'tabular grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold',
                  isCurrent
                    ? 'bg-ink text-paper'
                    : done.has(step.id)
                      ? 'bg-signal text-on-signal'
                      : 'bg-paper-sunken',
                )}
              >
                {done.has(step.id) && !isCurrent ? '✓' : index + 1}
              </span>
              <span className={cx(isCurrent && 'font-bold')}>
                {step.title}
                <span className="sr-only">, {state}</span>
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

function ChoiceGroup({
  name,
  legend,
  options,
  value,
  onChange,
  required = false,
  error,
}: {
  name: string
  legend: string
  options: readonly string[]
  value: string
  onChange: (value: string) => void
  required?: boolean
  error?: string | undefined
}) {
  return (
    <fieldset
      className="flex flex-col gap-3"
      aria-describedby={error ? `${name}-error` : undefined}
    >
      <legend className="pb-2 text-sm font-semibold">
        {legend}
        {required ? (
          <span aria-hidden="true" className="text-danger">
            {' '}
            *
          </span>
        ) : (
          <span className="text-ink-muted font-normal"> (opcional)</span>
        )}
      </legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((option, index) => (
          <label
            key={option}
            className={cx(
              'flex min-h-12 cursor-pointer items-center gap-3 border-2 px-4 py-2 transition-standard',
              value === option
                ? 'border-ink bg-paper-raised'
                : 'border-line-strong hover:border-ink',
              error && 'border-danger',
            )}
          >
            <input
              type="radio"
              id={`${name}-${index}`}
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="accent-ink size-5 shrink-0"
            />
            {option}
          </label>
        ))}
      </div>
      {error ? (
        <p id={`${name}-error`} className="text-danger text-sm font-medium">
          ✕ {error}
        </p>
      ) : null}
    </fieldset>
  )
}

function Intro({
  headingRef,
  onStart,
  onRecover,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>
  onStart: () => void
  onRecover: () => void
}) {
  return (
    <div className="grid gap-10 lg:grid-cols-12">
      <div className="flex flex-col gap-6 lg:col-span-7">
        <h2 ref={headingRef} tabIndex={-1} className="font-poster text-display measure-heading">
          Publicá tu activo desde el celular
        </h2>
        <p className="text-ink-muted max-w-text text-lg">
          Te guiamos paso a paso: datos, estado y fotos. Antes de enviar ves la ficha como la verían
          los compradores, y una persona del equipo la revisa antes de publicarla.
        </p>
        <div>
          <h3 className="pb-2 text-lg">Vas a necesitar</h3>
          <ul className="flex flex-col gap-2">
            {[
              'El activo cerca, con luz de día.',
              'Los datos básicos: marca, modelo, año y kilometraje u horas.',
              'Unos 20 minutos.',
            ].map((item) => (
              <li key={item} className="flex gap-3">
                <span aria-hidden="true" className="bg-signal mt-2 size-2.5 shrink-0" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={onStart}>
            Empezar
          </Button>
          <ButtonLink href="/vender#asesoria" size="lg" variant="secondary">
            Prefiero que lo hagan por mí
          </ButtonLink>
        </div>
      </div>
      <div className="flex flex-col gap-4 lg:col-span-5">
        <Picture
          src="/prototype-media/slots/vehicle-front-34.svg"
          alt="Ilustración de referencia: cómo encuadrar la primera foto de un vehículo"
          width={1000}
          height={1000}
          sizes="(min-width: 1024px) 35vw, 100vw"
          className="aspect-square max-w-md object-cover"
        />
        <div className="border-ink-subtle flex flex-col gap-3 border-2 border-dashed p-4">
          <p className="text-ink-muted text-sm font-semibold">Control del prototipo</p>
          <p className="text-sm">
            Para revisar la recuperación de borradores, simulá que ya habías empezado una
            publicación.
          </p>
          <div>
            <Button variant="secondary" onClick={onRecover}>
              Simular borrador guardado
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function Confirmation({
  headingRef,
  reference,
  draft,
  onRestart,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>
  reference: string
  draft: ListingDraft
  onRestart: () => void
}): ReactNode {
  return (
    <div
      className="motion-step flex max-w-3xl flex-col gap-8"
      data-testid="submission-confirmation"
    >
      <div className="flex flex-col gap-4">
        <p className="bg-signal text-on-signal self-start px-2.5 py-1 text-xs font-semibold">
          Envío simulado
        </p>
        <h2 ref={headingRef} tabIndex={-1} className="font-poster text-display measure-heading">
          Recibimos tu publicación para revisión
        </h2>
        <p className="text-lg">
          Número de referencia:{' '}
          <strong className="tabular font-mono" data-testid="submission-reference">
            {reference}
          </strong>
        </p>
        <p className="text-ink-muted max-w-text">
          En este prototipo no se envió nada: el número es de ejemplo. «
          {draftToPreview(draft).title}» todavía no es público.
        </p>
      </div>
      <section aria-labelledby="next-steps" className="flex flex-col gap-4">
        <h3 id="next-steps" className="text-2xl">
          Qué pasa ahora
        </h3>
        <ol className="flex flex-col gap-4">
          {[
            ['Revisamos tu publicación', 'Una persona del equipo mira los datos y las fotos.'],
            [
              'Te contactamos si falta algo',
              'Por ejemplo, una foto con más luz o un dato para verificar.',
            ],
            ['La publicamos', 'Cuando está aprobada, sale en el sitio y en los canales.'],
          ].map(([title, text], index) => (
            <li key={title} className="border-signal flex gap-4 border-l-4 pl-4">
              <span className="tabular text-2xl font-black font-condensed" aria-hidden="true">
                {index + 1}
              </span>
              <span className="flex flex-col">
                <span className="font-bold">{title}</span>
                <span className="text-ink-muted">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
      <div className="flex flex-wrap gap-3">
        <ButtonLink href="/" variant="secondary">
          Volver al inicio
        </ButtonLink>
        <Button variant="ghost" onClick={onRestart}>
          Empezar otra publicación
        </Button>
      </div>
    </div>
  )
}
