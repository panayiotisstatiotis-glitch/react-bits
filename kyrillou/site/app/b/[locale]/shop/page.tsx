import type { Metadata } from 'next'
import { FRAMES, SHOP_BRANDS } from '../../../../src/content/frames.ts'
import { enLang, getDict, type Locale } from '../../../../src/i18n/index.ts'
import { shopMetadata } from '../../../../src/lib/meta.ts'
import { PAYING, SHOP } from '../../../../src/lib/shop.ts'
import Header from '../../../../src/b/Header.tsx'
import ActionBar from '../../../../src/b/ActionBar.tsx'
import BrandFilter from '../../../../src/b/shop/BrandFilter.tsx'
import Card from '../../../../src/b/shop/Card.tsx'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  return shopMetadata(locale, 'shop/', `${t.shop.title} · ${SHOP.name}`, PAYING ? t.shop.introPaying : t.shop.intro)
}

/** Every frame in the shop, each in its own arch like the shelves, with a brand filter. */
export default async function Page({ params }: Props) {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  return (
    <>
      <Header t={t} locale={locale} path="shop/" />
      <main className="flex flex-col overflow-x-clip">
        <section aria-labelledby="b-shop" className="mx-auto w-full max-w-6xl px-5 pb-16 pt-12 md:px-6 md:pb-28 md:pt-20">
          <h1 id="b-shop" className="text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-tight">{t.shop.title}</h1>
          <p className="mt-5 max-w-[60ch] leading-relaxed text-taupe">{PAYING ? t.shop.introPaying : t.shop.intro}</p>
          {/* Cards are rendered here on the server (prices formatted once, in each language); the filter only shows or hides them. */}
          {FRAMES.length === 0 && <p className="mt-8 max-w-[60ch] text-lg text-taupe">{t.shop.none}</p>}
          {FRAMES.length > 0 && <BrandFilter
            items={FRAMES.map((f) => ({ slug: f.slug, brand: f.brand, card: <Card f={f} t={t} locale={locale} /> }))}
            brands={SHOP_BRANDS}
            labels={{ all: t.shop.all, filter: t.shop.filter, count: t.shop.count }}
            lang={enLang(locale)}
          />}
        </section>
        <ActionBar t={t} visit={`/b/${locale}/#visit`} />
      </main>
    </>
  )
}
