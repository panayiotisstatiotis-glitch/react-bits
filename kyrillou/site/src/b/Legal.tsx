import type { Metadata } from 'next'
import { LEGAL, LEGAL_UPDATED, type LegalBlock, type LegalKey } from '../content/legal/index.ts'
import { getDict, type Locale } from '../i18n/index.ts'
import { shopMetadata } from '../lib/meta.ts'
import { SHOP } from '../lib/shop.ts'
import Header from './Header.tsx'
import { btn } from './ui.ts'

const label = 'text-sm text-taupe sm:text-base'
export const legalLink = 'font-semibold text-accent underline decoration-accent/40 underline-offset-4 transition-colors duration-150 ease-out hover:decoration-accent'

export function legalMetadata(locale: Locale, page: LegalKey): Metadata {
  const doc = LEGAL[locale][page]
  return shopMetadata(locale, `${page}/`, `${doc.title} · ${SHOP.name}`, doc.description)
}

function Block({ b, locale }: { b: LegalBlock; locale: Locale }) {
  if (typeof b === 'string') return <p className="mt-3 leading-relaxed">{b}</p>
  if ('list' in b) return <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed marker:text-taupe">{b.list.map((x) => <li key={x}>{x}</li>)}</ul>
  if ('steps' in b) return <ol className="mt-3 list-decimal space-y-1.5 pl-5 leading-relaxed marker:font-bold marker:text-taupe">{b.steps.map((x) => <li key={x}>{x}</li>)}</ol>
  if ('form' in b) return <div className="mt-4 space-y-2.5 rounded-2xl border border-taupe/40 p-5 leading-relaxed [overflow-wrap:anywhere]">{b.form.map((x) => <p key={x}>{x}</p>)}</div>
  if ('to' in b) return <p className="mt-3"><a href={`/b/${locale}/${b.to}/`} className={legalLink}>{LEGAL[locale][b.to].title}</a></p>
  return <p className="mt-4"><a href={`/b/${locale}/withdraw/`} className={btn.secondary}>{LEGAL[locale].withdraw.link}</a></p>
}

/** One of site B's legal pages: its sections, then the shop's contact details, which the law asks for on each. */
export default function Legal({ locale, page }: { locale: Locale; page: LegalKey }) {
  const t = getDict(locale)
  const { ui, [page]: doc } = LEGAL[locale]
  const updated = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(LEGAL_UPDATED))
  return (
    <>
      <Header t={t} locale={locale} path={`${page}/`} />
      <main className="flex flex-col overflow-x-clip">
        <article aria-labelledby="b-legal" className="mx-auto w-full max-w-3xl px-5 pb-16 pt-12 md:px-6 md:pb-28 md:pt-20">
          <h1 id="b-legal" className="text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-tight text-balance">{doc.title}</h1>
          <p className="mt-5 text-lg leading-relaxed text-taupe">{doc.description}</p>
          {doc.sections.map((s) => (
            <section key={s.h} className="mt-10">
              <h2 className="text-xl font-extrabold tracking-tight text-balance">{s.h}</h2>
              {s.body.map((b, i) => <Block key={i} b={b} locale={locale} />)}
            </section>
          ))}
          <section id="legal-contact" aria-labelledby="b-legal-contact" className="mt-12 rounded-[1.75rem] gloss p-6 md:p-8">
            <h2 id="b-legal-contact" className="text-xl font-extrabold tracking-tight">{ui.contact}</h2>
            <p className="mt-3 font-bold">{SHOP.name}</p>
            <p className="mt-1 text-taupe">{ui.address}</p>
            {/* Phones: each label above its value (long Greek and Russian labels leave no room beside it); wider: two columns */}
            <dl className="mt-4 grid gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-baseline sm:gap-x-5 sm:gap-y-2">
              <div className="sm:contents">
                <dt className={label}>{ui.phone}</dt>
                <dd><a href={SHOP.phoneHref} className={legalLink}>{SHOP.phone}</a></dd>
              </div>
              {SHOP.email && (
                <div className="sm:contents">
                  <dt className={label}>{ui.email}</dt>
                  <dd>
                    <a href={`mailto:${SHOP.email}`} className={`${legalLink} [overflow-wrap:anywhere]`}>
                      {SHOP.email.split('@')[0]}<wbr />@{SHOP.email.split('@')[1]}
                    </a>
                  </dd>
                </div>
              )}
              <div className="sm:contents">
                <dt className={label}>{ui.vat}</dt>
                <dd className="font-semibold">{SHOP.vat}</dd>
              </div>
              <div className="sm:contents">
                <dt className={label}>{ui.registration}</dt>
                <dd className="font-semibold">{SHOP.registration}</dd>
              </div>
            </dl>
          </section>
          <p className="mt-8 text-sm text-taupe">{ui.updated.replace('{date}', updated)}</p>
        </article>
      </main>
    </>
  )
}
