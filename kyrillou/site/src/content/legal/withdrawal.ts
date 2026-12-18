// Shared by the withdrawal page (in the browser) and its emails (on the server), so both say the same thing.
import type { Locale } from '../../i18n/index.ts'
import type { LegalWithdraw } from './index.ts'

/** A moment as the shop's customers read it: the date, and the time in Cyprus. */
export function cyprusTime(locale: Locale, at: string | Date) {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'Europe/Nicosia' }).format(new Date(at))
  return { date: f({ day: 'numeric', month: 'long', year: 'numeric' }), time: f({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) }
}

/** The withdrawal statement in the customer's language: the frames they named (one per line becomes a list), or the whole order. */
export const statementOf = (x: LegalWithdraw, frames: string) =>
  x.statement.replace('{frames}', frames.split('\n').map((l) => l.trim()).filter(Boolean).join(', ') || x.whole)

/** The order numbers in what was typed or pasted (a link, a note, lower case), in capitals; anything else as typed. */
export const orderOf = (text: string) => [...new Set(text.toUpperCase().match(/\bKE-[0-9A-F]{8}\b/g))].join(', ') || text.trim()
