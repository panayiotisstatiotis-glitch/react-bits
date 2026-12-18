import type { MetadataRoute } from 'next'
import { locales } from '../src/i18n/index.ts'
import { SITE_URL } from '../src/lib/seo.ts'

export const dynamic = 'force-static'

export default function sitemap(): MetadataRoute.Sitemap {
  return locales.map((l) => ({
    url: `${SITE_URL}/b/${l}/`,
    alternates: { languages: Object.fromEntries(locales.map((x) => [x, `${SITE_URL}/b/${x}/`])) },
  }))
}
