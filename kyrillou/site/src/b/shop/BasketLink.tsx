'use client'
import { ShoppingBag } from 'lucide-react'
import { basketCount, useBasket } from './basket.ts'

/** The basket in the header, with how many frames are in it (counted on this device). */
export default function BasketLink({ href, label, current }: { href: string; label: string; current: boolean }) {
  const n = basketCount(useBasket())
  return (
    <a
      href={href}
      aria-label={n ? `${label}: ${n}` : label}
      aria-current={current ? 'page' : undefined}
      className="relative ml-auto inline-flex size-11 shrink-0 items-center justify-center rounded-full text-taupe transition-colors duration-150 ease-out hover:text-accent aria-[current=page]:text-accent"
    >
      <ShoppingBag aria-hidden="true" className="size-5" />
      {n > 0 && (
        <span aria-hidden="true" className="absolute right-0 top-0.5 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-accent px-1 text-[0.6875rem] font-extrabold leading-none text-obsidian tabular-nums">
          {n}
        </span>
      )}
    </a>
  )
}
