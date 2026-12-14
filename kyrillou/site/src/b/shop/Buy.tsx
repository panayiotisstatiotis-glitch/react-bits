'use client'
import { Check } from 'lucide-react'
import { cn } from '../../lib/utils.ts'
import { btn } from '../ui.ts'
import { setInBasket, useBasket } from './basket.ts'
import { useStock } from './live.ts'

const soldOutLook = 'inline-flex min-h-12 items-center justify-center rounded-full border-2 border-bone/15 px-6 font-bold text-taupe select-none'

/**
 * Add to basket, as many as are left; once they are all in the basket it leads there instead. A frame that is sold out,
 * or taken off the shop, says so, with nothing to press. `className` places it (the page's box, or the phone's bottom bar).
 */
export function AddToBasket({ slug, k, href, labels, className }: {
  slug: string; k: string; href: string; labels: { add: string; inBasket: string; soldOut: string }; className?: string
}) {
  const left = useStock()?.(k)
  const n = useBasket()?.[slug] ?? 0
  if (left === 0) return <p className={cn(soldOutLook, className)}>{labels.soldOut}</p>
  if (left !== undefined && n >= left) {
    return (
      <a href={href} className={cn(btn.secondary, className)}>
        <Check aria-hidden="true" className="size-5" />
        {labels.inBasket}
      </a>
    )
  }
  return <button type="button" onClick={() => setInBasket(slug, n + 1)} className={cn(btn.primary, className)}>{labels.add}</button>
}

/** How many of this frame are in the basket, with the way there; read out when it changes. */
export function InBasket({ slug, href, labels }: { slug: string; href: string; labels: { inBasketN: string; view: string } }) {
  const n = useBasket()?.[slug] ?? 0
  return (
    <p aria-live="polite" className="flex flex-wrap gap-x-3 text-sm [&:not(:empty)]:mt-4">
      {n > 0 && (
        <>
          <span className="text-taupe">{labels.inBasketN.replace('{n}', String(n))}</span>
          <a href={href} className="font-bold text-accent underline-offset-4 hover:underline">{labels.view}</a>
        </>
      )}
    </p>
  )
}

/** "Sold out" beside a card's price, once the database says so. */
export function SoldOutBadge({ k, label }: { k: string; label: string }) {
  if (useStock()?.(k) !== 0) return null
  return <span className="inline-flex min-h-6 items-center rounded-full border border-bone/20 px-2 text-xs font-bold text-taupe">{label}</span>
}
