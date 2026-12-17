// The emails for each paid online order, sent through Resend: the owner's, and the customer's confirmation.
import type Stripe from 'stripe'
import { euro } from '../b/shop/money.ts'
import { LEGAL, type LegalKey } from '../content/legal/index.ts'
import { cyprusTime } from '../content/legal/withdrawal.ts'
import { getDict, locales, type Locale } from '../i18n/index.ts'
import { SITE_URL } from '../lib/seo.ts'
import { SHOP } from '../lib/shop.ts'
import { UUID } from './release.ts'

export type OrderLine = { brand: string; model: string; model_name: string | null; color_code: string; quantity: number; price_eur: number }
export type Order = { lines: OrderLine[]; oversold: { brand: string; model: string; color_code: string }[] }
/** What became of the customer's confirmation: sent, not sent (no shop sender yet, no address, no order), or refused by Resend. */
export type CustomerEmail = 'sent' | 'skipped' | 'refused'

const money = (n: number) => euro('en', n)
export const frameName = (f: { brand: string; model: string; model_name?: string | null }) => [f.brand, f.model, f.model_name].filter(Boolean).join(' ')
/** The order's reference for people (emails, order page, the withdrawal form): KE- and the start of its checkout id. */
export const orderRef = (checkout: string | null | undefined) => (checkout && UUID.test(checkout) ? `KE-${checkout.slice(0, 8).toUpperCase()}` : null)
const refOf = (s: Stripe.Checkout.Session) => orderRef(s.client_reference_id ?? s.metadata?.checkout_id)
const localeOf = (s: Stripe.Checkout.Session): Locale => ((locales as string[]).includes(s.locale ?? '') ? (s.locale as Locale) : 'en')
const pageUrl = (locale: Locale, path: string) => `${SITE_URL}/b/${locale}/${path}`

/** A legal page as plain text for emails: headings, paragraphs, lists, the model form, and links written out in full. */
function legalText(locale: Locale, key: LegalKey) {
  const L = LEGAL[locale]
  return [L[key].title, '', ...L[key].sections.flatMap((s) => [
    s.h,
    ...s.body.flatMap((b) =>
      typeof b === 'string' ? [b]
      : 'list' in b ? b.list.map((x) => `- ${x}`)
      : 'steps' in b ? b.steps.map((x, i) => `${i + 1}. ${x}`)
      : 'form' in b ? ['', ...b.form.map((x) => `    ${x}`), '']
      : 'to' in b ? [`${L[b.to].title}: ${pageUrl(locale, `${b.to}/`)}`]
      : [`${L.withdraw.link}: ${pageUrl(locale, 'withdraw/')}`]),
    '',
  ])].join('\n')
}

/** The shop's details, as the law asks for them on every confirmation. */
export function contactText(locale: Locale) {
  const ui = LEGAL[locale].ui
  return [SHOP.name, ui.address, `${ui.phone}: ${SHOP.phone}`, ...(SHOP.email ? [`${ui.email}: ${SHOP.email}`] : []), `${ui.vat}: ${SHOP.vat}`, `${ui.registration}: ${SHOP.registration}`].join('\n')
}

/** Who paid, how it reaches them, which frames, and anything the shop has to sort out. */
export function orderEmail(session: Stripe.Checkout.Session, order: Order, customer?: CustomerEmail) {
  const c = session.customer_details
  const ship = session.collected_information?.shipping_details
  const a = ship?.address
  const ref = refOf(session)
  const pieces = order.lines.reduce((n, l) => n + l.quantity, 0)
  const total = money((session.amount_total ?? 0) / 100)
  const problems = [
    ...order.oversold.map((o) => `${o.brand} ${o.model} ${o.color_code} was paid for after its hold had ended, and none is left. Refund it in Stripe, or find one for the customer.`),
    ...(order.lines.length ? [] : ['This payment matches no order on the website. Look it up in Stripe before sending anything.']),
    ...(order.lines.length && customer && customer !== 'sent'
      ? [`The customer was not emailed an order confirmation (${customer === 'refused' ? 'Resend refused their address' : "the shop's own email address isn't set up in Resend yet"}). Put a printed copy of the website's Delivery and returns page, with the cancellation form, in the parcel, or hand it over at pick-up.`]
      : []),
  ]
  const subject = [
    session.livemode ? '' : '[TEST] ',
    problems.length ? 'Needs attention: new order' : 'New order',
    ref ? ` ${ref}` : '',
    `: ${pieces} ${pieces === 1 ? 'frame' : 'frames'}, ${total}, `,
    ship ? `delivery to ${a?.city ?? 'Cyprus'}` : 'pick up in store',
  ].join('')
  const text = [
    ...problems.map((p) => `NEEDS ATTENTION: ${p}`),
    ...(problems.length ? [''] : []),
    ...(ref ? [`Order: ${ref}`] : []),
    `Customer: ${c?.name ?? ship?.name ?? 'no name given'}`,
    `Email: ${c?.email ?? '-'}`,
    `Phone: ${c?.phone ?? '-'}`,
    '',
    ...(ship ? ['Deliver to:', ship.name, a?.line1, a?.line2, [a?.postal_code, a?.city].filter(Boolean).join(' '), a?.country === 'CY' ? 'Cyprus' : a?.country].filter(Boolean) : ['Pick up in store: the customer collects it at the shop.']),
    '',
    'Frames:',
    ...order.lines.map((l) => `${l.quantity} × ${frameName(l)}, colour ${l.color_code}: ${money(l.price_eur * l.quantity)}`),
    ...(session.shipping_cost ? [`Delivery: ${money(session.shipping_cost.amount_total / 100)}`] : []),
    `Total paid: ${total}`,
    '',
    `Stripe checkout: ${session.id} (Stripe dashboard, Payments)`,
    ...(session.livemode ? [] : ['This was a test payment with a test card: nothing was charged and nothing needs sending.']),
  ]
  return { subject, text: text.join('\n') }
}

