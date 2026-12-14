import type { Locale } from '../../i18n/index.ts'

/** Euros the way each language writes them (€244, 244 €), with cents only when the amount has them. */
export function euro(locale: Locale, n: number) {
  const digits = Math.round(n * 100) % 100 ? 2 : 0
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n)
}

/** A sale frame's discount in whole percent, or null when it isn't on sale or the discount is under 5% (no "−1%" badges). */
export function discount(price: number, was: number | null) {
  const pct = was === null ? 0 : Math.round((1 - price / was) * 100)
  return pct >= 5 ? pct : null
}
