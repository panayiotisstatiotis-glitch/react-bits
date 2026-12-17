import type { Locale } from '../../i18n/index.ts'
import en from './en.ts'
import el from './el.ts'
import ru from './ru.ts'

// The shop's legal pages (EU consumer and data protection law), in every language. A lawyer or accountant should
// check them before real customers pay; the shop's details they show live in SHOP (src/lib/shop.ts).
export const LEGAL_PAGES = ['returns', 'terms', 'privacy'] as const
export type LegalKey = (typeof LEGAL_PAGES)[number]
/** A paragraph, a bullet list, numbered steps, the model cancellation form, or a link to another legal page. */
export type LegalBlock = string | { list: string[] } | { steps: string[] } | { form: string[] } | { to: LegalKey }
export type LegalDoc = { title: string; description: string; sections: { h: string; body: LegalBlock[] }[] }
export type LegalUi = { nav: string; contact: string; address: string; phone: string; email: string; vat: string; registration: string; updated: string; agree: string }
export type Legal = Record<LegalKey, LegalDoc> & { ui: LegalUi }

export const LEGAL: Record<Locale, Legal> = { en, el, ru }
export const LEGAL_UPDATED = '2026-12-15'
