// POST /api/withdraw/ { locale, name, email, order, frames? }: the law's online withdrawal ("Withdraw from contract here").
// Records the statement, emails the customer what they sent and when (the acknowledgement the law asks for), and tells
// the shop. 200 { at, emailed } · 400 the form is incomplete · 429 { error: 'too_many' } (the database's daily caps).
import { NextResponse } from 'next/server'
import { LEGAL } from '../../../src/content/legal/index.ts'
import { cyprusTime, statementOf } from '../../../src/content/legal/withdrawal.ts'
import { locales, type Locale } from '../../../src/i18n/index.ts'
import { SHOP } from '../../../src/lib/shop.ts'
import { serverDb } from '../../../src/server/clients.ts'
import { contactText, sendEmail } from '../../../src/server/order-email.ts'

type Withdrawal = { locale: Locale; name: string; email: string; order: string; frames: string }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// The database's limits, checked here first so a visitor gets a 400 rather than a database error.
const text = (v: unknown, min: number, max: number) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max
const answer = (status: number, body: object) => NextResponse.json(body, { status })

export async function POST(req: Request) {
  const db = serverDb()
  if (!db) return answer(503, { error: 'Online withdrawal is not set up yet' })
  const { locale, name, email, order, frames = '' } = (await req.json().catch(() => null)) ?? {}
  if (!locales.includes(locale) || !text(name, 1, 200) || !text(email, 3, 254) || !EMAIL.test(email.trim()) || !text(order, 1, 300) || !text(frames, 0, 1000))
    return answer(400, { error: 'Fill in your name, email address and order' })
  const w: Withdrawal = { locale, name: name.trim(), email: email.trim(), order: order.trim(), frames: frames.trim() }
  const r = await db.rpc('submit_withdrawal', { p_locale: w.locale, p_name: w.name, p_email: w.email, p_order: w.order, p_frames: w.frames })
  if (r.error) {
    if (r.error.message === 'too_many') return answer(429, { error: 'too_many' })
    console.error('submit_withdrawal', r.error)
    return answer(500, { error: 'Could not record the withdrawal' })
  }
  const { id, created_at: at } = r.data as { id: string; created_at: string }
  // It counts once it is recorded: an email that fails is logged, never a reason to tell the customer it didn't go through.
  const [emailed] = await Promise.all([acknowledge(id, at, w), tellShop(id, at, w)])
  return answer(200, { at, emailed })
}

/** What the customer sent, as the page showed it before they confirmed. */
function sent(w: Withdrawal) {
  const { withdraw: x, ui } = LEGAL[w.locale]
  return [`${x.to}: ${[SHOP.name, ui.address, SHOP.email].filter(Boolean).join(', ')}`, '', statementOf(x, w.frames), '', `${x.orderLabel}: ${w.order}`, `${x.nameLabel}: ${w.name}`, `${x.emailLabel}: ${w.email}`]
}

/** The acknowledgement, in the customer's language. Only from the shop's own address (ORDER_EMAIL_FROM): Resend's test
 * sender reaches no one but the account owner. True when Resend took it. */
async function acknowledge(id: string, at: string, w: Withdrawal) {
  if (!process.env.RESEND_API_KEY || !process.env.ORDER_EMAIL_FROM) return false
  const x = LEGAL[w.locale].withdraw
  const { date, time } = cyprusTime(w.locale, at)
  const text = [x.ackIntro.replace('{date}', date).replace('{time}', time), '', ...sent(w), '', x.ackNotYou, '', '————', '', contactText(w.locale)].join('\n')
  try {
    const r = await sendEmail({ to: w.email, subject: x.ackSubject, text, ...(SHOP.email ? { reply_to: SHOP.email } : {}) }, `withdrawal-ack-${id}`)
    if (r.ok) return true
    console.error(`Withdrawal ${id}: no confirmation sent. Resend answered ${r.status}: ${await r.text()}`)
  } catch (e) {
    console.error(`Withdrawal ${id}: no confirmation sent.`, e)
  }
  return false
}

/** The shop's notice, in English, to the order inbox; replying reaches the customer. */
async function tellShop(id: string, at: string, w: Withdrawal) {
  const to = process.env.ORDER_EMAIL_TO
  if (!process.env.RESEND_API_KEY || !to) return console.warn(`Withdrawal ${id}: the shop wasn't emailed (RESEND_API_KEY or ORDER_EMAIL_TO is not set)`)
  const { date, time } = cyprusTime('en', at)
  const text = [
    `A customer withdrew from their contract online on ${date} at ${time}, Cyprus time.`,
    'Refund the frames and the delivery they paid within 14 days of today. You may wait until the frames are back, or until they show they have sent them. Reply to this email to reach them.',
    '',
    `Order: ${w.order}`,
    `Name: ${w.name}`,
    `Email: ${w.email}`,
    `Frames: ${w.frames || 'the whole order'}`,
    '',
    'What they sent, in their language:',
    ...sent(w),
  ].join('\n')
  try {
    const r = await sendEmail({ to, subject: `Withdrawal from contract: ${w.order.replace(/\s+/g, ' ').slice(0, 80)}`, text, reply_to: w.email }, `withdrawal-${id}`)
    if (!r.ok) console.error(`Withdrawal ${id}: the shop's notice was not sent. Resend answered ${r.status}: ${await r.text()}`)
  } catch (e) {
    console.error(`Withdrawal ${id}: the shop's notice was not sent.`, e)
  }
}
