// GET /api/checkout/status/?session_id=cs_… — for the order page after paying: how the checkout ended, and what was bought.
import { NextResponse } from 'next/server'
import { stripeClient } from '../../../../src/server/clients.ts'
import { orderRef } from '../../../../src/server/order-email.ts'
import { SESSION_ID } from '../../../../src/server/release.ts'

export async function GET(req: Request) {
  const stripe = stripeClient()
  if (!stripe) return NextResponse.json({ error: 'Online payment is not set up yet' }, { status: 503 })
  const id = new URL(req.url).searchParams.get('session_id') ?? ''
  if (!SESSION_ID.test(id)) return NextResponse.json({ error: 'Not a checkout' }, { status: 400 })
  try {
    const s = await stripe.checkout.sessions.retrieve(id, { expand: ['line_items'] })
    return NextResponse.json({
      status: s.status,
      paid: s.payment_status === 'paid',
      ref: orderRef(s.client_reference_id ?? s.metadata?.checkout_id),
      email: s.customer_details?.email ?? null,
      pickup: !s.shipping_address_collection,
      total: (s.amount_total ?? 0) / 100,
      items: (s.line_items?.data ?? []).map((i) => ({ name: i.description, quantity: i.quantity, amount: i.amount_total / 100 })),
      delivery: (s.shipping_cost?.amount_total ?? 0) / 100,
    })
  } catch {
    return NextResponse.json({ error: 'No such checkout' }, { status: 404 })
  }
}
