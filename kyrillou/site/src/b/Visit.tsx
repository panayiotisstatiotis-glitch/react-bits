import { Clock, MapPin, Navigation, Phone } from 'lucide-react'
import { SHOP } from '../lib/shop.ts'
import { photo } from '../content/photos.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import { HoursRows } from '../sections/Hours.tsx'
import OpenNow from '../sections/OpenNow.tsx'
import Arch from './Arch.tsx'
import { btn } from './ui.ts'

// HoursRows renders th/td rows (a span per opening); the table styles them from outside.
const table = [
  'mt-6 w-full max-w-md text-left',
  '[&_tr]:border-b [&_tr]:border-bone/10 [&_th]:py-2 [&_th]:pr-4 [&_th]:font-semibold',
  '[&_td]:py-2 [&_td]:text-right [&_td]:tabular-nums [&_td_span]:inline-block [&_td_span+span]:ml-3',
].join(' ')

/** Find us: today's status and the week's hours first (the phone bar's status links here), then the way there. */
export default function Visit({ t, locale }: { t: Dict; locale: Locale }) {
  const latin = `${SHOP.street}, ${SHOP.city} ${SHOP.postcode}, ${SHOP.country}`
  const latinLang = enLang(locale)
  return (
    <section id="visit" aria-labelledby="b-visit" className="mx-auto grid max-w-6xl gap-14 px-5 py-20 md:grid-cols-[1fr_300px] md:items-center md:gap-16 md:px-6 md:py-28">
      <div>
        <h2 id="b-visit" className="text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-tight">{t.visit.title}</h2>
        <div className="mt-6 inline-flex items-center gap-2 rounded-full gloss px-4 py-2 text-sm font-semibold text-accent [&_p]:m-0">
          <Clock aria-hidden="true" className="size-4 shrink-0" />
          <OpenNow strings={t.openNow} days={t.days} />
        </div>
        <table className={table}>
          <caption className="mb-1 text-left text-sm font-bold uppercase tracking-[0.14em] text-taupe">{t.visit.hours}</caption>
          <tbody><HoursRows t={t} /></tbody>
        </table>
        <address className="mt-8 flex items-start gap-2 font-medium not-italic">
          <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-accent" />
          {locale !== 'en' ? (
            <span>{t.hero.address}<span lang="en" className="block font-normal text-taupe">{latin}</span></span>
          ) : (
            <span>{latin}</span>
          )}
        </address>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href={SHOP.googleDirections} lang={latinLang} className={btn.primary}>
            <Navigation aria-hidden="true" className="size-5" />
            {t.visit.google}
          </a>
          <a href={SHOP.appleDirections} lang={latinLang} className={btn.secondary}>{t.visit.apple}</a>
          <a href={SHOP.phoneHref} className={btn.secondary}>
            <Phone aria-hidden="true" className="size-5" />
            {t.visit.call} {SHOP.phone}
          </a>
        </div>
        <a href={SHOP.instagram} lang={latinLang} className="mt-4 inline-flex min-h-11 items-center font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors duration-150 ease-out hover:decoration-accent">{t.visit.instagram}</a>
      </div>
      <figure className="mx-auto w-[min(70vw,300px)]">
        <Arch photo={photo('shopfront')} locale={locale} sizes="300px" />
        <figcaption className="mt-4 text-center font-bold">{t.b.sign}</figcaption>
      </figure>
    </section>
  )
}
