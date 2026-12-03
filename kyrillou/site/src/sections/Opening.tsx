import { enLang, type Dict, type Locale } from '../i18n/index.ts'

export default function Opening({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <section id="top" className="section opening">
      <p className="eyebrow" lang={enLang(locale)}>{t.name}</p>
      <h1>{t.tagline}</h1>
      <a className="skip" href="#visit">{t.skip}</a>
    </section>
  )
}
