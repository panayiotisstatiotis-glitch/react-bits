'use client'
import { useEffect, useState } from 'react'
import { ArrowLeft, Phone } from 'lucide-react'
import { loadStripe } from '@stripe/stripe-js/pure'
import type { Dict, Locale } from '../../i18n/index.ts'
import { cn } from '../../lib/utils.ts'
import { btn } from '../ui.ts'
import { readBasket } from './basket.ts'
import { openCheckout, rememberCheckout } from './checkout.ts'

export type CheckoutFrame = { slug: string; brand: string; model: string; color_code: string }
type Short = { brand: string; model: string; color_code: string; left: number }
type Result = { kind: 'open'; mount: (at: string) => void } | { kind: 'choose' } | { kind: 'empty' } | { kind: 'short'; short: Short[] } | { kind: 'failed' }

const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
// One checkout per page load: React runs effects twice while developing, and two would hold the basket twice.
let opening: Promise<Result> | undefined

async function open(locale: Locale, frames: CheckoutFrame[]): Promise<Result> {
  const delivery = new URLSearchParams(location.search).get('delivery')
  if (delivery !== 'ship' && delivery !== 'pickup') return { kind: 'choose' }
  const items = Object.entries(readBasket()).flatMap(([slug, quantity]) => {
    const f = frames.find((x) => x.slug === slug)
    return f ? [{ brand: f.brand, model: f.model, color_code: f.color_code, quantity }] : []
  })
  if (!items.length) return { kind: 'empty' }
  try {
    const r = await fetch('/api/checkout/', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ locale, delivery, items, replaces: openCheckout() ?? undefined }),
    })
    if (r.status === 409) return { kind: 'short', short: (await r.json()).short }
    if (!r.ok || !key) return { kind: 'failed' }
    const { clientSecret, session } = await r.json()
    rememberCheckout(session)
    const stripe = await loadStripe(key)
    if (!stripe) return { kind: 'failed' }
    const page = await stripe.createEmbeddedCheckoutPage({ fetchClientSecret: async () => clientSecret })
    return { kind: 'open', mount: (at) => page.mount(at) }
  } catch {
    return { kind: 'failed' } // Try again reloads, which lets this attempt's hold go (see `replaces`)
  }
}

/**
 * Opens Stripe's payment page for the basket on this device, with delivery or pick up as chosen in the basket. The
 * basket is held while it is open; a frame sold meanwhile is named instead, with nothing held.
 */
export default function Checkout({ frames, locale, latin, t, phoneHref }: { frames: CheckoutFrame[]; locale: Locale; latin?: string; t: Dict; phoneHref: string }) {
  const [state, setState] = useState<Result>()
  useEffect(() => {
    let gone = false
    ;(opening ??= open(locale, frames)).then((r) => {
      if (gone) return
      if (r.kind === 'choose') return location.replace(`/b/${locale}/basket/`) // delivery is chosen in the basket
      if (r.kind === 'open') r.mount('#pay')
      setState(r)
    })
    return () => { gone = true }
  }, [locale, frames])
  return (
    <>
      <a href={`/b/${locale}/basket/`} className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-taupe underline-offset-4 transition-colors duration-150 ease-out hover:text-accent hover:underline">
        <ArrowLeft aria-hidden="true" className="size-4" />
        {t.checkout.back}
      </a>
      <div aria-live="polite">
        {!state && <p className="mt-8 text-taupe">{t.checkout.opening}</p>}
        {state?.kind === 'empty' && (
          <div className="mt-8">
            <p className="text-lg text-taupe">{t.basket.empty}</p>
            <a href={`/b/${locale}/shop/`} className={cn(btn.secondary, 'mt-6')}>{t.basket.toShop}</a>
          </div>
        )}
        {state?.kind === 'short' && (
          <div className="mt-8 max-w-3xl rounded-[1.75rem] gloss p-6 md:p-8">
            <p className="font-bold">{t.checkout.justSold}</p>
            <ul className="mt-3 grid gap-1.5">
              {state.short.map((s) => (
                <li key={`${s.brand} ${s.model} ${s.color_code}`}>
                  <span lang={latin}>{s.brand} {s.model} {s.color_code}</span>:{' '}
                  <span className="font-bold text-accent">{s.left ? t.basket.onlyLeft.replace('{n}', String(s.left)) : t.shop.soldOut}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {state?.kind === 'failed' && (
          <div className="mt-8 max-w-3xl rounded-[1.75rem] gloss p-6 md:p-8">
            <p className="leading-relaxed">{t.checkout.failed}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={() => location.reload()} className={btn.primary}>{t.checkout.tryAgain}</button>
              <a href={phoneHref} className={btn.secondary}>
                <Phone aria-hidden="true" className="size-5" />
                {t.shop.reserve}
              </a>
            </div>
          </div>
        )}
      </div>
      {/* Stripe's page goes in here; React leaves its inside alone. */}
      <div id="pay" className="mt-8 overflow-hidden rounded-[1.75rem]" />
    </>
  )
}
