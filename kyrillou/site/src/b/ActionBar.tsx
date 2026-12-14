import { Clock, Navigation, Phone } from 'lucide-react'
import { SHOP } from '../lib/shop.ts'
import type { Dict } from '../i18n/index.ts'
import OpenNow from '../sections/OpenNow.tsx'
import { cn } from '../lib/utils.ts'
import { btn } from './ui.ts'

/**
 * Phones: today's hours, Call and Directions always at hand. It comes right after the opening in reading order
 * but is laid out last in <main> (order-last), sticking to the bottom of the screen, so it scrolls away with the
 * page before the footer. On short screens it stays there in the page; the opening shows its own Call and Directions.
 * `visit` is where today's hours lead: Find us, on the home page.
 */
export default function ActionBar({ t, visit = '#visit' }: { t: Dict; visit?: string }) {
  return (
    <div data-action-bar className="select-none sticky short:static bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 order-last mx-3 mb-3 mt-12 rounded-[1.75rem] border border-accent/20 gloss p-2 md:hidden">
      <a href={visit} className="flex min-h-8 items-center justify-center gap-1.5 px-3 pb-1 text-xs font-semibold text-taupe [&_p]:m-0">
        <Clock aria-hidden="true" className="size-3.5 shrink-0 text-accent" />
        <OpenNow strings={t.openNow} />
      </a>
      {/* Each button grows from its label's width, so "Get directions" keeps to one line where it fits. */}
      <div className="flex gap-2 [&>a]:flex-auto">
        <a href={SHOP.phoneHref} className={cn(btn.primary, 'px-3 text-center text-[0.9375rem] leading-tight')}>
          <Phone aria-hidden="true" className="size-5" />
          {t.visit.call}
        </a>
        <a href={SHOP.googleDirections} className={cn(btn.secondary, 'px-3 text-center text-[0.9375rem] leading-tight')}>
          <Navigation aria-hidden="true" className="size-5" />
          {t.hero.directions}
        </a>
      </div>
    </div>
  )
}
