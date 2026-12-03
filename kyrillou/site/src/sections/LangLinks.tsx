import { locales, type Locale } from '../i18n/index.ts'

const LABEL: Record<Locale, string> = { en: 'EN', el: 'ΕΛ' }

/** EN / ΕΛ switch. `hash` keeps the visitor where they were (the footer links back to the footer). */
export default function LangLinks({ locale, label, hash = '' }: { locale: Locale; label: string; hash?: string }) {
  return (
    <p className="lang" role="group" aria-label={label}>
      {locales.map((l) =>
        l === locale ? (
          <span key={l} aria-current="true">{LABEL[l]}</span>
        ) : (
          <a key={l} href={`/${l}/${hash}`} lang={l} hrefLang={l}>{LABEL[l]}</a>
        ),
      )}
    </p>
  )
}
