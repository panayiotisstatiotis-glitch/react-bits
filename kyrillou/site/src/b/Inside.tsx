import Clip from '../sections/Clip.tsx'
import { BRANDS } from '../content/brands.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import { arch } from './ui.ts'

// Clip renders its own video and toggle; the arch frame styles them from outside.
const frame = [
  arch,
  'relative mx-auto w-[min(72vw,300px)] bg-sand',
  '[&_video]:block [&_video]:size-full [&_video]:object-cover',
  '[&_.clip-toggle]:absolute [&_.clip-toggle]:bottom-4 [&_.clip-toggle]:left-1/2 [&_.clip-toggle]:min-h-11 [&_.clip-toggle]:-translate-x-1/2',
  '[&_.clip-toggle]:whitespace-nowrap [&_.clip-toggle]:rounded-full [&_.clip-toggle]:bg-white [&_.clip-toggle]:px-5 [&_.clip-toggle]:text-sm [&_.clip-toggle]:font-bold [&_.clip-toggle]:text-sea',
].join(' ')

/** A walk through the real shop (the owner's own video) beside the brands on its shelves. */
export default function Inside({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <section id="inside" aria-labelledby="b-inside" className="bg-foam">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:grid-cols-[auto_1fr] md:gap-20 md:px-6 md:py-28">
        <div className={frame}>
          <Clip pause={t.hero.pause} play={t.hero.play} />
        </div>
        <div>
          <h2 id="b-inside" className="text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-tight text-balance">{t.b.inside}</h2>
          <h3 className="mt-10 text-sm font-bold uppercase tracking-[0.14em] text-mute">{t.brands.title}</h3>
          <ul lang={enLang(locale)} className="mt-4 flex flex-wrap gap-2">
            {BRANDS.map((brand) => (
              <li key={brand} className="rounded-full bg-white px-4 py-2 text-[0.9375rem] font-semibold">{brand}</li>
            ))}
          </ul>
          <p className="mt-5 text-mute">{t.brands.more}</p>
        </div>
      </div>
    </section>
  )
}
