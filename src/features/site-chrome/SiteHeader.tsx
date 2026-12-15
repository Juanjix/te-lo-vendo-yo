import Link from 'next/link'
import { buttonClasses } from '@/ui/Button'
import { Logo } from './Logo'
import { MobileNav } from './MobileNav'
import { PRIMARY_NAV } from './navigation'

export function SiteHeader() {
  return (
    <header data-site-header className="border-ink bg-paper sticky top-0 z-40 border-b-2">
      <div className="px-gutter max-w-page relative mx-auto flex h-16 items-center justify-between gap-4">
        <Logo />
        <nav aria-label="Principal" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {PRIMARY_NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="hover:decoration-ink inline-flex min-h-11 items-center px-3 text-sm font-semibold underline decoration-transparent decoration-2 underline-offset-8 transition-standard"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <span className="hidden sm:block">
            <Link href="/vender" className={buttonClasses('primary', 'md')}>
              Quiero vender
            </Link>
          </span>
          <MobileNav />
        </div>
      </div>
    </header>
  )
}
