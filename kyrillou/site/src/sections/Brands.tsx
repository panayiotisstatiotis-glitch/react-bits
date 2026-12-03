import { BRANDS } from '../content/brands.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import FocusBand from './FocusBand.tsx'

export default function Brands({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <section id="brands" data-scene="brands" className="scene brands" aria-labelledby="brands-h">
      <h2 id="brands-h" className="label">{t.brands.title}</h2>
      <ul className="wall">
        {BRANDS.map((b) => <li key={b} lang={enLang(locale)}>{b}</li>)}
      </ul>
      <FocusBand list="#brands .wall" />
      <p className="muted">{t.brands.more}</p>
    </section>
  )
}
