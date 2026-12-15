import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { isDesignLabEnabled } from '@/config/flags'
import { AssetCard } from '@/features/assets/AssetCard'
import { AssetStatus } from '@/features/assets/AssetStatus'
import { exampleMachinery, exampleVehicle } from '@/features/assets/fixtures'
import { ImageGallery } from '@/features/assets/ImageGallery'
import { SpecList } from '@/features/assets/SpecList'
import { Wordmark } from '@/features/site-chrome/Logo'
import { Button, ButtonLink } from '@/ui/Button'
import { Container } from '@/ui/Container'
import { EmptyState } from '@/ui/EmptyState'
import { Checkbox, Input, Select, Textarea } from '@/ui/form-controls'
import { FormField } from '@/ui/FormField'
import { SectionHeading } from '@/ui/SectionHeading'
import { TextLink } from '@/ui/TextLink'
import { COLOR_TOKENS, CONTRAST_PAIRINGS, contrastRatio, type ColorToken } from '@/ui/tokens'

export const metadata: Metadata = { title: 'Design Lab', robots: { index: false, follow: false } }

/* Static class maps: Tailwind only generates classes it can see literally in source. */
const SWATCH: Record<ColorToken, string> = {
  paper: 'bg-paper',
  studio: 'bg-studio',
  'paper-raised': 'bg-paper-raised',
  'paper-sunken': 'bg-paper-sunken',
  ink: 'bg-ink',
  'ink-muted': 'bg-ink-muted',
  'ink-subtle': 'bg-ink-subtle',
  line: 'bg-line',
  'line-strong': 'bg-line-strong',
  signal: 'bg-signal',
  'signal-ink': 'bg-signal-ink',
  'on-signal': 'bg-on-signal',
  night: 'bg-night',
  'night-raised': 'bg-night-raised',
  'on-night': 'bg-on-night',
  'on-night-muted': 'bg-on-night-muted',
  'line-night': 'bg-line-night',
  success: 'bg-success',
  'success-bg': 'bg-success-bg',
  danger: 'bg-danger',
  'danger-bg': 'bg-danger-bg',
}

const TYPE_SCALE = [
  ['text-display', 'Display · titular de portada', 'text-display font-black font-condensed'],
  ['text-3xl', 'Título de sección', 'text-3xl font-black font-condensed'],
  ['text-2xl', 'Subtítulo', 'text-2xl font-black font-condensed'],
  ['text-xl', 'Título de tarjeta', 'text-xl font-black font-condensed'],
  ['text-lg', 'Entradilla y texto destacado', 'text-lg'],
  ['text-base', 'Texto de lectura (17 px)', 'text-base'],
  ['text-sm', 'Texto secundario y formularios', 'text-sm'],
  [
    'font-mono text-xs',
    'REF. TLV-001 · 8.450 H · DATOS TÉCNICOS',
    'font-mono text-xs tracking-label uppercase',
  ],
] as const

function LabSection({
  id,
  title,
  children,
}: {
  id: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section aria-labelledby={id} className="border-ink flex flex-col gap-6 border-t-2 pt-8">
      <h2 id={id} className="text-2xl">
        {title}
      </h2>
      {children}
    </section>
  )
}