/** The customer's confirmation, in the language they ordered in: the order, where it goes, how to cancel online, then the
 * delivery and returns terms with the model form and the shop's details, which the law wants them to keep. */
export function customerEmail(session: Stripe.Checkout.Session, order: Order) {
  const locale = localeOf(session)
  const { email: e, ui, terms, privacy } = LEGAL[locale]
  const t = getDict(locale)
  const cost = (n: number) => euro(locale, n)
  const ref = refOf(session) ?? session.id
  const ship = session.collected_information?.shipping_details
  const a = ship?.address
  const { date } = cyprusTime(locale, new Date())
  const soldOut = (l: OrderLine) => order.oversold.some((o) => o.brand === l.brand && o.model === l.model && o.color_code === l.color_code)
  const text = [
    e.thanks,
    '',
    e.order.replace('{ref}', ref).replace('{date}', date),
    '',
    ...order.lines.flatMap((l) => [`${l.quantity} × ${frameName(l)} ${l.color_code}: ${cost(l.price_eur * l.quantity)}`, ...(soldOut(l) ? [e.soldOut] : [])]),
    ...(session.shipping_cost ? [`${t.checkout.delivery}: ${cost(session.shipping_cost.amount_total / 100)}`] : []),
    `${t.checkout.totalPaid}: ${cost((session.amount_total ?? 0) / 100)}`,
    '',
    ...(ship
      ? [e.shipTo, ship.name, a?.line1, a?.line2, [a?.postal_code, a?.city].filter(Boolean).join(' '), a?.country === 'CY' ? e.country : a?.country].filter(Boolean)
      : [e.pickup.replace('{address}', ui.address)]),
    '',
    e.cancel,
    pageUrl(locale, `withdraw/?order=${ref}`),
    ...(session.livemode ? [] : ['', e.test]),
    '',
    '————',
    '',
    legalText(locale, 'returns'),
    '————',
    '',
    contactText(locale),
    '',
    `${terms.title}: ${pageUrl(locale, 'terms/')}`,
    `${privacy.title}: ${pageUrl(locale, 'privacy/')}`,
  ]
  return { subject: `${session.livemode ? '' : '[TEST] '}${e.subject.replace('{ref}', ref)}`, text: text.join('\n') }
}

/** One email through Resend; the idempotency key means a retry after a lost answer sends nothing twice. */
export function sendEmail(email: { to: string; subject: string; text: string; reply_to?: string }, idempotencyKey: string) {
  return fetch(`${process.env.RESEND_API_URL ?? 'https://api.resend.com'}/emails`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': idempotencyKey },
    // onboarding@resend.dev works until the shop's domain is verified in Resend; it delivers only to the Resend account's own address.
    body: JSON.stringify({ from: process.env.ORDER_EMAIL_FROM ?? 'Kyrillou Eyecare <onboarding@resend.dev>', ...email, to: [email.to] }),
  })
}

/** Sends the customer's confirmation, only from the shop's own address (ORDER_EMAIL_FROM): Resend's test sender reaches
 * no one but the account owner. An address Resend refuses is given up on, and the shop is told; Resend being down
 * throws, so Stripe tries again. */
export async function sendCustomerEmail(session: Stripe.Checkout.Session, order: Order): Promise<CustomerEmail> {
  const to = session.customer_details?.email
  if (!process.env.RESEND_API_KEY || !process.env.ORDER_EMAIL_FROM || !to || !order.lines.length) return 'skipped'
  const r = await sendEmail({ to, ...customerEmail(session, order), ...(SHOP.email ? { reply_to: SHOP.email } : {}) }, `customer-${session.id}`)
  if (r.ok) return 'sent'
  const why = `Resend answered ${r.status}: ${await r.text()}`
  if (r.status >= 500 || r.status === 429) throw new Error(why)
  console.error(`Customer email for ${session.id} not sent.`, why)
  return 'refused'
}

/** Sends the owner's email, or does nothing while RESEND_API_KEY or ORDER_EMAIL_TO isn't set; throws if Resend says no, so Stripe tries again. */
export async function sendOrderEmail(session: Stripe.Checkout.Session, order: Order, customer?: CustomerEmail) {
  const to = process.env.ORDER_EMAIL_TO
  if (!process.env.RESEND_API_KEY || !to) {
    console.warn(`Order email not sent for ${session.id}: RESEND_API_KEY or ORDER_EMAIL_TO is not set`)
    return
  }
  const r = await sendEmail({ to, ...orderEmail(session, order, customer), ...(session.customer_details?.email ? { reply_to: session.customer_details.email } : {}) }, `order-${session.id}`)
  if (!r.ok) throw new Error(`Resend answered ${r.status}: ${await r.text()}`)
}
