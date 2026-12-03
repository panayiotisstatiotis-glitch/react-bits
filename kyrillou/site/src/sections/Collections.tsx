import type { Dict } from '../i18n/index.ts'

const GROUPS = ['optical', 'sun', 'kids'] as const

// Interim: the photo gallery of the real displays replaces this list once the opening is chosen.
export default function Collections({ t }: { t: Dict }) {
  const c = t.collections
  return (
    <section id="collections" className="section collections" aria-labelledby="collections-h">
      <h2 id="collections-h" className="label">{c.title}</h2>
      <ul className="groups">
        {GROUPS.map((g) => <li key={g}>{c[g]}</li>)}
      </ul>
    </section>
  )
}
