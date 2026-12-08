import en from './en.ts'
import el from './el.ts'
import ru from './ru.ts'

export type Locale = 'en' | 'el' | 'ru'
export const locales: Locale[] = ['en', 'el', 'ru']
/** lang for Latin-script text (names, brands) inside a Greek or Russian page. */
export const enLang = (locale: Locale) => (locale === 'en' ? undefined : 'en')
export type Dict = typeof en

const dicts: Record<Locale, Dict> = { en, el, ru }
export const getDict = (locale: Locale): Dict => dicts[locale]
