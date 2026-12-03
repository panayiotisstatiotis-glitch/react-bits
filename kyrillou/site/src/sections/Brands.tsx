import { BRANDS } from '../content/brands.ts'
import { photo } from '../content/photos.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import Photo from './Photo.tsx'

/**
 * The brand names as a slow marquee beside the brand shelves. The second copy of the list only closes
 * the loop (hidden from screen readers); under reduced motion it is a still, wrapped list (site.css).
 */
export default function Brands({ t, locale }: { t: Dict; locale: Locale }) {
  const list = (copy?: boolean) => (
    <ul aria-hidden={copy || undefined}>
      {BRANDS.map((b) => <li key={b} lang={enLang(locale)}>{b}</li>)}
    </ul>
  )
  return (
    <section id="brands" className="section brands" aria-labelledby="brands-h">
      <Photo className="side-photo" photo={photo('prada-shelves')} locale={locale} sizes="17rem" reveal />
      <div className="brands-body">
        <p className="label">{t.nav.brands}</p>
        <h2 id="brands-h" className="title">{t.brands.title}</h2>
        <div className="marquee">
          <div className="marquee-track">{list()}{list(true)}</div>
        </div>
        <div className="brands-foot">
          <p className="muted">{t.brands.more}</p>
          {/* A checkbox pauses it without any script (WCAG 2.2.2). */}
          <label className="marquee-pause"><input type="checkbox" /> {t.brands.pause}</label>
        </div>
      </div>
    </section>
  )
}
