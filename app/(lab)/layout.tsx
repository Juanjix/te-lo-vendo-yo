import { PrototypeNotice } from '@/features/site-chrome/PrototypeNotice'
import { SiteFooter } from '@/features/site-chrome/SiteFooter'
import { SiteHeader } from '@/features/site-chrome/SiteHeader'

/**
 * Internal boundary: isolated prototypes (/preview/*) and the Design Lab (/design-lab).
 * Each page checks its own flag and answers 404 when disabled (production default).
 */
export default function LabLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PrototypeNotice />
      <SiteHeader />
      <main id="contenido" tabIndex={-1} className="focus:outline-none">
        {children}
      </main>
      <SiteFooter />
    </>
  )
}
