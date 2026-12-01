import { FRAMES, type Collection } from '../content/frames.ts'
import { SHOP } from '../lib/shop.ts'
import type { Dict, Locale } from '../i18n/index.ts'

const GROUPS: Collection[] = ['optical', 'sun', 'kids']

export default function Collections({ t, locale }: { t: Dict; locale: Locale }) {
  const c = t.collections
  return (
    <section id="collections" data-scene="collections" className="scene collections" aria-labelledby="collections-h">
      <h2 id="collections-h" className="label">{c.title}</h2>
      {GROUPS.map((g) => (
        <div key={g} className="group">
          <h3 className="group-name">{c[g]}</h3>
          <div className="frames">
            {FRAMES.filter((f) => f.collection === g).map((f) => (
              <article key={f.id} className="frame" data-frame={f.id}>
                <h4>{f.name} <span className="tag">{t.todo}</span></h4>
                <div className="photo-slot frame-photo" role="img" aria-label={`${f.name}: ${c.photo}`}><span>{c.photo}</span></div>
                <p className="muted">{c.brand}</p>
                <p>{f.material[locale]}</p>
                <ul className="swatches" aria-label={c.colourways}>
                  {f.colorways.map((w) => (
                    <li key={w.id}><i style={{ background: w.hex }} aria-hidden="true" />{w.label[locale]}</li>
                  ))}
                </ul>
                <p className="actions">
                  <a className="btn" href={SHOP.phoneHref}>{c.ask}</a>
                  <a className="quiet" data-directions href={SHOP.googleDirections}>{c.directions}</a>
                </p>
              </article>
            ))}
          </div>
        </div>
      ))}
    </section>
  )
}
