import { SHOP } from '../lib/shop.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import LangLinks from './LangLinks.tsx'
import { HoursRows } from './Hours.tsx'

export default function Footer({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    <footer id="footer" className="footer" aria-labelledby="footer-h">
      <h2 id="footer-h" className="sr-only">{t.footer.title}</h2>
      <p className="brand-mark" lang={enLang(locale)}>{SHOP.name}</p>
      <table className="hours compact"><tbody><HoursRows t={t} short /></tbody></table>
      <p><a href={SHOP.phoneHref}>{SHOP.phone}</a></p>
      <p className="socials">
        <a href={SHOP.instagram} lang={enLang(locale)}>Instagram</a>
        <a href={SHOP.tiktok} lang={enLang(locale)}>{t.footer.tiktok}</a>
        <a href={SHOP.facebook} lang={enLang(locale)}>{t.footer.facebook}</a>
      </p>
      <LangLinks locale={locale} label={t.footer.language} hash="#footer" />
    </footer>
  )
}
