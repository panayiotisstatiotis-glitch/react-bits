import type { Locale } from '../../../../src/i18n/index.ts'
import Legal, { legalMetadata } from '../../../../src/b/Legal.tsx'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props) {
  return legalMetadata((await params).locale as Locale, 'privacy')
}

export default async function Page({ params }: Props) {
  return <Legal locale={(await params).locale as Locale} page="privacy" />
}
