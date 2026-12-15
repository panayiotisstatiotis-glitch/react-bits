import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ChevronLeft, Glasses, Navigation, Phone } from 'lucide-react'
import { FRAMES, frameBySlug } from '../../../../../src/content/frames.ts'
import { enLang, getDict, type Locale } from '../../../../../src/i18n/index.ts'
import { shopMetadata } from '../../../../../src/lib/meta.ts'
import { PAYING, SHOP } from '../../../../../src/lib/shop.ts'
import { SITE_URL } from '../../../../../src/lib/seo.ts'
import Header from '../../../../../src/b/Header.tsx'
import { btn } from '../../../../../src/b/ui.ts'
import Gallery from '../../../../../src/b/shop/Gallery.tsx'
import { Off, Price } from '../../../../../src/b/shop/Price.tsx'
import { euro } from '../../../../../src/b/shop/money.ts'
import { AddToBasket, InBasket } from '../../../../../src/b/shop/Buy.tsx'
import { frameKey } from '../../../../../src/b/shop/key.ts'

type Props = { params: Promise<{ locale: string; slug: string }> }

export const dynamicParams = true // an unknown frame reaches notFound() below, so it gets site B's not-found page
// A static build needs at least one page here: with no frames at all, one that says not found.
export const generateStaticParams = () => (FRAMES.length ? FRAMES.map((f) => ({ slug: f.slug })) : [{ slug: 'none' }])

async function load(params: Props['params']) {
  const { locale, slug } = await params
  const f = frameBySlug(slug)
  if (!f) notFound()
  return { f, locale: locale as Locale, t: getDict(locale as Locale) }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { f, locale, t } = await load(params)
  const what = [f.brand, f.model, f.name].filter(Boolean).join(' ')
  return shopMetadata(locale, `shop/${f.slug}/`, `${f.brand} ${f.model} · ${SHOP.name}`, `${what}, ${f.colour || f.code}: ${euro(locale, f.price)}. ${PAYING ? t.shop.paying : t.shop.soon}`)
}

/**
 * One frame: its photos in a wide, gold-rimmed gallery (until they arrive, the space names the frame), and beside it,
 * below on phones, the price, Add to basket (or Sold out, read live), Call to reserve and the details.
 * On phones the price and Add to basket stay at the bottom.
 */
