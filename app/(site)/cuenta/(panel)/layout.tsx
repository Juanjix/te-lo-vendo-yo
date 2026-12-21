import type { Metadata } from 'next'
import { AccountNav } from '@/features/owner-listing/controls'

export const metadata: Metadata = { robots: { index: false } }

/** Frame only. Every page checks the session itself (layouts do not re-run on navigation). */
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AccountNav />
      {children}
    </>
  )
}
