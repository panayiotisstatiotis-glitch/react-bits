// The website server's connections, made from the settings in Vercel; null while one isn't set.
import { createClient } from '@supabase/supabase-js'
import Stripe from 'stripe'

/** The database with the secret key: the checkout functions are the server's alone. */
export function serverDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SECRET_KEY
  return url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null
}

/** Stripe with the secret key. STRIPE_API_BASE points it at the tests' stand-in. */
export function stripeClient() {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) return null
  const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null
  return new Stripe(key, base ? { host: base.hostname, port: base.port, protocol: base.protocol === 'http:' ? 'http' : 'https' } : {})
}
