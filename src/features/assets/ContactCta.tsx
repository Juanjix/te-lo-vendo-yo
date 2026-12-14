import { buttonClasses } from '@/ui/Button'
import { cx } from '@/ui/cx'
import { formatPrice } from './format'
import type { AssetPreview } from './types'

/**
 * Mobile: fixed bottom bar with price + primary action. The page reserves its height
 * (see --mobile-cta-height and scroll-padding-bottom) so it never hides content or keyboard focus.
 * Desktop: hidden — the inquiry panel lives in the sticky side column.
 */
export function MobileContactBar({ asset, targetId }: { asset: AssetPreview; targetId: string }) {
  return (
    <div
      data-testid="mobile-contact-bar"
      data-mobile-cta
      className="border-ink bg-paper-raised shadow-overlay fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t-2 px-4 py-3 lg:hidden"
    >
      <div className="min-w-0">
        <p className="text-ink-muted truncate text-xs">{asset.title}</p>
        <p className="tabular text-lg font-black">{formatPrice(asset.priceCop)}</p>
      </div>
      <a href={`#${targetId}`} className={cx(buttonClasses('primary', 'md'), 'shrink-0')}>
        Consultar
      </a>
    </div>
  )
}
