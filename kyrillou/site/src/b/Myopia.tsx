import { enLang, type Dict, type Locale } from '../i18n/index.ts';
import { heading } from './ui.ts';

const LENSES = [
  ['HOYA', 'MiYOSMART®'],
  ['ZEISS', 'MyoCare®'],
  ['ESSILOR', 'Stellest®']
];

/**
 * Children's myopia, for parents: the three special lenses as round, gold-rimmed glasses, like an optometrist's trial
 * set. From 640px the names sit inside the glass; on phones each has a small glass beside it.
 */
export default function Myopia({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <section id="myopia" aria-labelledby="b-myopia" className="px-3 pt-4 md:px-6 md:pt-6">
      <div className="mx-auto max-w-6xl rounded-[2rem] border border-accent/25 gloss px-6 py-14 md:p-16">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-16">
          <div>
            <h2 id="b-myopia" className={heading}>
              {t.myopia.title}
            </h2>
            {t.myopia.term && (
              <p lang="en" className="mt-3 text-lg font-semibold text-accent">
                {t.myopia.term}
              </p>
            )}
          </div>
          <p className="text-lg leading-relaxed text-pretty text-bone/80 lg:pt-2">{t.myopia.intro}</p>
        </div>
        <p className="mt-12 text-xl font-bold leading-snug text-pretty md:mt-16">{t.myopia.have}</p>
        <ul
          lang={enLang(locale)}
          className="mt-12 grid gap-4 sm:grid-cols-3 sm:gap-6 md:mt-14 md:gap-10"
        >
          {LENSES.map(([brand, lens]) => (
            <li key={lens} className="flex items-center gap-5 sm:lens sm:justify-center sm:text-center">
              <span aria-hidden="true" className="block w-20 shrink-0 lens sm:hidden" />
              <span>
                <span className="block font-semibold text-taupe">{brand}</span>{' '}
                <span className="block text-xl font-extrabold tracking-tight lg:text-3xl">{lens}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-12 max-w-[62ch] text-lg leading-relaxed text-pretty text-bone/80 md:mt-14">{t.myopia.care}</p>
      </div>
    </section>
  );
}
