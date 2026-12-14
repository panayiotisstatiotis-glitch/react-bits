import type { Metadata } from 'next'
import { FRAMES } from '../../../../src/content/frames.ts'
import { enLang, getDict, type Locale } from '../../../../src/i18n/index.ts'
import { shopMetadata } from '../../../../src/lib/meta.ts'
import { PAYING, SHOP } from '../../../../src/lib/shop.ts'
import Header from '../../../../src/b/Header.tsx'
import Basket from '../../../../src/b/shop/Basket.tsx'
import { frameKey } from '../../../../src/b/shop/key.ts'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  // Each visitor's basket is their own: nothing here for search engines.
  return { ...shopMetadata(locale, 'basket/', `${t.basket.title} · ${SHOP.name}`, PAYING ? t.checkout.how : t.basket.soon), robots: { index: false, follow: true } }
}

/** The basket kept on this device; it is filled in once the page is open, from the frame list below. */
export default async function Page({ params }: Props) {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  const items = FRAMES.map((f) => ({
    slug: f.slug, k: frameKey(f.brand, f.model, f.code), brand: f.brand, model: f.model, name: f.name,
    colour: f.colour, code: f.code, price: f.price, photo: f.photos[0],
  }))
  return (
    <>
      <Header t={t} locale={locale} path="basket/" />
      <main className="flex flex-col overflow-x-clip">
        <section aria-labelledby="b-basket" className="mx-auto w-full max-w-3xl px-5 pb-16 pt-12 md:px-6 md:pb-28 md:pt-20">
          <h1 id="b-basket" className="text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-tight">{t.basket.title}</h1>
          <Basket items={items} locale={locale} latin={enLang(locale)} t={t} phoneHref={SHOP.phoneHref} />
        </section>
      </main>
    </>
  )
}
