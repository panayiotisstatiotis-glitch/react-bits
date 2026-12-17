'use client'
import { useEffect, useState } from 'react'
import { Phone } from 'lucide-react'
import type { Dict, Locale } from '../../i18n/index.ts'
import { cn } from '../../lib/utils.ts'
import { btn } from '../ui.ts'
import { clearBasket } from './basket.ts'
import { forgetCheckout, openCheckout } from './checkout.ts'
import { euro } from './money.ts'

type Order = { status: 'open' | 'complete' | 'expired'; paid: boolean; ref: string | null; email: string | null; pickup: boolean; total: number; delivery: number; items: { name: string; quantity: number; amount: number }[] }

/** Where Stripe brings the customer back to: how the checkout ended, read from Stripe. Paid: thanks, and the basket empties. */
export default function Done({ locale, latin, t, phone, phoneHref, withdraw }: { locale: Locale; latin?: string; t: Dict; phone: string; phoneHref: string; withdraw: { order: string; about: string; link: string } }) {
  const [order, setOrder] = useState<Order | 'unknown'>()
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('session_id') ?? ''
    fetch(`/api/checkout/status/?session_id=${encodeURIComponent(id)}`)
      .then((r) => (r.ok ? r.json() : 'unknown'))
      .then((o: Order | 'unknown') => {
        // Only this device's own checkout empties its basket: an old order page opened again leaves a new basket alone.
        if (o !== 'unknown' && o.status !== 'open' && openCheckout() === id) {
          forgetCheckout()
          if (o.status === 'complete' && o.paid) clearBasket()
        }
        setOrder(o)
      }, () => setOrder('unknown'))
  }, [])
  const paid = order && order !== 'unknown' && order.status === 'complete' && order.paid ? order : null
  return (
    <>
      <h1 id="b-order" className="text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-tight text-balance">{paid ? t.checkout.thanks : t.checkout.order}</h1>
      <div aria-live="polite">
        {!order && <p className="mt-8 text-taupe">{t.checkout.checking}</p>}
        {paid && (
          <>
            {paid.ref && <p className="mt-4 text-taupe">{withdraw.order} <strong className="font-bold text-bone">{paid.ref}</strong></p>}
            <ul className="mt-8 divide-y divide-accent/15 border-y border-accent/15">
              {paid.items.map((i, n) => (
                <li key={n} className="flex items-baseline justify-between gap-4 py-4 font-bold">
                  <span className="min-w-0 break-words">
                    {i.quantity > 1 && <span className="tabular-nums">{i.quantity} × </span>}
                    <span lang={latin}>{i.name}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">{euro(locale, i.amount)}</span>
                </li>
              ))}
              {paid.delivery > 0 && (
                <li className="flex items-baseline justify-between gap-4 py-4">
                  <span>{t.checkout.delivery}</span>
                  <span className="shrink-0 tabular-nums">{euro(locale, paid.delivery)}</span>
                </li>
              )}
            </ul>
            <p className="mt-6 flex items-baseline justify-between gap-4">
              <span className="text-taupe">{t.checkout.totalPaid}</span>
              <strong className="text-2xl font-extrabold">{euro(locale, paid.total)}</strong>
            </p>
            <p className="mt-8 leading-relaxed">{paid.pickup ? t.checkout.collect.replace('{address}', t.hero.address) : t.checkout.deliver}</p>
            <p className="mt-3 leading-relaxed text-taupe">
              {t.checkout.questions}{' '}
              <a href={phoneHref} className="font-bold whitespace-nowrap text-accent underline-offset-4 hover:underline">{phone}</a>
            </p>
            {/* The law's online withdrawal, with this order filled in */}
            <p className="mt-8 leading-relaxed text-taupe">{withdraw.about}</p>
            <a href={`/b/${locale}/withdraw/${paid.ref ? `?order=${paid.ref}` : ''}`} className={cn(btn.secondary, 'mt-4')}>{withdraw.link}</a>
          </>
        )}
        {order && !paid && (
          <div className="mt-8">
            <p className="text-lg leading-relaxed">{order === 'unknown' ? t.checkout.notFound : order.status === 'expired' ? t.checkout.ended : t.checkout.notFinished}</p>
            {order === 'unknown' ? (
              <a href={phoneHref} className={cn(btn.primary, 'mt-6')}>
                <Phone aria-hidden="true" className="size-5" />
                {phone}
              </a>
            ) : (
              <a href={`/b/${locale}/basket/`} className={cn(btn.secondary, 'mt-6')}>{t.checkout.back}</a>
            )}
          </div>
        )}
      </div>
    </>
  )
}
