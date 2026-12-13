import { Glasses, Smile, Sun } from 'lucide-react'
import { PHOTOS } from '../content/photos.ts'
import type { Dict, Locale } from '../i18n/index.ts'
import { cn } from '../lib/utils.ts'
import Arch from './Arch.tsx'
import { arch, btn } from './ui.ts'

const GROUPS = [
  { id: 'optical', Icon: Glasses },
  { id: 'sun', Icon: Sun },
  { id: 'kids', Icon: Smile },
] as const

// Every cell is an arch no wider than 300px: the photos are 268px frames from the owner's video.
const cell = 'w-full max-w-[300px] justify-self-center'

/**
 * One wall of arches, like the shop's shelves. Each group opens with a lacquered, gold-rimmed arch bearing its name,
 * so 3 + 7 + 2 photos fill the rows (4 + 4 + 4 + 3 at four columns) instead of leaving gaps.
 */
export default function Collections({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <section id="collections" aria-labelledby="b-collections" className="mx-auto max-w-6xl px-5 py-20 md:px-6 md:py-28">
      <h2 id="b-collections" className="text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-tight">{t.collections.title}</h2>
      <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
        {GROUPS.map(({ id, Icon }) => (
          <div key={id} className="contents">
            <h3 className={cn(arch, cell, 'flex flex-col justify-end gap-3 rim-gold p-4 text-xl font-extrabold leading-tight text-accent hyphens-auto break-words md:p-6 md:text-2xl')}>
              <Icon aria-hidden="true" className="size-7 md:size-9" strokeWidth={1.75} />
              {t.collections[id]}
            </h3>
            {PHOTOS.filter((p) => p.group === id).map((p) => (
              <Arch key={p.id} photo={p} locale={locale} sizes="(min-width: 64rem) 264px, (min-width: 40rem) 30vw, 45vw" className={cell} />
            ))}
          </div>
        ))}
      </div>
      <a href={`/b/${locale}/shop/`} className={cn(btn.secondary, 'mt-10 text-center')}>{t.shop.see}</a>
    </section>
  )
}
