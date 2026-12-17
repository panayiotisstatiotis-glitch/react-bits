// POST /api/stripe-webhook/ — Stripe's word on each checkout. Paid: the held sales become paid and the owner gets
// the order email. Expired: the frames go back into stock. Each event is handled once; a failure answers 500,
// so Stripe sends it again.
import { NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { serverDb, stripeClient } from '../../../src/server/clients.ts'
import { sendCustomerEmail, sendOrderEmail, type Order } from '../../../src/server/order-email.ts'
import { UUID } from '../../../src/server/release.ts'

const answer = (status: number, body: object) => NextResponse.json(body, { status })

export async function POST(req: Request) {
  const stripe = stripeClient()
  const db = serverDb()
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!stripe || !db || !secret) return answer(503, { error: 'Online payment is not set up yet' })
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get('stripe-signature') ?? '', secret)
  } catch {
    return answer(400, { error: 'Not signed by Stripe' })
  }
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.expired') return answer(200, { ignored: event.type })
  const session = event.data.object
  const ref = session.client_reference_id ?? session.metadata?.checkout_id ?? ''
  const checkout = UUID.test(ref) ? ref : null

  const claim = await db.rpc('stripe_event_claim', { p_id: event.id, p_type: event.type })
  if (claim.error) return answer(500, { error: 'Try again' })
  if (!claim.data) return answer(200, { duplicate: true })
  try {
    if (event.type === 'checkout.session.expired') {
      if (checkout) {
        const r = await db.rpc('checkout_expire', { p_checkout: checkout, p_session: session.id })
        if (r.error) throw r.error
      }
    } else if (session.payment_status === 'paid') {
      let order: Order = { lines: [], oversold: [] }
      if (checkout) {
        const r = await db.rpc('checkout_paid', { p_checkout: checkout, p_session: session.id })
        if (r.error) throw r.error
        order = r.data
      }
      // The customer's first, so the shop's email can say whether they got it; both are idempotent if Stripe retries.
      await sendOrderEmail(session, order, await sendCustomerEmail(session, order))
    }
    return answer(200, { received: true })
  } catch (e) {
    console.error('Stripe event', event.id, e)
    await db.rpc('stripe_event_unclaim', { p_id: event.id }) // so Stripe's next try is handled
    return answer(500, { error: 'Try again' })
  }
}
