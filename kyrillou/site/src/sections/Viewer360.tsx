import { FRAMES } from '../content/frames.ts'
import type { Dict, Locale } from '../i18n/index.ts'

const frame = FRAMES[0]

// HTML shell only: the drag-to-turn 3D viewer arrives in a later task.
export default function Viewer360({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <section id="view-360" data-scene="view-360" className="scene view360" aria-labelledby="view-360-h">
      <h2 id="view-360-h">{t.view360.title}</h2>
      <div className="stage" role="img" aria-label={`${frame.name}: ${t.view360.placeholder}`}>
        <span>{t.view360.placeholder}</span>
      </div>
      <p className="muted">{t.view360.hint}</p>
      <div className="swatch-buttons" role="group" aria-label={t.view360.colourways}>
        {frame.colorways.map((w) => (
          <button key={w.id} type="button" aria-pressed={w.id === frame.colorways[0].id}>
            <i style={{ background: w.hex }} aria-hidden="true" />{w.label[locale]}
          </button>
        ))}
      </div>
    </section>
  )
}