export default async function Page({ params }: Props) {
  const { f, locale, t } = await load(params)
  const latin = enLang(locale)
  const basket = `/b/${locale}/basket/`
  const buy = { slug: f.slug, k: frameKey(f.brand, f.model, f.code), href: basket, labels: t.shop }
  // shortcut: availability is fixed when the site is built (every frame starts in stock), so a frame sold since still reads
  // as in stock to search engines until the next build; give it the live stock once the site runs on a server (phase 3).
  const product = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: [f.brand, f.model, f.name].filter(Boolean).join(' '),
    brand: { '@type': 'Brand', name: f.brand },
    sku: `${f.model} ${f.code}`,
    ...(f.colour && { color: f.colour }),
    ...(f.photos[0] && { image: `${SITE_URL}/photos/frames/${f.slug}/${f.photos[0].name}-${f.photos[0].widths.at(-1)}.webp` }),
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/b/${locale}/shop/${f.slug}/`,
      price: f.price,
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
      seller: { '@type': 'Optician', name: SHOP.name },
    },
  }
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(product).replace(/</g, '\\u003c') }} />
      <Header t={t} locale={locale} path={`shop/${f.slug}/`} />
      <main className="flex flex-col overflow-x-clip">
        <div className="mx-auto w-full max-w-6xl px-5 pb-16 pt-6 md:px-6 md:pb-28 md:pt-10">
          <a href={`/b/${locale}/shop/`} className="-ml-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-taupe transition-colors duration-150 ease-out hover:text-accent">
            <ChevronLeft aria-hidden="true" className="size-4" />
            {t.shop.back}
          </a>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-6 md:gap-8 min-[900px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] min-[900px]:items-start">
            {f.photos.length ? (
              <Gallery
                slug={f.slug}
                photos={f.photos.map((p) => ({ ...p, alt: `${f.brand} ${f.model}, ${t.shop.views[p.view]}` }))}
                labels={{ list: `${t.shop.photos}: ${f.brand} ${f.model}`, prev: t.shop.prev, next: t.shop.next, photoOf: t.shop.photoOf }}
              />
            ) : (
              <div className="relative grid aspect-[3/2] place-items-center overflow-hidden rounded-[1.75rem] rim-gold">
                <span aria-hidden="true" lang={latin} className="pointer-events-none absolute -bottom-[0.14em] left-1/2 -translate-x-1/2 whitespace-nowrap text-[clamp(4.5rem,13vw,9.5rem)] font-extrabold leading-none tracking-tight text-accent/[0.07]">
                  {f.brand}
                </span>
                <div className="relative grid justify-items-center gap-1.5 p-6 text-center">
                  <Glasses aria-hidden="true" className="mb-1 size-10 text-taupe" strokeWidth={1.5} />
                  <span aria-hidden="true" lang={latin} className="text-xl font-extrabold tracking-tight">{f.model}</span>
                  <p className="text-sm text-taupe">{t.shop.photoSoon}</p>
                </div>
              </div>
            )}
            <div className="rounded-[1.75rem] gloss p-6 md:p-8 min-[900px]:sticky min-[900px]:top-[calc(var(--top-gap)+var(--header-h)+1.5rem)]">
              <h1 lang={latin} className="font-extrabold tracking-tight">
                <span className="block text-sm font-bold tracking-normal text-accent">{f.brand}</span>{' '}
                <span className="mt-1 block text-[clamp(2rem,4vw,2.75rem)] leading-none break-words">{f.model}</span>
              </h1>
              {f.name && <p lang={latin} className="mt-2 text-lg font-semibold text-taupe">{f.name}</p>}
              <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-[1.75rem] leading-none">
                <Price f={f} t={t} locale={locale} />
                <Off f={f} className="bg-accent text-obsidian" />
              </p>
              <p className="mt-2 text-sm text-taupe">{t.shop.vat}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <AddToBasket {...buy} className="hidden md:inline-flex short:inline-flex" />
                <a href={SHOP.phoneHref} className={btn.secondary}>
                  <Phone aria-hidden="true" className="size-5" />
                  {t.shop.reserve}
                </a>
                <a href={SHOP.googleDirections} className={btn.secondary}>
                  <Navigation aria-hidden="true" className="size-5" />
                  {t.hero.directions}
                </a>
              </div>
              <InBasket slug={f.slug} href={basket} labels={t.shop} />
              <p className="mt-5 text-sm leading-relaxed text-taupe">{PAYING ? t.shop.paying : t.shop.soon}</p>
              <dl className="mt-7 grid grid-cols-[min-content_minmax(0,1fr)] gap-x-6 sm:grid-cols-[auto_minmax(0,1fr)] gap-y-2.5 border-t border-accent/15 pt-6 text-sm [&_dd]:font-semibold [&_dt]:text-taupe">
                {f.colour && (
                  <>
                    <dt>{t.shop.colour}</dt>
                    <dd lang={latin}>{f.colour}</dd>
                  </>
                )}
                <dt>{t.shop.colourCode}</dt>
                <dd lang={latin}>{f.code}</dd>
                {f.size && (
                  <>
                    <dt>{t.shop.size}</dt>
                    <dd>{f.size} {t.shop.mm}</dd>
                  </>
                )}
              </dl>
            </div>
          </div>
        </div>
        {/* Phones: the price and Add to basket stay at the bottom of the screen, in place of the home page's bar.
            On short screens they would cover the photo, so Add to basket shows with the price above instead. */}
        <div data-buy-bar className="short:hidden sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-3 mb-3 flex select-none items-center gap-3 rounded-[1.75rem] border border-accent/20 gloss p-2 pl-4 md:hidden">
          <p className="flex shrink-0 flex-col leading-tight">
            <Price f={f} t={t} locale={locale} />
          </p>
          <AddToBasket {...buy} className="min-w-0 flex-auto px-3 text-center text-[0.9375rem] leading-tight" />
        </div>
      </main>
    </>
  )
}
