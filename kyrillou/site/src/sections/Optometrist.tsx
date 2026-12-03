import type { Dict } from '../i18n/index.ts'

export default function Optometrist({ t }: { t: Dict }) {
  const o = t.optometrist
  return (
    <section id="optometrist" className="section optometrist" aria-labelledby="optometrist-h">
      <div>
        <h2 id="optometrist-h">{o.title}</h2>
        <ul className="services">
          {o.services.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </div>
    </section>
  )
}