export default function DesignLabPage() {
  if (!isDesignLabEnabled()) notFound()
  return (
    <Container className="py-section flex flex-col gap-16">
      <SectionHeading
        level={1}
        kicker="Uso interno · excluido de producción salvo aprobación"
        title="Design Lab"
        lead="Tokens, marca, componentes y estados del sistema de diseño (RFC-002, refinado en RFC-002.1)."
      />

      <LabSection id="lab-marca" title="Logotipo provisional y variantes (RFC-002.1)">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" data-testid="wordmark-variants">
          {(
            [
              ['Horizontal sobre claro', 'horizontal', 'paper'],
              ['Horizontal sobre asfalto', 'horizontal', 'night'],
              ['Apilado', 'stacked', 'paper'],
              ['Monocromo (una tinta)', 'mono', 'paper'],
              ['Monocromo invertido', 'mono', 'night'],
              ['Insignia compacta', 'badge', 'paper'],
            ] as const
          ).map(([label, variant, tone]) => (
            <li
              key={label}
              className={`flex min-h-40 flex-col justify-between gap-4 p-5 ${tone === 'night' ? 'bg-night' : 'bg-paper-raised'}`}
            >
              <span className="text-[2rem]">
                <Wordmark variant={variant} tone={tone} />
              </span>
              <span
                className={`text-sm ${tone === 'night' ? 'text-on-night-muted' : 'text-ink-muted'}`}
              >
                {label}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-ink-muted max-w-text text-sm">
          La placa amarilla con «VENDO» es el signo de marca. Tamaño mínimo del horizontal: 120 px
          de ancho; por debajo, usar la insignia. Logotipo definitivo pendiente (D-DIS-02).
        </p>
      </LabSection>

      <LabSection id="lab-color" title="Color y contraste (WCAG 2.2 AA)">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {(Object.keys(COLOR_TOKENS) as ColorToken[]).map((token) => (
            <li key={token} className="border-line flex flex-col border">
              <span className={`${SWATCH[token]} border-line h-14 border-b`} aria-hidden="true" />
              <span className="p-2 font-mono text-xs">
                {token}
                <br />
                <span className="text-ink-muted">{COLOR_TOKENS[token]}</span>
              </span>
            </li>
          ))}
        </ul>
        <div
          className="overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Tabla de contraste (desplazable)"
        >
          <table className="w-full min-w-[36rem] text-left text-sm">
            <caption className="text-ink-muted mb-2 text-left text-sm">
              Combinaciones semánticas verificadas por prueba automática.
            </caption>
            <thead>
              <tr className="border-ink border-b-2">
                <th scope="col" className="py-2 pr-4">
                  Uso
                </th>
                <th scope="col" className="py-2 pr-4">
                  Primer plano / fondo
                </th>
                <th scope="col" className="py-2 pr-4">
                  Contraste
                </th>
                <th scope="col" className="py-2">
                  Mínimo
                </th>
              </tr>
            </thead>
            <tbody>
              {CONTRAST_PAIRINGS.map(({ fg, bg, min, use }) => (
                <tr key={`${fg}-${bg}-${min}`} className="border-line border-b">
                  <td className="py-2 pr-4">{use}</td>
                  <td className="py-2 pr-4 font-mono text-xs">
                    {fg} / {bg}
                  </td>
                  <td className="tabular py-2 pr-4 font-semibold">
                    {contrastRatio(COLOR_TOKENS[fg], COLOR_TOKENS[bg]).toFixed(2)}:1
                  </td>
                  <td className="tabular py-2">{min}:1</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm">
          <strong>Prohibido:</strong> texto blanco sobre amarillo (1,6:1), amarillo sobre papel como
          texto o como único indicador (1,4:1) y el gris industrial{' '}
          <code className="font-mono">#737373</code> en texto pequeño (4,2:1).
        </p>
      </LabSection>

      <LabSection id="lab-type" title="Tipografía">
        <p className="text-ink-muted max-w-text text-sm">
          Archivo variable (peso 400–800, ancho 62–100 %) para títulos condensados y texto; IBM Plex
          Mono solo para datos técnicos y referencias. 2 archivos autoalojados, ~51 KB en total.
        </p>
        <ul className="flex flex-col gap-5">
          {TYPE_SCALE.map(([token, sample, classes]) => (
            <li
              key={token}
              className="border-line grid gap-2 border-b pb-4 md:grid-cols-[10rem_1fr]"
            >
              <span className="text-ink-muted font-mono text-xs">{token}</span>
              <span className={classes}>{sample}</span>
            </li>
          ))}
        </ul>
      </LabSection>

      <LabSection id="lab-space" title="Espaciado, radios, sombras, movimiento y foco">
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          {[
            ['Ritmo de sección', '--space-section: clamp(4rem … 8rem)'],
            ['Margen lateral', '--space-gutter: clamp(1.25rem … 2.5rem)'],
            ['Anchos', 'text 40rem · narrow 52rem · page 84rem'],
            ['Radios', 'none · sm 2px · md 4px (técnicos, casi rectos)'],
            ['Sombras', 'Solo capas flotantes: barra móvil y menú'],
            ['Duraciones', 'fast 120ms · base 200ms · slow 320ms → 0ms con movimiento reducido'],
            ['Foco', '3px sólido + 3px de separación; tinta en claro, amarillo en oscuro'],
            ['Puntos de corte', 'sm 640 · md 768 · lg 1024 · xl 1280'],
          ].map(([term, value]) => (
            <div key={term} className="border-line flex flex-col border-b pb-2">
              <dt className="font-semibold">{term}</dt>
              <dd className="text-ink-muted font-mono text-xs">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-wrap gap-4">
          <div className="bg-paper-raised shadow-overlay p-4 text-sm">shadow-overlay</div>
          <div className="bg-paper-raised shadow-menu p-4 text-sm">shadow-menu</div>
        </div>
      </LabSection>

      <LabSection id="lab-buttons" title="Botones y enlaces">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primario</Button>
          <Button variant="secondary">Secundario</Button>
          <Button variant="ghost">Terciario</Button>
          <Button disabled>Desactivado</Button>
          <Button size="lg">Grande</Button>
          <ButtonLink href="/vender" variant="secondary">
            Enlace con forma de botón
          </ButtonLink>
        </div>
        <div data-surface="night" className="flex flex-wrap items-center gap-3 p-6">
          <Button>Primario sobre oscuro</Button>
          <Button variant="on-night">Secundario sobre oscuro</Button>
          <TextLink href="/" tone="night">
            Enlace sobre oscuro
          </TextLink>
        </div>
        <p>
          Enlace en texto: <TextLink href="/vender">cómo vender con nosotros</TextLink> · externo:{' '}
          <TextLink href="https://www.example.com" external>
            sitio de ejemplo
          </TextLink>
          .
        </p>
      </LabSection>

      <LabSection id="lab-forms" title="Formularios y estados">
        <div className="grid gap-6 md:grid-cols-2">
          <FormField id="lab-input" label="Campo normal" hint="Texto de ayuda">
            <Input defaultValue="" />
          </FormField>
          <FormField
            id="lab-input-error"
            label="Campo con error"
            error="Escribí un celular colombiano de 10 dígitos."
            required
          >
            <Input defaultValue="12345" />
          </FormField>
          <FormField id="lab-input-disabled" label="Campo desactivado">
            <Input disabled defaultValue="No editable" />
          </FormField>
          <FormField id="lab-select" label="Selección" required>
            <Select defaultValue="">
              <option value="">Elegí una opción</option>
              <option>Retroexcavadoras</option>
            </Select>
          </FormField>
          <div className="md:col-span-2">
            <FormField id="lab-textarea" label="Área de texto">
              <Textarea defaultValue="" />
            </FormField>
          </div>
          <Checkbox id="lab-check" label="Casilla de verificación" />
          <Checkbox id="lab-check-error" label="Casilla con error" aria-invalid />
        </div>
      </LabSection>

      <LabSection id="lab-headings" title="Encabezado de sección">
        <SectionHeading
          level={3}
          size="md"
          kicker="00 · Etiqueta técnica"
          title="Título de sección de ejemplo"
          lead="Entradilla opcional."
        />
      </LabSection>

      <LabSection id="lab-assets" title="Activos: estado, especificaciones, tarjeta y galería">
        <div className="flex flex-wrap gap-3">
          <AssetStatus availability="available" kind="machinery" />
          <AssetStatus availability="reserved" kind="machinery" />
          <AssetStatus availability="sold" kind="machinery" />
          <AssetStatus availability="reserved" kind="vehicle" />
        </div>
        <div className="grid gap-8 lg:grid-cols-2">
          <SpecList specs={exampleMachinery.specs} />
          <div className="grid gap-6 sm:grid-cols-2">
            <AssetCard asset={exampleMachinery} href="/preview/ficha-activo" />
            <AssetCard asset={exampleVehicle} href="/preview/ficha-activo?tipo=vehiculo" />
          </div>
        </div>
        <div className="max-w-2xl">
          <ImageGallery media={exampleVehicle.media} title={exampleVehicle.title} />
        </div>
      </LabSection>

      <LabSection id="lab-empty" title="Estado vacío">
        <EmptyState
          title="Todavía no hay activos publicados"
          description={<p>Publicamos solo activos reales con ficha completa.</p>}
          action={
            <ButtonLink href="/vender" variant="secondary">
              Quiero vender
            </ButtonLink>
          }
        />
      </LabSection>

      <LabSection id="lab-chrome" title="Cabecera, navegación móvil, pie y barra de contacto">
        <p className="text-ink-muted max-w-text text-sm">
          La cabecera y el pie de esta página son los componentes reales. El menú móvil aparece por
          debajo de 1024 px. La barra de contacto fija se ve en{' '}
          <TextLink href="/preview/ficha-activo">la ficha de ejemplo</TextLink> en móvil.
        </p>
      </LabSection>
    </Container>
  )
}
