import type { Locale } from '../i18n/index.ts'
/**
 * Real photos of the shop. Every one is a frame of the owner's walkthrough video, cut by
 * scripts/photos.mjs at the second given; only crops are applied (no retouching, no upscaling).
 * Crops are fractions of the frame, so a sharper copy of the same video can be re-cut as is.
 */
export type PhotoGroup = 'shop' | 'optical' | 'sun' | 'kids'
export type Photo = {
  id: string
  t: number
  crop: [x: number, y: number, w: number, h: number]
  group: PhotoGroup
  alt: Record<Locale, string>
}

// shortcut: the only copy of the video is 268×480, so photos stay at that size; re-run the script with the original file when it arrives
export const VIDEO = { width: 268, height: 480 }
export const PHOTO_WIDTHS = [480, 960, 1600]

const FULL: Photo['crop'] = [0, 0, 1, 1]

export const PHOTOS: Photo[] = [
  {
    id: 'shopfront', t: 23.6, crop: [0, 0, 1, 0.84], group: 'shop',
    alt: {
      en: 'The Kyrillou Eyecare shopfront on Nikodimou Mylona, with the navy sign above the glass entrance',
      el: 'Η πρόσοψη του Kyrillou Eyecare στη Νικοδήμου Μυλωνά, με τη σκούρα μπλε πινακίδα πάνω από τη γυάλινη είσοδο',
      ru: 'Витрина Kyrillou Eyecare на улице Никодиму Милона, с тёмно-синей вывеской над стеклянным входом',
    },
  },
  {
    id: 'interior', t: 59.733, crop: FULL, group: 'shop',
    alt: {
      en: 'Inside the shop: white shelving walls lined with frames, and Ferragamo display stands',
      el: 'Μέσα στο κατάστημα: λευκά ράφια γεμάτα σκελετούς και βάσεις έκθεσης Ferragamo',
      ru: 'Внутри магазина: белые стеллажи с оправами и витрины Ferragamo',
    },
  },
  {
    id: 'counter', t: 114, crop: [0, 0.15, 1, 0.85], group: 'shop',
    alt: {
      en: 'The counter with a mirror for fittings, beside the black Persol tower',
      el: 'Ο πάγκος με καθρέφτη για τις δοκιμές, δίπλα στον μαύρο πύργο Persol',
      ru: 'Прилавок с зеркалом для примерки рядом с чёрной стойкой Persol',
    },
  },
  {
    id: 'best-seller-wall', t: 78, crop: FULL, group: 'sun',
    alt: {
      en: 'The Best Seller wall: sunglasses held on a web of thin wires',
      el: 'Ο τοίχος Best Seller: γυαλιά ηλίου πάνω σε ένα πλέγμα από λεπτά σύρματα',
      ru: 'Стена Best Seller: солнцезащитные очки на сетке из тонких проволок',
    },
  },
  {
    id: 'prada-shelves', t: 88.4, crop: [0, 0, 1, 0.88], group: 'sun',
    alt: {
      en: 'Sunglasses on glass shelves under the Prada sign',
      el: 'Γυαλιά ηλίου σε γυάλινα ράφια κάτω από την πινακίδα Prada',
      ru: 'Солнцезащитные очки на стеклянных полках под вывеской Prada',
    },
  },
  {
    id: 'ferragamo-cubes', t: 62.4, crop: FULL, group: 'sun',
    alt: {
      en: 'Ferragamo sunglasses in white display cubes',
      el: 'Γυαλιά ηλίου Ferragamo σε λευκούς κύβους έκθεσης',
      ru: 'Солнцезащитные очки Ferragamo в белых витринных кубах',
    },
  },
  {
    id: 'sunglasses-shelves', t: 68.4, crop: [0, 0.08, 1, 0.92], group: 'sun',
    alt: {
      en: 'Rows of sunglasses on glass shelves',
      el: 'Σειρές από γυαλιά ηλίου σε γυάλινα ράφια',
      ru: 'Ряды солнцезащитных очков на стеклянных полках',
    },
  },
  {
    id: 'mirror-lens-column', t: 156.133, crop: FULL, group: 'sun',
    alt: {
      en: 'A column of sunglasses with coloured mirror lenses',
      el: 'Στήλη με γυαλιά ηλίου με χρωματιστούς καθρεπτικούς φακούς',
      ru: 'Колонна солнцезащитных очков с цветными зеркальными линзами',
    },
  },
  {
    id: 'red-unit-sunglasses', t: 170, crop: FULL, group: 'sun',
    alt: {
      en: 'A red display unit filled with sunglasses, with more on the counter below',
      el: 'Κόκκινη μονάδα έκθεσης γεμάτη γυαλιά ηλίου, με περισσότερα στον πάγκο από κάτω',
      ru: 'Красная витрина с солнцезащитными очками, ещё больше очков на прилавке под ней',
    },
  },
  {
    id: 'sport-sunglasses', t: 176, crop: FULL, group: 'sun',
    alt: {
      en: 'Sports sunglasses with mirrored lenses on an acrylic stand',
      el: 'Αθλητικά γυαλιά ηλίου με καθρεπτικούς φακούς σε ακρυλική βάση',
      ru: 'Спортивные солнцезащитные очки с зеркальными линзами на акриловой подставке',
    },
  },
  {
    id: 'optical-columns', t: 134, crop: FULL, group: 'optical',
    alt: {
      en: 'Optical frames on tall white columns',
      el: 'Οπτικοί σκελετοί σε ψηλές λευκές κολόνες',
      ru: 'Оправы для очков на высоких белых колоннах',
    },
  },
  {
    id: 'optical-stairs', t: 140, crop: [0, 0, 0.9, 1], group: 'optical',
    alt: {
      en: 'White frame columns by the staircase, with a pink stool',
      el: 'Λευκές κολόνες με σκελετούς δίπλα στη σκάλα, με ένα ροζ σκαμπό',
      ru: 'Белые колонны с оправами у лестницы и розовый табурет',
    },
  },
  {
    id: 'optical-red-unit', t: 166.267, crop: FULL, group: 'optical',
    alt: {
      en: 'Optical frames on the shelves of a red display unit',
      el: 'Οπτικοί σκελετοί στα ράφια μιας κόκκινης μονάδας έκθεσης',
      ru: 'Оправы для очков на полках красной витрины',
    },
  },
  {
    id: 'kids-sunglasses', t: 158.4, crop: [0, 0, 1, 0.86], group: 'kids',
    alt: {
      en: "Colourful children's sunglasses on a ledge beside a gold mirror",
      el: 'Πολύχρωμα παιδικά γυαλιά ηλίου σε ένα ράφι δίπλα σε έναν χρυσό καθρέφτη',
      ru: 'Яркие детские солнцезащитные очки на полке рядом с золотым зеркалом',
    },
  },
  {
    id: 'kids-shelves', t: 154.4, crop: FULL, group: 'kids',
    alt: {
      en: "Shelves of children's sunglasses beside columns of optical frames",
      el: 'Ράφια με παιδικά γυαλιά ηλίου δίπλα σε κολόνες με οπτικούς σκελετούς',
      ru: 'Полки с детскими солнцезащитными очками рядом с колоннами оправ',
    },
  },
]

/** The slow walk into the shop, for the opening: muted, looped with a one-second crossfade. */
export const CLIP = { id: 'interior-walk', start: 57.5, duration: 7, crop: FULL }

export const photoSize = (crop: Photo['crop']) => ({
  width: Math.round(crop[2] * VIDEO.width),
  height: Math.round(crop[3] * VIDEO.height),
})
/** Exported widths: the standard ones below the source width, plus the source width (never upscaled). */
export const photoWidths = (crop: Photo['crop']) => {
  const w = photoSize(crop).width
  return [...PHOTO_WIDTHS.filter((x) => x < w), w]
}
export const photoSrcSet = (id: string, crop: Photo['crop'], ext: 'avif' | 'webp') =>
  photoWidths(crop).map((w) => `/photos/${id}-${w}.${ext} ${w}w`).join(', ')
export const photo = (id: string) => {
  const p = PHOTOS.find((x) => x.id === id)
  if (!p) throw new Error(`no photo "${id}" in PHOTOS`)
  return p
}
