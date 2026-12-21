import type { Metadata } from 'next'
import { areInquiriesEnabled, isOwnerPortalEnabled } from '@/config/flags'
import { Container } from '@/ui/Container'

export const metadata: Metadata = { title: 'Tratamiento de datos (en revisión)' }

export default function PrivacyPage() {
  const accounts = isOwnerPortalEnabled()
  const inquiries = areInquiriesEnabled()
  return (
    <Container width="text" className="py-section flex flex-col gap-6">
      <p className="text-ink-muted font-mono text-xs tracking-label uppercase">
        Estado del documento
      </p>
      <h1 className="text-3xl">Política de tratamiento de datos: en revisión legal</h1>
      <p>
        La política definitiva se publicará después de la revisión de un abogado colombiano
        (decisiones D-LEG-02 y D-LEG-03).
        {accounts || inquiries ? null : (
          <>
            {' '}
            Mientras tanto, este sitio es un prototipo:{' '}
            <strong>no recolecta, guarda ni envía datos personales</strong>.
          </>
        )}
      </p>
      {accounts || inquiries ? (
        <>
          <p>Mientras tanto, esto es lo que guarda este sitio:</p>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            {accounts ? (
              <li>
                Si creás una cuenta: tu nombre, tu correo, tu celular, la ubicación que indiques y
                lo que cargues en tus publicaciones. Tus datos de contacto los ve solo el equipo.
              </li>
            ) : null}
            {inquiries ? (
              <li>
                Si consultás por un activo: tu nombre, tu celular y tu mensaje, para que el equipo
                te contacte. El propietario del activo no los ve.
              </li>
            ) : null}
            <li>
              A las fotos les quitamos la ubicación y los datos de la cámara antes de guardarlas.
            </li>
            <li>No usamos rastreadores de terceros ni vendemos datos.</li>
          </ul>
        </>
      ) : null}
      <p className="text-ink-muted">
        Este texto es provisional y no constituye una política de tratamiento de datos.
      </p>
    </Container>
  )
}
