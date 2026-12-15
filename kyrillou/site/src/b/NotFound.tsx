'use client'
import { useParams, usePathname } from 'next/navigation'
import { ChevronLeft, Phone } from 'lucide-react'
import { getDict, type Locale } from '../i18n/index.ts'
import { SHOP } from '../lib/shop.ts'
import Header from './Header.tsx'
import { btn } from './ui.ts'

/** Site B's page for an address that doesn't exist (often an old link to a frame that has left the shop): a way back, and the phone. */
export default function NotFound() {
  // A not-found page gets no params from Next, so it reads the language from the address.
  const locale = useParams<{ locale: Locale }>().locale
  const t = getDict(locale)
  const path = usePathname().slice(`/b/${locale}/`.length)
  return (
    <>
      <title>{`${t.notFound.title} · ${SHOP.name}`}</title>
      <Header t={t} locale={locale} path={path} />
      <main className="flex flex-col overflow-x-clip">
        <section aria-labelledby="b-not-found" className="mx-auto w-full max-w-3xl px-5 pb-16 pt-12 md:px-6 md:pb-28 md:pt-20">
          <h1 id="b-not-found" className="text-4xl font-extrabold tracking-tight md:text-5xl">{t.notFound.title}</h1>
          <p className="mt-4 max-w-prose text-lg text-taupe">{t.notFound.text}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={`/b/${locale}/shop/`} className={btn.primary}>
              <ChevronLeft aria-hidden="true" className="size-4" />
              {t.shop.back}
            </a>
            <a href={SHOP.phoneHref} className={btn.secondary}>
              <Phone aria-hidden="true" className="size-4" />
              {t.visit.call} <span className="whitespace-nowrap">{SHOP.phone}</span>
            </a>
          </div>
        </section>
      </main>
    </>
  )
}
