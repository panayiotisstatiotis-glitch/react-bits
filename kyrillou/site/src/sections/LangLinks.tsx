import { locales, type Locale } from '../i18n/index.ts'

const LABEL: Record<Locale, string> = { en: 'EN', el: 'ΕΛ', ru: 'RU' }

/** EN / ΕΛ / RU switch. `hash` keeps the visitor where they were (the footer links back to the footer); `base` keeps the footer version on its own pages. */
export default function LangLinks({ locale, label, hash = '', base = '' }: { locale: Locale; label: string; hash?: string; base?: string }) {
  return (
    <p className="lang" role="group" aria-label={label}>
      {locales.map((l) =>
        l === locale ? (
          <span key={l} aria-current="true">{LABEL[l]}</span>
        ) : (
          <a key={l} href={`${base}/${l}/${hash}`} lang={l} hrefLang={l}>{LABEL[l]}</a>
        ),
      )}
    </p>
  )
}
