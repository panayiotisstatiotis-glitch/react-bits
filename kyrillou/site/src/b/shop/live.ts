import { useEffect, useState } from 'react'
import { frameKey } from './key.ts'

// The same public settings as the admin panel (src/admin/supabase.ts). With the public key the database's own rules
// decide what shows: frames on sale only. Plain fetch, not the Supabase library, to keep the shop's pages light.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

let request: Promise<Map<string, number> | null> | undefined // one read per page, shared by everything on it
async function load() {
  if (!url || !key) return null
  try {
    const r = await fetch(`${url}/rest/v1/frames?select=brand,model,color_code,stock`, { headers: { apikey: key } })
    if (!r.ok) return null
    const rows: { brand: string; model: string; color_code: string; stock: number }[] = await r.json()
    return new Map(rows.map((f) => [frameKey(f.brand, f.model, f.color_code), f.stock]))
  } catch {
    return null
  }
}

/**
 * How many of a frame are left, read from the database when the page opens. Undefined until it answers, or when it
 * cannot be reached: then nothing is marked, and checkout checks again. A frame missing from the answer is not on sale: 0.
 * `first` runs before the read (the basket lets the device's own checkout go first); it must not fail.
 */
export function useStock(first?: () => Promise<void>): ((k: string) => number) | undefined {
  const [stock, setStock] = useState<Map<string, number> | null>()
  useEffect(() => { (request ??= first ? first().then(load) : load()).then(setStock) }, [])
  return stock ? (k) => stock.get(k) ?? 0 : undefined
}
