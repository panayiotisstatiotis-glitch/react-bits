import { readFileSync } from 'node:fs'
import rows from './frames.json' with { type: 'json' }
import shopPhotos from './frame-photos.json' with { type: 'json' }

/** The angles a product photo can show, in the order the frame page shows them. */
export const VIEWS = ['front', 'angle', 'side', 'back', 'folded'] as const
export type View = (typeof VIEWS)[number]
/** One product photo, exported by scripts/frame-photos.mjs at each of `widths`; `bg` is its background, filling any space around it. */
export type FramePhoto = { name: string; view: View; w: number; h: number; bg: string; widths: number[] }

export type Frame = {
  slug: string; brand: string; model: string; name: string; code: string; colour: string; size: number | null
  price: number; was: number | null; photos: FramePhoto[]
}

// FRAME_PHOTOS points a test build (scripts/build-fixture.mjs) at sample photos instead of the shop's.
const PHOTOS: Record<string, FramePhoto[]> = process.env.FRAME_PHOTOS
  ? JSON.parse(readFileSync(process.env.FRAME_PHOTOS, 'utf8'))
  : (shopPhotos as Record<string, FramePhoto[]>)

// FRAMES_DATA points a dev build (tests/break-ui) at another frame list, shaped like frames.json.
const ROWS: typeof rows = process.env.FRAMES_DATA ? JSON.parse(readFileSync(process.env.FRAMES_DATA, 'utf8')) : rows
const active = ROWS.filter((r) => r.active)
const count = (brand: string) => active.filter((r) => r.brand === brand).length
export const SHOP_BRANDS: [string, number][] = [...new Set(active.map((r) => r.brand))].map((b): [string, number] => [b, count(b)]).sort((a, b) => b[1] - a[1])
/** A frame's web address: brand, model and colour code in plain Latin letters and digits (Chloé → chloe). */
export const slugOf = (brand: string, model: string, code: string) =>
  `${brand} ${model} ${code}`.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const FRAMES: Frame[] = SHOP_BRANDS.flatMap(([b]) => active.filter((r) => r.brand === b)).map((r) => {
  const slug = slugOf(r.brand, r.model, r.color_code)
  return {
    slug, brand: r.brand, model: r.model, name: r.model_name, code: r.color_code, colour: r.color_description, size: r.size,
    price: r.price_eur, // as the list and the database have it: sale prices already rounded down to whole euros
    was: r.compare_at_price_eur,
    photos: PHOTOS[slug] ?? [],
  }
})
export const frameBySlug = (slug: string) => FRAMES.find((f) => f.slug === slug)

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const BY_KEY = new Map(FRAMES.map((f) => [key(f.model + f.code), f.slug]))

/**
 * Which frame and angle a photo is for, from its file name: model, colour code, angle, as the shop was asked to name them
 * ("RB2140-901-front.jpg"; "angle2" for a second three-quarter view). Anything else is undefined, so the export can say which files to rename.
 */
export function photoTarget(file: string): { slug: string; name: string; view: View } | undefined {
  const m = new RegExp(`^(.+?)[-_ ]((${VIEWS.join('|')})\\d*)\\.(jpe?g|png|webp|avif|tiff?)$`, 'i').exec(file)
  const slug = m ? BY_KEY.get(key(m[1])) : undefined
  return m && slug ? { slug, name: m[2].toLowerCase(), view: m[3].toLowerCase() as View } : undefined
}

/** Front first, then the angles (angle, angle2…), side, back, folded. */
export const byView = (a: { name: string; view: View }, b: { name: string; view: View }) =>
  VIEWS.indexOf(a.view) - VIEWS.indexOf(b.view) || a.name.localeCompare(b.name, 'en', { numeric: true })
