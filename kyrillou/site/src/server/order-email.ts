// The owner's email for each paid online order, sent through Resend.
import type Stripe from 'stripe'
import { euro } from '../b/shop/money.ts'

export type OrderLine = { brand: string; model: string; model_name: string | null; color_code: string; quantity: number; price_eur: number }
export type Order = { lines: OrderLine[]; oversold: { brand: string; model: string; color_code: string }[] }

const money = (n: number) => euro('en', n)
export const frameName = (f: { brand: string; model: string; model_name?: string | null }) => [f.brand, f.model, f.model_name].filter(Boolean).join(' ')

/** Who paid, how it reaches them, which frames, and anything the shop has to sort out. */
export function orderEmail(session: Stripe.Checkout.Session, order: Order) {
  const c = session.customer_details
  const ship = session.collected_information?.shipping_details
  const a = ship?.address
  const pieces = order.lines.reduce((n, l) => n + l.quantity, 0)
  const total = money((session.amount_total ?? 0) / 100)
  const problems = [
    ...order.oversold.map((o) => `${o.brand} ${o.model} ${o.color_code} was paid for after its hold had ended, and none is left. Refund it in Stripe, or find one for the customer.`),
    ...(order.lines.length ? [] : ['This payment matches no order on the website. Look it up in Stripe before sending anything.']),
  ]
  const subject = [
    session.livemode ? '' : '[TEST] ',
    problems.length ? 'Needs attention: new order' : 'New order',
    `: ${pieces} ${pieces === 1 ? 'frame' : 'frames'}, ${total}, `,
    ship ? `delivery to ${a?.city ?? 'Cyprus'}` : 'pick up in store',
  ].join('')
  const text = [
    ...problems.map((p) => `NEEDS ATTENTION: ${p}`),
    ...(problems.length ? [''] : []),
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

/** Sends it, or does nothing while RESEND_API_KEY or ORDER_EMAIL_TO isn't set; throws if Resend says no, so Stripe tries again. */
export async function sendOrderEmail(session: Stripe.Checkout.Session, order: Order) {
  const key = process.env.RESEND_API_KEY
  const to = process.env.ORDER_EMAIL_TO
  if (!key || !to) {
    console.warn(`Order email not sent for ${session.id}: RESEND_API_KEY or ORDER_EMAIL_TO is not set`)
    return
  }
  const { subject, text } = orderEmail(session, order)
  const r = await fetch(`${process.env.RESEND_API_URL ?? 'https://api.resend.com'}/emails`, {
    method: 'POST',
    // Resend sends one email per key, so a retry after a lost answer doesn't send it twice.
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'idempotency-key': `order-${session.id}` },
    body: JSON.stringify({
      // onboarding@resend.dev works until the shop's domain is verified in Resend; it delivers only to the Resend account's own address.
      from: process.env.ORDER_EMAIL_FROM ?? 'Kyrillou Eyecare <onboarding@resend.dev>',
      to: [to], subject, text, ...(session.customer_details?.email ? { reply_to: session.customer_details.email } : {}),
    }),
  })
  if (!r.ok) throw new Error(`Resend answered ${r.status}: ${await r.text()}`)
}
