import { Phone } from 'lucide-react'
import { SHOP } from '../lib/shop.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import LangLinks from '../sections/LangLinks.tsx'
import Menu, { type NavLink } from './Menu.tsx'

const SECTIONS = ['collections', 'optometrist', 'reviews', 'visit'] as const

/**
 * A lacquered pill floating over the page: one Menu (the shop and the sections) at the left, the name, EN / ΕΛ / RU, Call (wide screens).
 * `path` is the page under /b/{locale}/ ('' on the home page): elsewhere the name and the sections lead back home,
 * and the languages keep the same page.
 */
export default function Header({ t, locale, path = '' }: { t: Dict; locale: Locale; path?: string }) {
  const home = path ? `/b/${locale}/` : ''
  const links: NavLink[] = [
    { href: `/b/${locale}/shop/`, label: t.nav.shop, current: path === 'shop/' ? 'page' : path.startsWith('shop/') ? 'true' : undefined },
    ...SECTIONS.map((id) => ({ href: `${home}#${id}`, label: t.nav[id] })),
  ]
  return (
    <header className="sticky top-[var(--top-gap)] z-50 mx-3 mt-[var(--top-gap)] flex select-none h-14 items-center gap-2 rounded-full gloss pl-2 sm:gap-4 pr-2 md:mx-auto md:h-[var(--header-h)] md:max-w-6xl">
      <Menu label={t.nav.menu} navLabel={t.nav.label} links={links} />
      <a href={home || '#top'} lang={enLang(locale)} className="flex items-center gap-2.5 text-[1.05rem] lg:whitespace-nowrap font-extrabold tracking-tight">
        <span aria-hidden="true" className="h-6 w-4 rounded-t-full rounded-b-sm gloss-gold" />
        {SHOP.name}
      </a>
      <div className="ml-auto text-sm font-bold [&_a]:inline-flex [&_a]:min-h-11 [&_a]:min-w-11 [&_a]:items-center [&_a]:justify-center [&_a]:rounded-full [&_a]:text-taupe [&_a]:transition-colors [&_a]:duration-150 [&_a]:ease-out [&_a]:hover:text-accent [&_p]:flex [&_p]:items-center [&_span]:inline-flex [&_span]:min-h-8 [&_span]:items-center [&_span]:rounded-full [&_span]:bg-umber [&_span]:px-3 [&_span]:text-foreground">
        <LangLinks locale={locale} label={t.footer.language} base="/b" hash={path} />
      </div>
      <a href={SHOP.phoneHref} className="hidden min-h-11 items-center gap-2 rounded-full gloss-gold px-5 text-sm font-bold text-obsidian transition-[scale,background-color,filter] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] hover:brightness-110 md:inline-flex">
        <Phone aria-hidden="true" className="size-4" />
        {t.visit.call}
        {/* A computer may have nothing to dial with: the number lets people call from their phone. */}
        <span className="hidden whitespace-nowrap xl:inline">{SHOP.phone}</span>
      </a>
    </header>
  )
}
