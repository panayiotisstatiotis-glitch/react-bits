import { getDict, type Locale } from '../../src/i18n/index.ts'

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const t = getDict((await params).locale as Locale)
  return (
    <main>
      <h1>{t.tagline}</h1>
    </main>
  )
}
