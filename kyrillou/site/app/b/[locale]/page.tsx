import { getDict, type Locale } from '../../../src/i18n/index.ts'
import Header from '../../../src/b/Header.tsx'
import Hero from '../../../src/b/Hero.tsx'
import Inside from '../../../src/b/Inside.tsx'
import Collections from '../../../src/b/Collections.tsx'
import Optometrist from '../../../src/b/Optometrist.tsx'
import Myopia from '../../../src/b/Myopia.tsx'
import Reviews from '../../../src/b/Reviews.tsx'
import Visit from '../../../src/b/Visit.tsx'
import ActionBar from '../../../src/b/ActionBar.tsx'

/** Site B: its own sections (src/b/); the layout closes it on the cinematic footer. */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  return (
    <>
      <Header t={t} locale={locale} />
      {/* overflow-x clip: the opening's side arches drift outward while scrolling; never a sideways scroll.
          Flex column: the action bar follows the opening in reading order but is laid out last. */}
      <main className="flex flex-col overflow-x-clip">
        <Hero t={t} locale={locale} />
        <ActionBar t={t} />
        <Inside t={t} locale={locale} />
        <Collections t={t} locale={locale} />
        <Optometrist t={t} />
        <Myopia t={t} locale={locale} />
        <Reviews t={t} />
        <Visit t={t} locale={locale} />
      </main>
    </>
  )
}
