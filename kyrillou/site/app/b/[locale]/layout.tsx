import type { ReactNode } from 'react'
import type { Viewport } from 'next'
import '@fontsource-variable/manrope/wght.css'
import '../../../src/styles/tailwind.css'
import type { Locale } from '../../../src/i18n/index.ts'
import { opticianJsonLd } from '../../../src/lib/seo.ts'

// Site B: its own root layout, so none of the main site's CSS or opening script loads here.
export { generateMetadata, generateStaticParams } from '../../../src/lib/meta.ts'
export const dynamicParams = false
export const viewport: Viewport = { viewportFit: 'cover', themeColor: '#0e0c0a', colorScheme: 'dark' } // one dark look, so one bar colour

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = (await params).locale as Locale
  return (
    <html lang={locale}>
      <body className="bg-obsidian font-sans text-bone antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(opticianJsonLd(locale)).replace(/</g, '\\u003c') }}
        />
        {children}
      </body>
    </html>
  )
}
