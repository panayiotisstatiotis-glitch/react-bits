import { useMemo, useSyncExternalStore } from 'react'

// The basket lives on the visitor's device only (frame → how many). It holds nothing back from other buyers:
// the stock is checked again when the basket is shown, and at checkout.
const KEY = 'kyrillou-basket'
const CHANGED = 'kyrillou-basket' // this tab's own changes; other tabs hear the storage event

export type Basket = Record<string, number>

/** What was stored, as frame → how many; anything else (edited by hand, an old format) is dropped, never trusted. */
export function parseBasket(raw: string | null): Basket {
  let o: unknown
  try { o = JSON.parse(raw ?? '{}') } catch { return {} }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return {}
  return Object.fromEntries(Object.entries(o).filter(([slug, n]) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) && Number.isInteger(n) && n > 0))
}

const read = () => { try { return localStorage.getItem(KEY) } catch { return null } }
const subscribe = (changed: () => void) => {
  addEventListener('storage', changed)
  addEventListener(CHANGED, changed)
  return () => { removeEventListener('storage', changed); removeEventListener(CHANGED, changed) }
}

/** The basket as it is stored now, read once (checkout sends it). */
export const readBasket = () => parseBasket(read())

/** The basket, or null until it has been read on the device (the page is built without one). */
export function useBasket(): Basket | null {
  const raw = useSyncExternalStore(subscribe, read, () => undefined)
  return useMemo(() => (raw === undefined ? null : parseBasket(raw)), [raw])
}

/** Sets how many of a frame are in the basket; 0 takes it out. */
export function setInBasket(slug: string, n: number) {
  const b = parseBasket(read())
  if (n > 0) b[slug] = n
  else delete b[slug]
  try { localStorage.setItem(KEY, JSON.stringify(b)) } catch {} // storage switched off: the basket just stays empty
  dispatchEvent(new Event(CHANGED))
}

/** Empties the basket: its order is paid. */
export function clearBasket() {
  try { localStorage.removeItem(KEY) } catch {}
  dispatchEvent(new Event(CHANGED))
}

export const basketCount = (b: Basket | null) => (b ? Object.values(b).reduce((a, n) => a + n, 0) : 0)
