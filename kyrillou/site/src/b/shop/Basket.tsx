'use client'
import { useEffect, useState } from 'react'
import { Glasses, Minus, Phone, Plus } from 'lucide-react'
import type { FramePhoto } from '../../content/frames.ts'
import type { Dict, Locale } from '../../i18n/index.ts'
import { DELIVERY_FEE_EUR, PAYING } from '../../lib/shop.ts'
import { cn } from '../../lib/utils.ts'
import { btn } from '../ui.ts'
import { setInBasket, useBasket } from './basket.ts'
import { letCheckoutGo } from './checkout.ts'
import FramePicture from './FramePicture.tsx'
import { useStock } from './live.ts'
import { euro } from './money.ts'

export type BasketItem = { slug: string; k: string; brand: string; model: string; name: string; colour: string; code: string; price: number; photo?: FramePhoto }

// A way to get the frames: what it is, and on a second line what it costs. Pressed like the site's buttons.
const way = 'grid content-center gap-0.5 rounded-2xl px-5 py-3.5 select-none transition-[scale,background-color,filter] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97]'
const step = 'grid size-11 place-items-center rounded-full text-bone transition-[scale,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.94] hover:text-accent disabled:pointer-events-none disabled:opacity-35'

/**
 * The basket on this device, checked against the live stock: a frame sold since it was added is marked, and the total
 * counts only what can still be bought. With online payment open it offers delivery or pick up in store, which lead to
 * checkout; until then, Call to reserve. Coming back here from checkout lets that checkout go before the stock is read.
 */
