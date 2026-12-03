import { SHOP } from '../lib/shop.ts'
import type { Dict } from '../i18n/index.ts'

export default function Reviews({ t }: { t: Dict }) {
  return (
    <section id="reviews" data-scene="reviews" className="scene reviews" aria-labelledby="reviews-h">
      <h2 id="reviews-h" className="sr-only">{t.reviews.title}</h2>
      <p className="rating">{t.reviews.rating}</p>
      <a href={SHOP.reviewsUrl} target="_blank" rel="noopener">{t.reviews.link}</a>
    </section>
  )
}
