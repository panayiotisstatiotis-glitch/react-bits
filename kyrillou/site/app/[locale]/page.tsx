import { getDict, type Locale } from '../../src/i18n/index.ts'
import Opening from '../../src/sections/Opening.tsx'
import Collections from '../../src/sections/Collections.tsx'
import Viewer360 from '../../src/sections/Viewer360.tsx'
import Optometrist from '../../src/sections/Optometrist.tsx'
import Brands from '../../src/sections/Brands.tsx'
import Reviews from '../../src/sections/Reviews.tsx'
import Visit from '../../src/sections/Visit.tsx'
import SceneLoader from '../../src/scene/SceneLoader.tsx'
import MotionToggle from '../../src/sections/MotionToggle.tsx'
import Footer from '../../src/sections/Footer.tsx'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  return (
    <>
      <SceneLoader />
      <MotionToggle pause={t.motion.pause} play={t.motion.play} />
      <main>
        <Opening t={t} locale={locale} />
      <Collections t={t} locale={locale} />
      <Viewer360 t={t} locale={locale} />
      <Optometrist t={t} />
      <Brands t={t} locale={locale} />
      <Reviews t={t} />
      <Visit t={t} locale={locale} />
      </main>
      <Footer t={t} locale={locale} />
    </>
  )
}
