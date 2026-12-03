import type { ReactNode } from 'react'
import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/noto-serif-display/standard.css'
import '@fontsource-variable/commissioner/wght.css'
import '../../src/styles/tokens.css'
import '../../src/styles/site.css'
import { locales, getDict, type Locale } from '../../src/i18n/index.ts'
import { opticianJsonLd, SITE_URL } from '../../src/lib/seo.ts'

export const dynamicParams = false
export const generateStaticParams = () => locales.map((locale) => ({ locale }))

// Edge to edge under the notch (site.css pads content back with env()); the bar matches the page top.
export const viewport: Viewport = { viewportFit: 'cover', themeColor: '#0e0c0a' }

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const locale = (await params).locale as Locale
  const t = getDict(locale)
  return {
    metadataBase: new URL(SITE_URL),
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: {
      canonical: `/${locale}/`,
      languages: { en: '/en/', el: '/el/', 'x-default': '/en/' },
    },
    openGraph: {
      title: t.metaTitle,
      description: t.metaDescription,
      url: `/${locale}/`,
      locale: locale === 'el' ? 'el_GR' : 'en_GB',
      type: 'website',
    },
    twitter: { card: 'summary', title: t.metaTitle, description: t.metaDescription },
  }
}

export default async function Layout({
  children,
  params,
}: {
  children: ReactNode
  params: Promise<{ locale: string }>
}) {
  const locale = (await params).locale as Locale
  return (
    <html lang={locale}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(opticianJsonLd(locale)).replace(/</g, '\\u003c') }}
        />
        {children}
      </body>
    </html>
  )
}
