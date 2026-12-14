import { Phone } from 'lucide-react'
import { SHOP } from '../lib/shop.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import LangLinks from '../sections/LangLinks.tsx'
import Menu, { type NavLink } from './Menu.tsx'
import BasketLink from './shop/BasketLink.tsx'

/**
 * A lacquered pill floating over the page: one Menu (Home and Shop) at the left, the name, the basket, EN / ΕΛ / RU, Call (wide screens).
 * `path` is the page under /b/{locale}/ ('' on the home page): elsewhere the name leads back home,
 * and the languages keep the same page.
 */
export default function Header({ t, locale, path = '' }: { t: Dict; locale: Locale; path?: string }) {
  const home = path ? `/b/${locale}/` : ''
  const links: NavLink[] = [
    { href: `/b/${locale}/`, label: t.nav.home, current: path ? undefined : 'page' },
    { href: `/b/${locale}/shop/`, label: t.nav.shop, current: path === 'shop/' ? 'page' : path.startsWith('shop/') ? 'true' : undefined },
  ]
  return (
    <header className="sticky top-[var(--top-gap)] z-50 mx-3 mt-[var(--top-gap)] flex select-none h-14 items-center gap-2 rounded-full gloss pl-2 sm:gap-4 pr-2 md:mx-auto md:h-[var(--header-h)] md:max-w-6xl">
      <Menu label={t.nav.menu} navLabel={t.nav.label} links={links} />
      <a href={home || '#top'} lang={enLang(locale)} className="flex items-center gap-2.5 text-[1.05rem] lg:whitespace-nowrap font-extrabold tracking-tight">
        {/* Narrow phones keep one of the two, to leave room for the basket: the name from 360px, the gold arch below (the name is still read out). */}
        <span aria-hidden="true" className="h-6 w-4 shrink-0 rounded-t-full rounded-b-sm gloss-gold min-[360px]:max-[399px]:hidden" />
        <span className="max-[359px]:sr-only">{SHOP.name}</span>
      </a>
      <BasketLink href={`/b/${locale}/basket/`} label={t.basket.label} current={path === 'basket/'} />
      <div className="text-sm font-bold [&_a]:inline-flex [&_a]:min-h-11 [&_a]:min-w-11 [&_a]:items-center [&_a]:justify-center [&_a]:rounded-full [&_a]:text-taupe [&_a]:transition-colors [&_a]:duration-150 [&_a]:ease-out [&_a]:hover:text-accent [&_p]:flex [&_p]:items-center [&_span]:inline-flex [&_span]:min-h-8 [&_span]:items-center [&_span]:rounded-full [&_span]:bg-umber [&_span]:px-3 [&_span]:text-foreground">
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
