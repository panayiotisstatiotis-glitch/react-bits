import Admin from '../../src/admin/Admin.tsx'
import { FRAMES } from '../../src/content/frames.ts'

/** /admin: the shop's photos come with the page (they are part of the site); the stock and sales come from the database. */
export default function Page() {
  const photos = Object.fromEntries(FRAMES.filter((f) => f.photos[0]).map((f) => [`${f.brand}|${f.model}|${f.code}`, { slug: f.slug, photo: f.photos[0] }]))
  return <Admin photos={photos} />
}
