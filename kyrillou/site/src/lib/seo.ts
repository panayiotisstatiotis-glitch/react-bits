import { SHOP } from './shop.ts'
import { HOURS } from './hours.ts'
import { getDict, type Locale } from '../i18n/index.ts'

// The shop's domain; SITE_URL can name another (a staging copy, for one). See kyrillou/docs/owner-checklist.md.
export const SITE_URL = (process.env.SITE_URL ?? 'https://kyrilloueyecare.com').replace(/\/+$/, '')

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function opticianJsonLd(locale: Locale): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'Optician',
    name: SHOP.name,
    description: getDict(locale).metaDescription,
    url: `${SITE_URL}/b/${locale}/`,
    telephone: SHOP.phone.replaceAll('\u00a0', ' '),
    address: {
      '@type': 'PostalAddress',
      streetAddress: SHOP.street,
      addressLocality: SHOP.city,
      postalCode: SHOP.postcode,
      addressCountry: 'CY',
    },
    geo: { '@type': 'GeoCoordinates', latitude: SHOP.lat, longitude: SHOP.lng },
    openingHoursSpecification: Object.entries(HOURS).flatMap(([day, spans]) =>
      spans.map(([opens, closes]) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: DAY_NAMES[Number(day)],
        opens,
        closes,
      })),
    ),
    sameAs: [SHOP.instagram, SHOP.tiktok, SHOP.facebook],
    hasMap: SHOP.googleDirections,
  }
}
