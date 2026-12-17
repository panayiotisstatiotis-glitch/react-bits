import type { Metadata } from 'next'
import { LEGAL } from '../../../../src/content/legal/index.ts'
import { getDict, type Locale } from '../../../../src/i18n/index.ts'
import { shopMetadata } from '../../../../src/lib/meta.ts'
import { SHOP } from '../../../../src/lib/shop.ts'
import Header from '../../../../src/b/Header.tsx'
import Withdraw from '../../../../src/b/Withdraw.tsx'

type Props = { params: Promise<{ locale: string }>; searchParams?: Promise<{ order?: string | string[] }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const x = LEGAL[locale].withdraw
  return shopMetadata(locale, 'withdraw/', `${x.title} · ${SHOP.name}`, x.description)
}

/** "Withdraw from contract here": the online withdrawal the law asks for. The order email links here with ?order=KE-…. */
export default async function Page({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale
  const { order } = (await searchParams) ?? {}
  const { withdraw: x, ui } = LEGAL[locale]
  return (
    <>
      <Header t={getDict(locale)} locale={locale} path="withdraw/" />
      <main className="flex flex-col overflow-x-clip">
        <section aria-labelledby="b-withdraw" className="mx-auto w-full max-w-3xl px-5 pb-16 pt-12 md:px-6 md:pb-28 md:pt-20">
          <Withdraw locale={locale} x={x} to={[SHOP.name, ui.address, SHOP.email].filter(Boolean).join(', ')} order={typeof order === 'string' ? order.slice(0, 300) : ''} />
        </section>
      </main>
    </>
  )
}
