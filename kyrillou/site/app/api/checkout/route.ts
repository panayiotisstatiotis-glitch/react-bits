// POST /api/checkout/ { locale, delivery: 'ship' | 'pickup', items: [{ brand, model, color_code, quantity }], replaces? }
// Holds the basket (all or none) and opens Stripe's embedded checkout for it: 200 { clientSecret, session }, or
// 409 { short: [{ brand, model, color_code, left }] } naming every frame without enough left, with nothing held.
// `replaces` is the device's previous checkout (a reload, or back to the basket and on again): it is let go first,
// so a customer's own hold never stands in their way.
import { NextResponse } from 'next/server'
import { getDict, locales, type Locale } from '../../../src/i18n/index.ts'
import { DELIVERY_FEE_EUR } from '../../../src/lib/shop.ts'
import { serverDb, stripeClient } from '../../../src/server/clients.ts'
import { frameName, type OrderLine } from '../../../src/server/order-email.ts'
import { releaseCheckout, SESSION_ID } from '../../../src/server/release.ts'

type Item = { brand: string; model: string; color_code: string; quantity: number }
const text = (v: unknown) => typeof v === 'string' && v.length > 0 && v.length <= 100
const isItem = (i: Item) => i && text(i.brand) && text(i.model) && text(i.color_code) && Number.isInteger(i.quantity) && i.quantity >= 1 && i.quantity <= 100
const answer = (status: number, body: object) => NextResponse.json(body, { status })

export async function POST(req: Request) {
  const db = serverDb()
  const stripe = stripeClient()
  if (!db || !stripe) return answer(503, { error: 'Online payment is not set up yet' })
  const body = await req.json().catch(() => null)
  const { locale, delivery, items, replaces } = body ?? {}
  if (!locales.includes(locale) || (delivery !== 'ship' && delivery !== 'pickup')) return answer(400, { error: 'Unknown language or delivery' })
  if (!Array.isArray(items) || items.length === 0 || items.length > 50 || !items.every(isItem)) return answer(400, { error: 'Not a basket' })
  if (replaces !== undefined && (typeof replaces !== 'string' || !SESSION_ID.test(replaces))) return answer(400, { error: 'Not a checkout' })

  if (replaces) await releaseCheckout(stripe, db, replaces)
  await db.rpc('release_stale_holds') // checkouts that ended long ago give their frames back first; if this fails, the next one will
  const held = await db.rpc('checkout_hold', { p_items: items.map(({ brand, model, color_code, quantity }: Item) => ({ brand, model, color_code, quantity })) })
  if (held.error) {
    console.error('checkout_hold', held.error)
    return answer(500, { error: 'Could not open checkout' })
  }
  if (held.data.short) return answer(409, { short: held.data.short })
  const { checkout_id: checkout, lines } = held.data as { checkout_id: string; lines: OrderLine[] }
  const t = getDict(locale as Locale)
  try {
    const session = await stripe.checkout.sessions.create({
      ui_mode: 'embedded_page',
      mode: 'payment',
      locale: locale as Locale,
      line_items: lines.map((l) => ({
        quantity: l.quantity,
        price_data: { currency: 'eur', unit_amount: Math.round(l.price_eur * 100), product_data: { name: frameName(l), description: `${t.shop.colourCode} ${l.color_code}` } },
      })),
      client_reference_id: checkout,
      metadata: { checkout_id: checkout },
      payment_intent_data: { metadata: { checkout_id: checkout } },
      allowed_payment_method_types: ['card'], // paid the moment it completes: no bank transfers that settle days later
      phone_number_collection: { enabled: true },
      // Stripe asks for at least 30 minutes; the minute over keeps clear of that while the request is on its way.
      expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
      return_url: `${new URL(req.url).origin}/b/${locale}/checkout/done/?session_id={CHECKOUT_SESSION_ID}`,
      ...(delivery === 'ship'
        ? {
            shipping_address_collection: { allowed_countries: ['CY'] },
            shipping_options: [{ shipping_rate_data: { type: 'fixed_amount', display_name: t.checkout.delivery, fixed_amount: { amount: DELIVERY_FEE_EUR * 100, currency: 'eur' } } }],
          }
        : { name_collection: { individual: { enabled: true, optional: false } } }), // the address form asks for a name; pickup needs one too
    })
    return answer(200, { clientSecret: session.client_secret, session: session.id })
  } catch (e) {
    console.error('Stripe checkout session', e)
    await db.rpc('checkout_expire', { p_checkout: checkout }) // let the hold go at once
    return answer(502, { error: 'Could not open checkout' })
  }
}