export default function Basket({ items, locale, latin, t, phoneHref }: { items: BasketItem[]; locale: Locale; latin?: string; t: Dict; phoneHref: string }) {
  const basket = useBasket()
  const left = useStock(letCheckoutGo)
  // A frame no longer in the shop's list (an old basket) is dropped, so the header's count matches what shows here.
  useEffect(() => {
    for (const slug of Object.keys(basket ?? {})) if (!items.some((i) => i.slug === slug)) setInBasket(slug, 0)
  }, [basket, items])
  // More than the shop still has is lowered to what it has, kept on the device (so the header agrees), and the line says so.
  const [lowered, setLowered] = useState<string[]>([])
  useEffect(() => {
    if (!basket || !left) return
    for (const i of items) {
      const have = left(i.k)
      if (have && basket[i.slug] > have) { setInBasket(i.slug, have); setLowered((s) => [...s, i.slug]) }
    }
  }, [basket, left, items])
  if (!basket) return null // not read on this device yet
  const lines = items.filter((i) => basket[i.slug]).map((i) => {
    const have = left?.(i.k)
    return { ...i, n: have ? Math.min(basket[i.slug], have) : basket[i.slug], left: have, lowered: !!have && (basket[i.slug] > have || lowered.includes(i.slug)) }
  })
  if (!lines.length) {
    return (
      <div className="mt-8">
        <p className="text-lg text-taupe">{t.basket.empty}</p>
        <a href={`/b/${locale}/shop/`} className={cn(btn.secondary, 'mt-6')}>{t.basket.toShop}</a>
      </div>
    )
  }
  const total = lines.reduce((sum, l) => sum + l.price * Math.min(l.n, l.left ?? l.n), 0)
  return (
    <>
      <ul aria-label={t.basket.list} className="mt-8 divide-y divide-accent/15 border-y border-accent/15">
        {lines.map((l) => {
          const what = `${l.brand} ${l.model}`
          const href = `/b/${locale}/shop/${l.slug}/`
          return (
            <li key={l.slug} className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-4 gap-y-3 py-5 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-center sm:gap-x-6">
              {/* The name beside it is the link that is read out; this one is for a tap on the picture. */}
              <a href={href} tabIndex={-1} aria-hidden="true" className="relative grid aspect-[4/5] place-items-center overflow-hidden rounded-t-[50%_40%] rounded-b-[10px] rim-gold">
                {l.photo ? (
                  <span className="absolute inset-0" style={{ backgroundColor: l.photo.bg }}>
                    <FramePicture slug={l.slug} photo={l.photo} alt="" sizes="96px" className="block size-full object-contain" />
                  </span>
                ) : (
                  <Glasses className="size-6 text-taupe" strokeWidth={1.75} />
                )}
              </a>
              <div className={cn('min-w-0 text-pretty', l.left === 0 && 'opacity-70')}>
                <p lang={latin} className="text-[0.8125rem] font-bold text-accent">{l.brand}</p>
                <a href={href} lang={latin} className="font-extrabold leading-snug tracking-tight break-words transition-colors duration-150 ease-out hover:text-accent">
                  {l.model}
                  {l.name && <span className="font-semibold text-taupe"> {l.name}</span>}
                </a>
                <p lang={l.colour ? latin : undefined} className="mt-0.5 text-sm leading-snug text-taupe">{l.colour || `${t.shop.colourCode} ${l.code}`}</p>
                <p className="mt-1.5 font-bold">{euro(locale, l.price)}</p>
                {l.left === 0 ? (
                  <p className="mt-1.5 text-sm font-bold text-accent">{t.shop.soldOut}</p>
                ) : l.lowered ? (
                  <p className="mt-1.5 text-sm font-bold text-accent">{t.basket.onlyLeft.replace('{n}', String(l.left))}</p>
                ) : null}
              </div>
              <div className="col-start-2 flex flex-wrap items-center gap-x-3 sm:col-start-auto">
                {l.left !== 0 && (
                  <div role="group" aria-label={`${t.basket.quantity}: ${what}`} className="inline-flex items-center rounded-full border border-accent/25">
                    <button type="button" aria-label={`${t.basket.removeOne}: ${what}`} disabled={l.n <= 1} onClick={() => setInBasket(l.slug, l.n - 1)} className={step}>
                      <Minus aria-hidden="true" className="size-4" />
                    </button>
                    <output aria-live="polite" className="min-w-6 text-center font-bold tabular-nums">{l.n}</output>
                    <button type="button" aria-label={`${t.basket.addOne}: ${what}`} disabled={l.left !== undefined && l.n >= l.left} onClick={() => setInBasket(l.slug, l.n + 1)} className={step}>
                      <Plus aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                )}
                <button type="button" aria-label={`${t.basket.remove}: ${what}`} onClick={() => setInBasket(l.slug, 0)} className="min-h-11 px-2 text-sm font-semibold text-taupe underline-offset-4 transition-colors duration-150 ease-out hover:text-accent hover:underline">
                  {t.basket.remove}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
      <p id="total" className="mt-6 flex items-baseline justify-between gap-4">
        <span className="text-taupe">{t.basket.total}</span>
        <strong className="text-2xl font-extrabold">{euro(locale, total)}</strong>
      </p>
      {PAYING ? (
        <div className="mt-8 rounded-[1.75rem] gloss p-6 md:p-8">
          {lines.some((l) => l.left === 0) ? (
            <p className="font-semibold leading-relaxed">{t.checkout.removeSoldOut}</p>
          ) : (
            <>
              <h2 className="text-lg font-extrabold tracking-tight">{t.checkout.how}</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <a href={`/b/${locale}/checkout/?delivery=ship`} className={cn(way, 'gloss-gold text-obsidian hover:brightness-110')}>
                  <span className="font-bold">{t.checkout.ship}</span>
                  <span className="text-sm font-semibold text-obsidian/75">{t.checkout.shipNote.replace('{fee}', euro(locale, DELIVERY_FEE_EUR))}</span>
                </a>
                <a href={`/b/${locale}/checkout/?delivery=pickup`} className={cn(way, 'border-2 border-accent text-accent hover:bg-espresso')}>
                  <span className="font-bold">{t.checkout.pickup}</span>
                  <span className="text-sm font-semibold text-taupe">{t.checkout.pickupNote.replace('{address}', t.hero.address)}</span>
                </a>
              </div>
            </>
          )}
          <a href={phoneHref} className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-taupe underline-offset-4 transition-colors duration-150 ease-out hover:text-accent hover:underline">
            <Phone aria-hidden="true" className="size-4" />
            {t.checkout.orCall}
          </a>
        </div>
      ) : (
        <div className="mt-8 rounded-[1.75rem] gloss p-6 md:p-8">
          <p className="leading-relaxed text-taupe">{t.basket.soon}</p>
          <a href={phoneHref} className={cn(btn.primary, 'mt-5')}>
            <Phone aria-hidden="true" className="size-5" />
            {t.shop.reserve}
          </a>
        </div>
      )}
    </>
  )
}
