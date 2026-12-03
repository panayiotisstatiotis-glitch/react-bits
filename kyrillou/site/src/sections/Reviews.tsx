import { SHOP } from '../lib/shop.ts'
import type { Dict } from '../i18n/index.ts'

export default function Reviews({ t }: { t: Dict }) {
  return (
    <section id="reviews" className="section reviews" aria-labelledby="reviews-h">
      <h2 id="reviews-h" className="label">{t.reviews.title}</h2>
      <p className="title">{t.reviews.rating}</p>
      <a className="more" href={SHOP.reviewsUrl} target="_blank" rel="noopener">{t.reviews.link}</a>
    </section>
  )
}
