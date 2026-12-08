import type { Metadata } from 'next'
import { locales, getDict, type Locale } from '../i18n/index.ts'
import { SITE_URL } from './seo.ts'

// Shared by both versions of the site (app/[locale] and app/b/[locale]). Site B keeps the main pages as canonical.
export const generateStaticParams = () => locales.map((locale) => ({ locale }))

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  return {
    metadataBase: new URL(SITE_URL),
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: {
      canonical: `/${locale}/`,
      languages: { en: '/en/', el: '/el/', ru: '/ru/', 'x-default': '/en/' },
    },
    openGraph: {
      title: t.metaTitle,
      description: t.metaDescription,
      url: `/${locale}/`,
      locale: { en: 'en_GB', el: 'el_GR', ru: 'ru_RU' }[locale],
      type: 'website',
    },
    twitter: { card: 'summary', title: t.metaTitle, description: t.metaDescription },
  }
}
