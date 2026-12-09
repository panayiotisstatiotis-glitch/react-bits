import { Phone } from 'lucide-react'
import { SHOP } from '../lib/shop.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import LangLinks from '../sections/LangLinks.tsx'
import Menu from './Menu.tsx'

const NAV = ['collections', 'optometrist', 'reviews', 'visit'] as const

/** A lacquered pill floating over the page: the name, the sections and Call (wide screens), EN / ΕΛ. */
export default function Header({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <header className="sticky top-[var(--top-gap)] z-50 mx-3 mt-[var(--top-gap)] flex select-none h-14 items-center gap-6 rounded-full gloss pl-4 pr-2 md:mx-auto md:h-[var(--header-h)] md:max-w-6xl md:pl-6">
      <a href="#top" lang={enLang(locale)} className="flex items-center gap-2.5 text-[1.05rem] lg:whitespace-nowrap font-extrabold tracking-tight">
        <span aria-hidden="true" className="h-6 w-4 rounded-t-full rounded-b-sm gloss-gold" />
        {SHOP.name}
      </a>
      <nav aria-label={t.nav.label} className="ml-auto hidden lg:block">
        <ul className="flex gap-7 whitespace-nowrap text-sm font-semibold text-taupe">
          {NAV.map((id) => (
            <li key={id}>
              <a href={`#${id}`} className="transition-colors duration-150 ease-out hover:text-accent">{t.nav[id]}</a>
            </li>
          ))}
        </ul>
      </nav>
      <Menu nav={t.nav} />
      <div className="ml-auto text-sm font-bold md:ml-0 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:min-w-11 [&_a]:items-center [&_a]:justify-center [&_a]:rounded-full [&_a]:text-taupe [&_a]:transition-colors [&_a]:duration-150 [&_a]:ease-out [&_a]:hover:text-accent [&_p]:flex [&_p]:items-center [&_span]:inline-flex [&_span]:min-h-8 [&_span]:items-center [&_span]:rounded-full [&_span]:bg-umber [&_span]:px-3 [&_span]:text-foreground">
        <LangLinks locale={locale} label={t.footer.language} base="/b" />
      </div>
      <a href={SHOP.phoneHref} className="hidden min-h-11 items-center gap-2 rounded-full gloss-gold px-5 text-sm font-bold text-obsidian transition-[transform,background-color,filter] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] hover:brightness-110 md:inline-flex">
        <Phone aria-hidden="true" className="size-4" />
        {t.visit.call}
        {/* A computer may have nothing to dial with: the number lets people call from their phone. */}
        <span className="hidden whitespace-nowrap xl:inline">{SHOP.phone}</span>
      </a>
    </header>
  )
}
