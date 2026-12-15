import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import { connection } from 'next/server'
import { isIndexingAllowed } from '@/config/flags'
import './globals.css'

const archivo = localFont({
  src: './fonts/archivo-variable-latin.woff2',
  variable: '--font-archivo',
  weight: '400 800',
  style: 'normal',
  // 'optional' (RFC-003 §3): the preloaded font is used when it arrives within the
  // browser's short block period; otherwise the fallback stays for that page view and
  // there is no late swap. The condensed poster widths cannot be matched by any
  // fallback metrics, so 'swap' caused a layout shift on slow networks (CLS 0.023).
  display: 'optional',
  declarations: [{ prop: 'font-stretch', value: '62% 100%' }],
})

const plexMono = localFont({
  src: './fonts/ibm-plex-mono-latin-400.woff2',
  variable: '--font-plex-mono',
  weight: '400',
  style: 'normal',
  display: 'swap',
  preload: false,
})

export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
    title: {
      default: 'TE LO VENDO YO · Maquinaria y vehículos en Colombia',
      template: '%s · TE LO VENDO YO',
    },
    description:
      'Intermediación comercial de maquinaria pesada, equipos de construcción, carros y camionetas en Colombia.',
    robots: isIndexingAllowed() ? { index: true, follow: true } : { index: false, follow: false },
  }
}

export const viewport: Viewport = { themeColor: '#141414', colorScheme: 'light' }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Nonce-based CSP requires dynamic rendering (see docs/architecture/csp-technical-spike.md).
  await connection()
  return (
    <html lang="es-CO" className={`${archivo.variable} ${plexMono.variable}`}>
      <body>
        <a
          href="#contenido"
          className="bg-signal text-on-signal fixed top-2 left-2 z-50 -translate-y-24 px-4 py-3 font-semibold focus:translate-y-0"
        >
          Saltar al contenido
        </a>
        {children}
      </body>
    </html>
  )
}
