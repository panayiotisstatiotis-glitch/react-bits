import type { Metadata } from 'next'
import { FRAMES } from '../../../../src/content/frames.ts'
import { enLang, getDict, type Locale } from '../../../../src/i18n/index.ts'
import { shopMetadata } from '../../../../src/lib/meta.ts'
import { SHOP } from '../../../../src/lib/shop.ts'
import Header from '../../../../src/b/Header.tsx'
import Checkout from '../../../../src/b/shop/Checkout.tsx'
import { legalLink } from '../../../../src/b/Legal.tsx'
import { LEGAL } from '../../../../src/content/legal/index.ts'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  return { ...shopMetadata(locale, 'checkout/', `${t.checkout.title} · ${SHOP.name}`, t.checkout.how), robots: { index: false, follow: false } }
}

/** Stripe's payment page for the basket on this device; it opens once the page is on the device. */
export default async function Page({ params }: Props) {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  const frames = FRAMES.map((f) => ({ slug: f.slug, brand: f.brand, model: f.model, color_code: f.code }))
  return (
    <>
      <Header t={t} locale={locale} path="checkout/" />
      <main className="flex flex-col overflow-x-clip">
        <section aria-labelledby="b-checkout" className="mx-auto w-full max-w-6xl px-5 pb-16 pt-12 md:px-6 md:pb-28 md:pt-20">
          <h1 id="b-checkout" className="text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-tight">{t.checkout.title}</h1>
          <Checkout frames={frames} locale={locale} latin={enLang(locale)} t={t} phoneHref={SHOP.phoneHref} />
          <p className="mt-6 max-w-3xl text-sm leading-relaxed text-taupe">
            {LEGAL[locale].ui.agree} <a href={`/b/${locale}/terms/`} className={legalLink}>{LEGAL[locale].terms.title}</a>,{' '}
            <a href={`/b/${locale}/returns/`} className={legalLink}>{LEGAL[locale].returns.title}</a>.
          </p>
        </section>
      </main>
    </>
  )
}
