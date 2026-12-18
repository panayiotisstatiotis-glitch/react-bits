import type { Metadata } from 'next'
import { locales, getDict, type Locale } from '../i18n/index.ts'
import { SITE_URL } from './seo.ts'

// Shared by both versions of the site (app/[locale] and app/b/[locale]). Site B is the live site, so both name its page as the main one.
const OG_LOCALE = { en: 'en_GB', el: 'el_GR', ru: 'ru_RU' } as const

export const generateStaticParams = () => locales.map((locale) => ({ locale }))

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  return {
    metadataBase: new URL(SITE_URL),
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: {
      canonical: `/b/${locale}/`,
      languages: { en: '/b/en/', el: '/b/el/', ru: '/b/ru/', 'x-default': '/b/en/' },
    },
    openGraph: {
      title: t.metaTitle,
      description: t.metaDescription,
      url: `/b/${locale}/`,
      locale: OG_LOCALE[locale],
      type: 'website',
    },
    twitter: { card: 'summary', title: t.metaTitle, description: t.metaDescription },
  }
}

/** Site B's shop pages exist only on site B, so each is its own canonical, with the same page in every language. */
export function shopMetadata(locale: Locale, path: string, title: string, description: string): Metadata {
  const url = (l: Locale | 'x-default') => `/b/${l === 'x-default' ? 'en' : l}/${path}`
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description,
    alternates: { canonical: url(locale), languages: { en: url('en'), el: url('el'), ru: url('ru'), 'x-default': url('x-default') } },
    openGraph: { title, description, url: url(locale), locale: OG_LOCALE[locale], type: 'website' },
    twitter: { card: 'summary', title, description },
  }
}
