import { Clock, MapPin, Navigation, Phone } from 'lucide-react';
import { SHOP } from '../lib/shop.ts';
import { enLang, type Dict, type Locale } from '../i18n/index.ts';
import { photo } from '../content/photos.ts';
import OpenNow from '../sections/OpenNow.tsx';
import Arch from './Arch.tsx';
import EyeChart from './EyeChart.tsx';
import Stars from './Stars.tsx';
import { btn } from './ui.ts';

/** The first screen: today's hours, what the shop is, Call and Directions, and three doorways into the real shop. */
export default function Hero({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    // The wrapper bounds the opening's sticky hold to the prelude (tailwind.css, "Scroll-linked motion").
    <div className="b-prelude">
      <section
        id="top"
        aria-labelledby="b-top"
        className="mx-auto grid max-w-6xl items-center gap-8 px-5 pb-20 pt-6 md:grid-cols-[1.1fr_1fr] md:gap-12 md:px-6 md:pt-20"
      >
        <EyeChart cue={t.hero.scroll} lang={enLang(locale)} />
        <div>
          {/* Phones show today's hours in the action bar instead. */}
          <div className="mb-6 hidden items-center gap-2 rounded-full gloss px-4 py-2 text-sm font-semibold text-accent md:inline-flex [&_p]:m-0">
            <Clock aria-hidden="true" className="size-4 shrink-0" />
            <OpenNow strings={t.openNow} />
          </div>
          <h1
            id="b-top"
            className="text-[clamp(2.75rem,7.5vw,5.75rem)] font-extrabold leading-[0.95] tracking-tight text-balance"
          >
            {t.hero.label}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-taupe">{t.metaDescription}</p>
          {/* Phones get Call and Directions from the action bar, which follows this section, except on short screens. */}
          <div className="mt-8 hidden flex-wrap gap-3 md:flex short:flex">
            <a href={SHOP.phoneHref} className={btn.primary}>
              <Phone aria-hidden="true" className="size-5" />
              {t.visit.call} {SHOP.phone}
            </a>
            <a href={SHOP.googleDirections} className={btn.secondary}>
              <Navigation aria-hidden="true" className="size-5" />
              {t.hero.directions}
            </a>
          </div>
          <p className="mt-7 flex items-center gap-2 font-medium text-taupe">
            <MapPin aria-hidden="true" className="size-5 shrink-0 text-accent" />
            {t.hero.address}
          </p>
          <a
            href={SHOP.reviewsUrl}
            className="mt-2 inline-flex min-h-11 items-center gap-2 font-semibold hover:text-accent"
          >
            <Stars className="text-lg" />
            {t.reviews.rating}
          </a>
        </div>
        {/* Phones see the shop first: the arches come above the text there. */}
        <div className="order-first flex items-end justify-center gap-3 sm:gap-4 md:order-none">
          <Arch
            photo={photo('interior')}
            locale={locale}
            sizes="150px"
            className="b-drift-l mb-6 w-[26%] max-w-[150px] md:mb-10 md:w-[29%]"
          />
          <Arch
            photo={photo('shopfront')}
            locale={locale}
            sizes="220px"
            priority
            className="w-[38%] max-w-[220px] md:w-[42%]"
          />
          <Arch
            photo={photo('counter')}
            locale={locale}
            sizes="150px"
            className="b-drift-r mb-6 w-[26%] max-w-[150px] md:mb-10 md:w-[29%]"
          />
        </div>
      </section>
    </div>
  );
}
