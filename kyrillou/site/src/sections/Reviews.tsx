import { SHOP } from '../lib/shop.ts'
import type { Dict } from '../i18n/index.ts'

export const STAR = 'M12 1.6 14.7 8.9 22.5 9.2 16.4 14 18.5 21.5 12 17.2 5.5 21.5 7.6 14 1.5 9.2 9.3 8.9Z'

export default function Reviews({ t }: { t: Dict }) {
  return (
    <section id="reviews" className="section reviews" aria-labelledby="reviews-h">
      <h2 id="reviews-h" className="label">{t.reviews.title}</h2>
      {/* The rating line says it in words; the stars are only its picture. */}
      <svg className="stars" viewBox="0 0 120 24" aria-hidden="true">
        {[0, 24, 48, 72, 96].map((x) => <path key={x} d={STAR} transform={`translate(${x})`} />)}
      </svg>
      <p className="title">{t.reviews.rating}</p>
      <a className="more" href={SHOP.reviewsUrl} target="_blank" rel="noopener">{t.reviews.link}</a>
    </section>
  )
}
