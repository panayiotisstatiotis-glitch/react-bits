import '../../../src/styles/tailwind.css' // Tailwind on this version only; the main site never loads it
import { MapPin, Phone } from 'lucide-react'
import { CinematicFooter } from '@/components/ui/motion-footer'
import { SHOP } from '../../../src/lib/shop.ts'
import { enLang, getDict, type Locale } from '../../../src/i18n/index.ts'
import Header from '../../../src/sections/Header.tsx'
import Opening from '../../../src/sections/Opening.tsx'
import Collections from '../../../src/sections/Collections.tsx'
import Optometrist from '../../../src/sections/Optometrist.tsx'
import Brands from '../../../src/sections/Brands.tsx'
import Reviews from '../../../src/sections/Reviews.tsx'
import Visit from '../../../src/sections/Visit.tsx'
import Reveal from '../../../src/sections/Reveal.tsx'
import OpenNow from '../../../src/sections/OpenNow.tsx'

const icon = 'w-6 h-6 text-muted-foreground group-hover:text-foreground transition-colors'

/** The same page as app/[locale]/page.tsx, closing on the cinematic footer instead of the plain one. */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  const latin = enLang(locale)
  return (
    <>
      <Header t={t} locale={locale} base="/footer" />
      <main>
        <Opening t={t} locale={locale} />
        <Collections t={t} locale={locale} />
        <Brands t={t} locale={locale} />
        <Optometrist t={t} locale={locale} />
        <Reviews t={t} />
        <Visit t={t} locale={locale} />
        <Reveal />
      </main>
      <CinematicFooter
        heading={t.visit.title}
        giantText={SHOP.name.split(' ')[0]}
        marquee={[t.hero.label, ...t.optometrist.services]}
        primaryLinks={[
          { label: t.hero.directions, href: SHOP.googleDirections, icon: <MapPin aria-hidden className={icon} /> },
          { label: `${t.visit.call} ${SHOP.phone}`, href: SHOP.phoneHref, icon: <Phone aria-hidden className={icon} /> },
        ]}
        secondaryLinks={[
          { label: 'Instagram', href: SHOP.instagram, lang: latin },
          { label: t.footer.tiktok, href: SHOP.tiktok, lang: latin },
          { label: t.footer.facebook, href: SHOP.facebook, lang: latin },
        ]}
        badge={<OpenNow strings={t.openNow} days={t.days} />}
        copyright={`© ${new Date().getFullYear()} ${SHOP.name} · ${t.hero.address}`}
        backToTopLabel={t.footer.top}
      />
    </>
  )
}
