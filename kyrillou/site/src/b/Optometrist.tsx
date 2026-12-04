import { Eye, Glasses, Smile, Timer } from 'lucide-react'
import type { Dict } from '../i18n/index.ts'

const ICONS = [Eye, Glasses, Timer, Smile] // one per service, in the dictionary's order

/** Constantina and her services, exactly as the dictionary has them: a lacquered panel between the photos. */
export default function Optometrist({ t }: { t: Dict }) {
  return (
    <section id="optometrist" aria-labelledby="b-optometrist" className="px-3 md:px-6">
      <div className="mx-auto grid max-w-6xl gap-10 rounded-[2rem] border border-accent/25 gloss px-6 py-14 md:grid-cols-[1fr_1.15fr] md:items-center md:gap-16 md:p-16">
        <h2 id="b-optometrist" className="text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-[1.02] tracking-tight text-balance">{t.optometrist.title}</h2>
        <ul className="grid gap-5 sm:grid-cols-2">
          {t.optometrist.services.map((service, i) => {
            const Icon = ICONS[i]
            return (
              <li key={service} className="flex items-center gap-4 text-lg font-semibold leading-snug">
                <span className="grid size-12 shrink-0 place-items-center rounded-full gloss-gold text-obsidian">
                  <Icon aria-hidden="true" className="size-6" />
                </span>
                {service}
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
