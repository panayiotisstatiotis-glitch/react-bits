import { enLang, type Dict, type Locale } from '../i18n/index.ts'

export default function Opening({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <section id="top" data-scene="top" className="scene opening">
      <div className="pin">
        <p className="eyebrow" lang={enLang(locale)}>{t.name}</p>
        <h1>{t.tagline}</h1>
        <a className="skip" href="#visit">{t.skip}</a>
      </div>
    </section>
  )
}
