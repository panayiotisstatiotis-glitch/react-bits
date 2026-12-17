import type { Metadata } from 'next'
import { LEGAL } from '../../../../../src/content/legal/index.ts'
import { enLang, getDict, type Locale } from '../../../../../src/i18n/index.ts'
import { shopMetadata } from '../../../../../src/lib/meta.ts'
import { SHOP } from '../../../../../src/lib/shop.ts'
import Header from '../../../../../src/b/Header.tsx'
import Done from '../../../../../src/b/shop/Done.tsx'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  return { ...shopMetadata(locale, 'checkout/done/', `${t.checkout.order} · ${SHOP.name}`, t.checkout.order), robots: { index: false, follow: false } }
}

/** The order page Stripe returns to after paying (?session_id=…). */
export default async function Page({ params }: Props) {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  const { withdraw: x } = LEGAL[locale]
  return (
    <>
      <Header t={t} locale={locale} path="checkout/done/" />
      <main className="flex flex-col overflow-x-clip">
        <section aria-labelledby="b-order" className="mx-auto w-full max-w-3xl px-5 pb-16 pt-12 md:px-6 md:pb-28 md:pt-20">
          <Done locale={locale} latin={enLang(locale)} t={t} phone={SHOP.phone} phoneHref={SHOP.phoneHref} withdraw={{ order: x.orderLabel, about: x.description, link: x.link }} />
        </section>
      </main>
    </>
  )
}
