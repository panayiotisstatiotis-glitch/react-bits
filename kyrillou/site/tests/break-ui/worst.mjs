// The worst realistic data for site B's shop and the staff admin (the break-ui check, tests/break-ui/run.mjs).
// Shaped like src/content/frames.json, plus the database's live stock, a visitor's basket, and the admin's staff and
// sales. The different failures sit in the first rows of each list, because those are the ones on screen.

const slug = (brand, model, code) => `${brand} ${model} ${code}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') // as src/content/frames.ts
const row = (brand, model, model_name, color_code, color_description, size, price_eur, compare_at_price_eur = null) =>
  ({ brand, model, model_name, color_code, color_description, size, price_eur, compare_at_price_eur, stock: 1, active: true })

// As the catalogue grows: 20 brands (an ampersand, an accent, a three-word name), about 300 frames.
const BRANDS = [
  ['Dolce&Gabbana', 'DG', 40], ['Ray-Ban', 'RB', 34], ['Prada Linea Rossa', 'PS', 26], ['Tiffany & Co.', 'TF', 22],
  ['Emporio Armani', 'EA', 20], ['Polo Ralph Lauren', 'PH', 18], ['Saint Laurent', 'SL', 16], ['Chloé', 'CH', 14],
  ['Persol', 'PO', 13], ['Oakley', 'OO', 12], ['Michael Kors', 'MK', 11], ['Montblanc', 'MB', 10], ['Carrera', 'CA', 10],
  ['Tom Ford', 'FT', 9], ['Bottega Veneta', 'BV', 9], ['Gucci', 'GG', 9], ['Versace', 'VE', 8], ['Miu Miu', 'MU', 7],
  ['Jimmy Choo', 'JC', 5], ['Brikston', 'BR', 1],
]
// Hand-picked first rows per brand: each one hits a different failure.
const FIRST = {
  'Dolce&Gabbana': [
    row('Dolce&Gabbana', 'DG6194', 'Mirror Logo Double-Bridge Pilot', '1356/6G', 'Gold and black enamel temples with dark grey mirrored silver lenses, polarised', 58, 2890.3, 4129), // long everything, four-figure sale
    row('Dolce&Gabbana', 'DG4416', '', '3304/13', '', null, 189), // every optional field missing
    row('Dolce&Gabbana', 'DG3378', '', '501', 'Black', 52, 149, 150), // a sale of 1%
    row('Dolce&Gabbana', 'DG4467B', 'Sicilian Carretto Hand-Painted Limited Edition', '3417/8G', 'Multicolour', 54, 1250), // 148 in stock, 3 held online
  ],
  'Ray-Ban': [
    row('Ray-Ban', 'RB2140', 'Original Wayfarer', '901', 'Black, green lenses', 50, 169), // the one photo
    row('Ray-Ban', 'RB3016', 'Clubmaster Optics Transitions® Gen S', 'W0365', 'Tortoise on gold, Transitions® grey-to-brown photochromic lenses', 51, 286),
  ],
  'Prada Linea Rossa': [row('Prada Linea Rossa', 'PS 01US', 'Linea Rossa Active Shield', 'DG008F', 'Rubber black, polarised grey mirror', null, 312)], // 2 left, 5 in a basket
  'Tiffany & Co.': [row('Tiffany & Co.', 'TF4211', '', '8001/3C', 'Black on pink, pink gradient lenses', 52, 455)],
  'Chloé': [row('Chloé', 'CH0104S', 'Gayia', '001', 'Havana, brown gradient lenses', 56, 398)],
  'Versace': [row('Versace', 'VE2287', '', '1002/87', 'Gold frame, grey lenses', null, 244.3, 349)], // six photos
}
const NAMES = ['', '', 'Aviator', 'Round Metal', '', 'Cat Eye', 'Square Acetate', '', 'Pilot', 'Butterfly Oversized', '', 'Rectangle']
const COLOURS = ['Black', 'Havana', '', 'Gold, green lenses', 'Matte grey, grey gradient lenses', 'Crystal pink', 'Tortoise, brown polarised lenses', 'Silver', '']
export const FRAMES = BRANDS.flatMap(([brand, prefix, count], b) => {
  const rows = [...(FIRST[brand] ?? [])]
  for (let i = 0; rows.length < count; i++) {
    const n = b * 97 + i
    const price = 89 + ((n * 53) % 900)
    const sale = n % 7 === 3
    rows.push(row(brand, `${prefix}${1000 + ((n * 37) % 9000)}`, NAMES[n % NAMES.length], `${100 + ((n * 13) % 900)}/${10 + ((n * 7) % 90)}`,
      COLOURS[n % COLOURS.length], n % 3 ? 48 + (n % 15) : null, sale ? Math.round(price * 0.7 * 10) / 10 : price, sale ? price : null))
  }
  return rows
})
export const slugOf = (f) => slug(f.brand, f.model, f.color_code)
const S = Object.fromEntries(FRAMES.map((f) => [`${f.brand} ${f.model}`, slugOf(f)]))

/** Live stock in the database (everything else 1): sold out, plenty, a few, and one taken off the shop. */
export const STOCK = { [S['Dolce&Gabbana DG6194']]: 0, [S['Dolce&Gabbana DG4467B']]: 148, [S['Prada Linea Rossa PS 01US']]: 2 }
export const INACTIVE = [S['Tiffany & Co. TF4211']]

/** A visitor's basket: sold out since, more than are left, a dozen of one, and a frame no longer on the list. */
export const BASKET = {
  [S['Dolce&Gabbana DG6194']]: 1, [S['Dolce&Gabbana DG4467B']]: 12, [S['Prada Linea Rossa PS 01US']]: 5,
  [S['Ray-Ban RB3016']]: 1, [S['Chloé CH0104S']]: 2, [S['Tiffany & Co. TF4211']]: 1, [S['Dolce&Gabbana DG4416']]: 1,
  'carrera-ca9999-old-01': 1,
}

/** Staff: the longest name that turns up, and the shortest. */
export const STAFF = [
  { id: '00000000-0000-4000-8000-0000000000a1', email: 'aleksandra@example.com', password: 'worst-case-1', name: 'Aleksandra Wiśniewska-Kowalczyk' },
  { id: '00000000-0000-4000-8000-0000000000a2', email: 'jo@example.com', password: 'worst-case-2', name: 'Jo' },
]

/** 620 sales over two months (more than the log's 500), every status, plus open online holds. */
export function sales(now = Date.now()) {
  const out = []
  const kinds = [['store', 'store', 0], ['store', 'store', 1], ['online', 'paid'], ['store', 'store', 0], ['online', 'paid'],
    ['store', 'cancelled', 1], ['online', 'expired'], ['store', 'store', 1], ['online', 'paid'], ['online', 'refunded']]
  for (let i = 0; i < 620; i++) {
    const f = FRAMES[(i * 7) % FRAMES.length]
    const [channel, status, who] = kinds[i % kinds.length]
    out.push({ slug: slugOf(f), channel, status, staff: who === undefined ? null : STAFF[who].id, price: f.price_eur, at: new Date(now - 3600e3 - i * 2.2 * 3600e3) })
  }
  // Held online right now: three of one frame, and one hold past its 30 minutes that checkout has not closed yet.
  for (const m of [5, 10, 12]) out.push({ slug: S['Dolce&Gabbana DG4467B'], channel: 'online', status: 'pending', staff: null, price: 1250, at: new Date(now - m * 60e3) })
  out.push({ slug: S['Ray-Ban RB2140'], channel: 'online', status: 'pending', staff: null, price: 169, at: new Date(now - 45 * 60e3) })
  return out
}
