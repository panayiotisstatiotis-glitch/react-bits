import { MapPin, Phone } from 'lucide-react'
import { CinematicFooter } from '@/components/ui/motion-footer'
import { SHOP } from '../../../src/lib/shop.ts'
import { enLang, getDict, type Locale } from '../../../src/i18n/index.ts'
import OpenNow from '../../../src/sections/OpenNow.tsx'
import Header from '../../../src/b/Header.tsx'
import Hero from '../../../src/b/Hero.tsx'
import Inside from '../../../src/b/Inside.tsx'
import Collections from '../../../src/b/Collections.tsx'
import Optometrist from '../../../src/b/Optometrist.tsx'
import Reviews from '../../../src/b/Reviews.tsx'
import Visit from '../../../src/b/Visit.tsx'
import ActionBar from '../../../src/b/ActionBar.tsx'

const icon = 'w-6 h-6 text-muted-foreground group-hover:text-foreground transition-colors'

/** Site B, the daylight version: its own sections (src/b/), closing on the cinematic footer. */
export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  const latin = enLang(locale)
  return (
    <>
      <Header t={t} locale={locale} />
      <main>
        <Hero t={t} locale={locale} />
        <Inside t={t} locale={locale} />
        <Collections t={t} locale={locale} />
        <Optometrist t={t} />
        <Reviews t={t} />
        <Visit t={t} locale={locale} />
        <ActionBar t={t} />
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
