import { getDict, type Locale } from '../../src/i18n/index.ts'
import Header from '../../src/sections/Header.tsx'
import Opening from '../../src/sections/Opening.tsx'
import Collections from '../../src/sections/Collections.tsx'
import Optometrist from '../../src/sections/Optometrist.tsx'
import Brands from '../../src/sections/Brands.tsx'
import Reviews from '../../src/sections/Reviews.tsx'
import Visit from '../../src/sections/Visit.tsx'
import Footer from '../../src/sections/Footer.tsx'
import Reveal from '../../src/sections/Reveal.tsx'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  return (
    <>
      <Header t={t} locale={locale} />
      <main>
        <Opening t={t} locale={locale} />
        <Collections t={t} locale={locale} />
        <Brands t={t} locale={locale} />
        <Optometrist t={t} locale={locale} />
        <Reviews t={t} />
        <Visit t={t} locale={locale} />
        <Reveal />
      </main>
      <Footer t={t} locale={locale} />
    </>
  )
}
