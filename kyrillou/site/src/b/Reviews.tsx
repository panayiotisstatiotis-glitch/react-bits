import { SHOP } from '../lib/shop.ts'
import type { Dict } from '../i18n/index.ts'
import { cn } from '../lib/utils.ts'
import Stars from './Stars.tsx'
import { btn } from './ui.ts'

/** The Google rating on an umber band: said in words, with the stars as its picture. */
export default function Reviews({ t }: { t: Dict }) {
  // shortcut: the score is the rating's first word ("5.0 on Google", "5.0 στο Google"); split the dictionary string if a language orders it otherwise.
  const [score, ...rest] = t.reviews.rating.split(' ')
  return (
    <section id="reviews" aria-labelledby="b-reviews" className="mt-20 bg-umber md:mt-28">
      <div className="mx-auto flex max-w-6xl flex-col items-center px-5 py-20 text-center md:py-24">
        <h2 id="b-reviews" className="text-sm font-bold uppercase tracking-[0.14em] text-taupe">{t.reviews.title}</h2>
        <Stars className="mt-6 text-3xl" />
        <p className="mt-3">
          <span className="block text-[clamp(5rem,16vw,8.5rem)] font-extrabold leading-none tracking-tight">{score}</span>{' '}
          <span className="mt-1 block text-xl font-bold">{rest.join(' ')}</span>
        </p>
        <a href={SHOP.reviewsUrl} target="_blank" rel="noopener" className={cn(btn.secondary, 'mt-8')}>{t.reviews.link}</a>
      </div>
    </section>
  )
}
