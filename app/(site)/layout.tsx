import { PrototypeNotice } from '@/features/site-chrome/PrototypeNotice'
import { SiteFooter } from '@/features/site-chrome/SiteFooter'
import { SiteHeader } from '@/features/site-chrome/SiteHeader'

/** Public boundary: everything a visitor can reach. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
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
