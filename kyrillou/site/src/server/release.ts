import type { SupabaseClient } from '@supabase/supabase-js'
import type Stripe from 'stripe'

export const SESSION_ID = /^cs_\w{1,200}$/
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Lets a device's last checkout go: Stripe closes its page, so it can't be paid any more, and its frames go back into
 * stock now rather than when Stripe's message comes (that message then changes nothing). A checkout already paid or
 * already ended is left alone: the webhook settles it.
 */
export async function releaseCheckout(stripe: Stripe, db: SupabaseClient, id: string) {
  let session: Stripe.Checkout.Session
  try {
    session = await stripe.checkout.sessions.expire(id)
  } catch {
    return // paid, ended already, or no such checkout: nothing to let go
  }
  const checkout = session.client_reference_id ?? ''
  if (!UUID.test(checkout)) return
  const r = await db.rpc('checkout_expire', { p_checkout: checkout, p_session: session.id })
  if (r.error) console.error('checkout_expire', r.error) // Stripe's expired message will put the stock back instead
}
