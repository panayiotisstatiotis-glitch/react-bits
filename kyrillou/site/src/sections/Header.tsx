import { SHOP } from '../lib/shop.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import LangLinks from './LangLinks.tsx'
import Menu from './Menu.tsx'
import OpenNow from './OpenNow.tsx'
import { HoursRows } from './Hours.tsx'

const NAV = ['collections', 'brands', 'optometrist', 'reviews', 'visit'] as const

export default function Header({ t, locale, base }: { t: Dict; locale: Locale; base?: string }) {
  const links = NAV.map((id) => ({ id, label: t.nav[id] }))
  const brand = <a className="brand" href="#top" lang={enLang(locale)}>{SHOP.name}</a>
  return (
    <header className="site-header">
      {brand}
      <nav className="nav" data-nav aria-label={t.nav.label}>
        <ul>{links.map((l) => <li key={l.id}><a href={`#${l.id}`}>{l.label}</a></li>)}</ul>
      </nav>
      <a className="call" href={SHOP.phoneHref}>
        {t.visit.call}<span className="call-num"> {SHOP.phone}</span>
      </a>
      <LangLinks locale={locale} label={t.footer.language} base={base} />
      <Menu links={links} navLabel={t.nav.label} menu={t.nav.menu} close={t.nav.close} brand={brand}>
        <a className="btn btn-fill" data-directions href={SHOP.googleDirections}>{t.hero.directions}</a>
        <a className="btn" href={SHOP.phoneHref}>{t.visit.call} {SHOP.phone}</a>
        <address>{t.hero.address}</address>
        <OpenNow strings={t.openNow} days={t.days} />
        <table className="hours compact">
          <caption className="sr-only">{t.visit.hours}</caption>
          <tbody><HoursRows t={t} short /></tbody>
        </table>
        <LangLinks locale={locale} label={t.footer.language} base={base} />
      </Menu>
    </header>
  )
}
