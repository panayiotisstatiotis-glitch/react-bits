'use client'
import { useState, type ReactNode } from 'react'

/** Brand buttons over the frames. Every frame is in the page; picking a brand shows only its frames. */
export default function BrandFilter({ items, brands, labels, lang }: {
  items: { slug: string; brand: string; card: ReactNode }[]
  brands: [string, number][]
  labels: { all: string; filter: string; count: string }
  lang?: string // for the Latin brand names on a Greek or Russian page
}) {
  const [brand, setBrand] = useState<string | null>(null)
  const shown = brand ? items.filter((i) => i.brand === brand) : items
  const options: [string | null, string, number][] = [[null, labels.all, items.length], ...brands.map(([b, n]): [string, string, number] => [b, b, n])]
  return (
    <>
      {/* On phones one row that swipes sideways, so the frames start near the top however many brands there are. */}
      <div role="group" aria-label={labels.filter} className="-mx-5 mt-6 flex gap-2 overflow-x-auto overscroll-x-contain px-5 py-1.5 sm:mx-0 sm:mt-7 sm:flex-wrap sm:overflow-visible sm:p-0">
        {options.map(([value, label, n]) => (
          <button
            key={label}
            type="button"
            lang={value ? lang : undefined}
            aria-pressed={brand === value}
            onClick={() => setBrand(value)}
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-accent/20 px-4 text-[0.9375rem] font-bold text-taupe transition-colors duration-150 ease-out hover:text-bone aria-pressed:border-accent aria-pressed:bg-umber aria-pressed:text-bone"
          >
            {label} <span className="font-semibold opacity-75">{n}</span>
          </button>
        ))}
      </div>
      <p aria-live="polite" className="mt-5 text-sm text-taupe">{labels.count.replace('{n}', String(shown.length))}</p>
      <ul id="frames" className="mt-5 grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-3 md:gap-x-6 md:gap-y-12 lg:grid-cols-4">
        {shown.map((i) => <li key={i.slug}>{i.card}</li>)}
      </ul>
    </>
  )
}
