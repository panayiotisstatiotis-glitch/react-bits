import { PHOTOS } from '../content/photos.ts'
import type { Dict, Locale } from '../i18n/index.ts'
import Gallery from './Gallery.tsx'

const GROUPS = ['optical', 'sun', 'kids'] as const

export default function Collections({ t, locale }: { t: Dict; locale: Locale }) {
  const c = t.collections
  const groups = GROUPS.map((g) => ({
    id: g,
    name: c[g],
    photos: PHOTOS.filter((p) => p.group === g && p.id !== 'prada-shelves'), // prada-shelves is the Brands photo
  }))
  return (
    <section id="collections" className="section collections" aria-labelledby="collections-h">
      <Gallery groups={groups} locale={locale} labels={c}>
        <h2 id="collections-h" className="label">{c.title}</h2>
      </Gallery>
    </section>
  )
}
