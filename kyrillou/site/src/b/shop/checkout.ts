// This device's open checkout (its Stripe session), so coming back to the basket, or opening checkout again, lets it go
// first: otherwise a customer's own hold would show their frames as sold out, or stand in the way of their next checkout.
const KEY = 'kyrillou-checkout'

export const openCheckout = () => { try { return localStorage.getItem(KEY) } catch { return null } }
export const rememberCheckout = (session: string) => { try { localStorage.setItem(KEY, session) } catch {} }
export const forgetCheckout = () => { try { localStorage.removeItem(KEY) } catch {} }

/** Lets this device's open checkout go, if it has one. Never fails: an unpaid checkout ends by itself after 30 minutes. */
export async function letCheckoutGo() {
  const session = openCheckout()
  if (!session) return
  try {
    const r = await fetch('/api/checkout/release/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ session }) })
    if (r.ok) forgetCheckout()
  } catch {}
}
