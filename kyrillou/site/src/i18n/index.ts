import en from './en.ts'
import el from './el.ts'

export type Locale = 'en' | 'el'
export const locales: Locale[] = ['en', 'el']
/** lang for Latin-script text (names, brands) inside a Greek page. */
export const enLang = (locale: Locale) => (locale === 'el' ? 'en' : undefined)
export type Dict = typeof en

const dicts: Record<Locale, Dict> = { en, el }
export const getDict = (locale: Locale): Dict => dicts[locale]
