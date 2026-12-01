import type { Dict } from '../i18n/index.ts'

export default function Opening({ t }: { t: Dict }) {
  return (
    <section id="top" data-scene="top" className="scene opening">
      <div className="pin">
        <p className="eyebrow">{t.name}</p>
        <h1>{t.tagline}</h1>
        <a className="skip" href="#visit">{t.skip}</a>
      </div>
    </section>
  )
}
