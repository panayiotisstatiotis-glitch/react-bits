import type { Dict } from '../i18n/index.ts'
import AmbientVideo from '../scene/AmbientVideo.tsx'

export default function Optometrist({ t }: { t: Dict }) {
  const o = t.optometrist
  return (
    <section id="optometrist" data-scene="optometrist" className="scene optometrist" aria-labelledby="optometrist-h">
      <AmbientVideo />
      <div className="photo-slot" role="img" aria-label={o.photo}><span>{o.photo}</span></div>
      <div>
        <h2 id="optometrist-h">{o.title}</h2>
        <p className="muted">{o.credential} <span className="tag">{t.verify}</span></p>
        <ul className="services">
          {o.services.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </div>
    </section>
  )
}
