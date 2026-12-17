import type { Locale } from '../../i18n/index.ts'
import en from './en.ts'
import el from './el.ts'
import ru from './ru.ts'

// The shop's legal pages (EU consumer and data protection law), in every language. A lawyer or accountant should
// check them before real customers pay; the shop's details they show live in SHOP (src/lib/shop.ts).
export const LEGAL_PAGES = ['returns', 'terms', 'privacy'] as const
export type LegalKey = (typeof LEGAL_PAGES)[number]
/** A paragraph, a bullet list, numbered steps, the model cancellation form, a link to another legal page, or the online withdrawal button. */
export type LegalBlock = string | { list: string[] } | { steps: string[] } | { form: string[] } | { to: LegalKey } | { action: 'withdraw' }
export type LegalDoc = { title: string; description: string; sections: { h: string; body: LegalBlock[] }[] }
export type LegalUi = { nav: string; contact: string; address: string; phone: string; email: string; vat: string; registration: string; updated: string; agree: string }
/** The customer's order confirmation email. */
export type LegalEmail = { subject: string; thanks: string; order: string; shipTo: string; country: string; pickup: string; soldOut: string; cancel: string; test: string }
/** The online withdrawal: the button's label (fixed by law), the form, its two steps, and the acknowledgement email. */
export type LegalWithdraw = Record<
  'link' | 'title' | 'description' | 'intro' | 'name' | 'email' | 'emailHint' | 'order' | 'orderHint' | 'frames' | 'framesHint' | 'next' | 'check'
  | 'statement' | 'whole' | 'to' | 'orderLabel' | 'nameLabel' | 'emailLabel' | 'edit' | 'confirm' | 'sending' | 'done' | 'at' | 'emailed'
  | 'notEmailed' | 'then' | 'tooMany' | 'failed' | 'required' | 'badEmail' | 'ackSubject' | 'ackIntro' | 'ackNotYou',
  string
>
export type Legal = Record<LegalKey, LegalDoc> & { ui: LegalUi; email: LegalEmail; withdraw: LegalWithdraw }

export const LEGAL: Record<Locale, Legal> = { en, el, ru }
export const LEGAL_UPDATED = '2026-12-17'
