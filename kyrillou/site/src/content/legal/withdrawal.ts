// Shared by the withdrawal page (in the browser) and its emails (on the server), so both say the same thing.
import type { Locale } from '../../i18n/index.ts'
import type { LegalWithdraw } from './index.ts'

/** A moment as the shop's customers read it: the date, and the time in Cyprus. */
export function cyprusTime(locale: Locale, at: string | Date) {
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...o, timeZone: 'Europe/Nicosia' }).format(new Date(at))
  return { date: f({ day: 'numeric', month: 'long', year: 'numeric' }), time: f({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) }
}

/** The withdrawal statement in the customer's language: the frames they named, or the whole order. */
export const statementOf = (x: LegalWithdraw, frames: string) => x.statement.replace('{frames}', frames.trim() || x.whole)
