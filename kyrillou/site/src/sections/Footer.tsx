import { SHOP } from '../lib/shop.ts'
import { locales, type Dict, type Locale } from '../i18n/index.ts'
import { HoursRows } from './Hours.tsx'

const LABEL: Record<Locale, string> = { en: 'EN', el: 'ΕΛ' }

export default function Footer({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <footer id="footer" className="footer">
      <p className="brand-mark">{SHOP.name}</p>
      <table className="hours compact"><tbody><HoursRows t={t} short /></tbody></table>
      <p><a href={SHOP.phoneHref}>{SHOP.phone}</a></p>
      <p className="socials">
        <a href={SHOP.instagram}>Instagram</a>
        <a href={SHOP.tiktok}>{t.footer.tiktok}</a>
        <a href={SHOP.facebook}>{t.footer.facebook}</a>
      </p>
      <nav className="lang" aria-label={t.footer.language}>
        {locales.map((l) =>
          l === locale ? (
            <span key={l} aria-current="true">{LABEL[l]}</span>
          ) : (
            <a key={l} href={`/${l}/#footer`} lang={l} hrefLang={l}>{LABEL[l]}</a>
          ),
        )}
      </nav>
    </footer>
  )
}
