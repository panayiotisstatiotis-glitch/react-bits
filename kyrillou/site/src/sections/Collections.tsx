import { FRAMES, type Collection } from '../content/frames.ts'
import { SHOP } from '../lib/shop.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import FocusBand from './FocusBand.tsx'
import Portrait from './Portrait.tsx'

const GROUPS: Collection[] = ['optical', 'sun', 'kids']

/**
 * A plain lookbook list. While the canvas journey runs (html.has-journey), .pin becomes a pinned
 * stage: the frames stack in it and CollectionsScene shows one at a time over the canvas. The veil
 * and the eye-chart index exist only for that stage.
 */
export default function Collections({ t, locale }: { t: Dict; locale: Locale }) {
  const c = t.collections
  return (
    <section id="collections" data-scene="collections" className="scene collections" aria-labelledby="collections-h">
      <div className="pin">
        <div className="veil" aria-hidden="true" />
        <h2 id="collections-h" className="label">{c.title}</h2>
        <ol className="chart" aria-hidden="true">
          {GROUPS.map((g) => <li key={g}>{c[g]}</li>)}
        </ol>
        <FocusBand list="#collections .chart" />
        {GROUPS.filter((g) => FRAMES.some((f) => f.collection === g)).map((g) => (
          <div key={g} className="group">
            <h3 className="group-name">{c[g]}</h3>
            {FRAMES.filter((f) => f.collection === g).map((f) => (
              <article key={f.id} className="frame" data-frame={f.id}>
                <div className="media">
                  <Portrait id={f.id} locale={locale} sizes="(min-width: 48rem) 28rem, 80vw" eager={f === FRAMES[0]} />
                  <span className="tag">{c.photo}</span>
                </div>
                <div className="info">
                  <h4><span lang={enLang(locale)}>{f.name}</span> <span className="tag">{t.todo}</span></h4>
                  {f.brand && <p className="muted">{c.brand}</p>}
                  {f.material[locale] && <p>{f.material[locale]}</p>}
                  {f.colorways.length > 0 && (
                    <ul className="swatches" aria-label={c.colourways}>
                      {f.colorways.map((w) => (
                        <li key={w.id}><i style={{ background: w.hex }} aria-hidden="true" />{w.label[locale]}</li>
                      ))}
                    </ul>
                  )}
                  <p className="actions">
                    <a className="btn" href={SHOP.phoneHref}>{c.ask}</a>
                    <a className="quiet" data-directions href={SHOP.googleDirections}>{c.directions}</a>
                  </p>
                </div>
              </article>
            ))}
          </div>
        ))}
      </div>
    </section>
  )
}
