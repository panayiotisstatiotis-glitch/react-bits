import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Set in Vercel's settings (and by scripts/build-fixture.mjs for the tests). Both are public by design: what they allow is
// decided by the database's own rules (supabase/migrations). The secret key never goes in the site.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
export const configured = Boolean(url && key)

let client: SupabaseClient | undefined
/** The browser's client, made on first use, never while the page is built. */
export const supabase = () => (client ??= createClient(url!, key!))
