import { photo } from '../content/photos.ts'
import type { Dict, Locale } from '../i18n/index.ts'
import Photo from './Photo.tsx'

export default function Optometrist({ t, locale }: { t: Dict; locale: Locale }) {
  const o = t.optometrist
  return (
    <section id="optometrist" className="section optometrist" aria-labelledby="optometrist-h">
      <div>
        <p className="label">{t.nav.optometrist}</p>
        <h2 id="optometrist-h" className="title">{o.title}</h2>
        <ul className="services">
          {o.services.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </div>
      {/* TODO(owner): replace with a real photo of Constantina (with her consent) or of the exam room; neither is in the shop video, so the counter stands in. */}
      <Photo className="side-photo" photo={photo('counter')} locale={locale} sizes="17rem" reveal />
    </section>
  )
}
