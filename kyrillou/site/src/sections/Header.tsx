import { SHOP } from '../lib/shop.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import LangLinks from './LangLinks.tsx'
import Menu from './Menu.tsx'
import OpenNow from './OpenNow.tsx'

const NAV = ['collections', 'brands', 'optometrist', 'reviews', 'visit'] as const

export default function Header({ t, locale }: { t: Dict; locale: Locale }) {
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
      <LangLinks locale={locale} label={t.footer.language} />
      <Menu links={links} navLabel={t.nav.label} menu={t.nav.menu} close={t.nav.close} brand={brand}>
        <a className="btn btn-fill" href={SHOP.phoneHref}>{t.visit.call} {SHOP.phone}</a>
        <a className="btn" data-directions href={SHOP.googleDirections}>{t.hero.directions}</a>
        <address>{t.hero.address}</address>
        <OpenNow strings={t.openNow} days={t.days} />
        <LangLinks locale={locale} label={t.footer.language} />
      </Menu>
    </header>
  )
}
