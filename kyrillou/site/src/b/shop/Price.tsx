import type { Frame } from '../../content/frames.ts'
import type { Dict, Locale } from '../../i18n/index.ts'
import { cn } from '../../lib/utils.ts'

/** Whole euros, the way each language writes them: €244, 244 €. */
export const euro = (locale: Locale, n: number) =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n)

/** The price; on sale, the original struck through after it. Screen readers hear which is which. */
export function Price({ f, t, locale }: { f: Frame; t: Dict; locale: Locale }) {
  if (f.was === null) return <span className="font-extrabold">{euro(locale, f.price)}</span>
  return (
    <>
      <span className="font-extrabold">
        <span className="sr-only">{t.shop.now}: </span>
        {euro(locale, f.price)}
      </span>{' '}
      <del className="text-[0.8em] font-medium text-taupe decoration-[1.5px]">
        <span className="sr-only">{t.shop.was}: </span>
        {euro(locale, f.was)}
      </del>
    </>
  )
}

/** The discount on a sale frame, as "−30%". */
export function Off({ f, className }: { f: Frame; className?: string }) {
  if (f.was === null) return null
  return (
    <span className={cn('inline-flex min-h-6 items-center whitespace-nowrap rounded-full px-2 text-xs font-extrabold', className)}>
      −{Math.round((1 - f.price / f.was) * 100)}%
    </span>
  )
}
