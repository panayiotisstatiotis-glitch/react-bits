import { Phone } from 'lucide-react'
import { SHOP } from '../lib/shop.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import LangLinks from '../sections/LangLinks.tsx'

const NAV = ['collections', 'optometrist', 'reviews', 'visit'] as const

/** A white pill floating over the page: the name, the sections and Call (wide screens), EN / ΕΛ. */
export default function Header({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <header className="sticky top-3 z-50 mx-3 mt-3 flex h-14 items-center gap-6 rounded-full bg-white pl-4 pr-2 shadow-[0_6px_24px_-14px_rgb(16_32_46/0.45)] md:mx-auto md:h-[var(--header-h)] md:max-w-6xl md:pl-6">
      <a href="#top" lang={enLang(locale)} className="flex items-center gap-2.5 text-[1.05rem] font-extrabold tracking-tight">
        <span aria-hidden="true" className="h-6 w-4 rounded-t-full rounded-b-sm bg-sea" />
        {SHOP.name}
      </a>
      <nav aria-label={t.nav.label} className="ml-auto hidden md:block">
        <ul className="flex gap-7 text-sm font-semibold text-mute">
          {NAV.map((id) => (
            <li key={id}>
              <a href={`#${id}`} className="hover:text-sea">{t.nav[id]}</a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="ml-auto text-sm font-bold md:ml-0 [&_a]:inline-flex [&_a]:min-h-11 [&_a]:min-w-11 [&_a]:items-center [&_a]:justify-center [&_a]:rounded-full [&_a]:text-sea [&_a:hover]:bg-foam [&_p]:flex [&_p]:items-center [&_span]:px-2 [&_span]:text-mute">
        <LangLinks locale={locale} label={t.footer.language} base="/b" />
      </div>
      <a href={SHOP.phoneHref} className="hidden min-h-11 items-center gap-2 rounded-full bg-sea px-5 text-sm font-bold text-white hover:bg-[#0f4c85] md:inline-flex">
        <Phone aria-hidden="true" className="size-4" />
        {t.visit.call}
      </a>
    </header>
  )
}
