import type { ReactNode } from 'react'
import type { Viewport } from 'next'
import { MapPin, Phone } from 'lucide-react'
import '@fontsource-variable/manrope/wght.css'
import '../../../src/styles/tailwind.css'
import { CinematicFooter } from '@/components/ui/motion-footer'
import { enLang, getDict, type Locale } from '../../../src/i18n/index.ts'
import { LEGAL, LEGAL_PAGES } from '../../../src/content/legal/index.ts'
import { opticianJsonLd } from '../../../src/lib/seo.ts'
import { SHOP } from '../../../src/lib/shop.ts'
import OpenNow from '../../../src/sections/OpenNow.tsx'

// Site B: its own root layout, so none of the main site's CSS or opening script loads here.
export { generateMetadata, generateStaticParams } from '../../../src/lib/meta.ts'
export const dynamicParams = false
export const viewport: Viewport = { viewportFit: 'cover', themeColor: '#0e0c0a', colorScheme: 'dark' } // one dark look, so one bar colour

const icon = 'w-6 h-6 text-muted-foreground group-hover:text-foreground transition-colors'

/** Every page of site B (the home page, the shop, each frame) closes on the cinematic footer. */
export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  const latin = enLang(locale)
  return (
    <html lang={locale}>
      <body className="bg-obsidian font-sans text-bone antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(opticianJsonLd(locale)).replace(/</g, '\\u003c') }}
        />
        {children}
        <CinematicFooter
          heading={t.tagline}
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
          badge={<OpenNow strings={t.openNow} />}
          copyright={`© ${new Date().getFullYear()} ${SHOP.name} · ${t.hero.address}`}
          legal={{ label: LEGAL[locale].ui.nav, links: [{ label: LEGAL[locale].withdraw.link, href: `/b/${locale}/withdraw/` }, ...LEGAL_PAGES.map((k) => ({ label: LEGAL[locale][k].title, href: `/b/${locale}/${k}/` }))] }}
          backToTopLabel={t.footer.top}
        />
      </body>
    </html>
  )
}
