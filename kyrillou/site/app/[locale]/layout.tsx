import type { ReactNode } from 'react'
import '@fontsource-variable/noto-serif-display/standard.css'
import '@fontsource-variable/commissioner/wght.css'
import '../../src/styles/tokens.css'
import { locales, type Locale } from '../../src/i18n/index.ts'

export const dynamicParams = false
export const generateStaticParams = () => locales.map((locale) => ({ locale }))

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
      <body>{children}</body>
    </html>
  )
}
