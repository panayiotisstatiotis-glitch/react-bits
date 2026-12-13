import rows from './frames.json' with { type: 'json' }

/** One frame is one model in one colour, from the shop's own list (checked by the shop). */
export type Frame = {
  slug: string
  brand: string
  model: string
  name: string
  code: string
  colour: string
  size: number | null
  price: number
  was: number | null
}

const active = rows.filter((r) => r.active)
const count = (brand: string) => active.filter((r) => r.brand === brand).length

/** Brands with their number of frames, most first: the order of the shop's filter and grid. */
export const SHOP_BRANDS: [string, number][] = [...new Set(active.map((r) => r.brand))]
  .map((b): [string, number] => [b, count(b)])
  .sort((a, b) => b[1] - a[1])

export const FRAMES: Frame[] = SHOP_BRANDS.flatMap(([b]) => active.filter((r) => r.brand === b)).map((r) => ({
  slug: `${r.brand} ${r.model} ${r.color_code}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
  brand: r.brand,
  model: r.model,
  name: r.model_name,
  code: r.color_code,
  colour: r.color_description,
  size: r.size,
  price: Math.floor(r.price_eur), // sale prices are 70% of the original, rounded down to whole euros
  was: r.compare_at_price_eur,
}))

export const frameBySlug = (slug: string) => FRAMES.find((f) => f.slug === slug)
