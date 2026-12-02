import { FRAMES } from '../content/frames.ts'
import type { Dict, Locale } from '../i18n/index.ts'
import Portrait from './Portrait.tsx'

const frame = FRAMES[0]

/**
 * While the canvas journey runs, SpinViewer turns the 3D frame inside .stage (drag, arrow keys) and
 * wires the colourway buttons; the section is pinned for a moment. Without it (no JS, no WebGL,
 * reduced motion) the stage shows the frame's portrait and the controls are hidden.
 */
export default function Viewer360({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <section id="view-360" data-scene="view-360" className="scene view360" aria-labelledby="view-360-h">
      <div className="pin">
        <h2 id="view-360-h">{t.view360.title}</h2>
        <div className="stage" data-label={`${t.view360.turn} (${frame.name})`}>
          <Portrait id={frame.id} locale={locale} sizes="(min-width: 48rem) 48rem, 100vw" />
        </div>
        <p className="muted hint">{t.view360.hint}</p>
        <div className="swatch-buttons" role="group" aria-label={t.view360.colourways}>
          {frame.colorways.map((w) => (
            <button key={w.id} type="button" aria-pressed={w.id === frame.colorways[0].id}>
              <i style={{ background: w.hex }} aria-hidden="true" />{w.label[locale]}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
