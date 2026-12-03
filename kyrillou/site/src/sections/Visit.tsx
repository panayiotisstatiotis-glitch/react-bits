import { SHOP } from '../lib/shop.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import OpenNow from './OpenNow.tsx'
import { HoursRows } from './Hours.tsx'

export default function Visit({ t, locale }: { t: Dict; locale: Locale }) {
  const latin = `${SHOP.street}, ${SHOP.city} ${SHOP.postcode}, ${SHOP.country}`
  return (
    <section id="visit" className="section visit" aria-labelledby="visit-h">
      <div className="panel">
        <p className="label">{t.nav.visit}</p>
        <h2 id="visit-h" className="title">{t.visit.title}</h2>
        <address>
          {locale === 'el' ? (
            <>
              <span className="street">Νικοδήμου Μυλωνά 24–28, Πάφος 8046, Κύπρος</span>
              <span className="latin" lang="en">{latin}</span>
            </>
          ) : (
            <span className="street">{latin}</span>
          )}
        </address>
        <OpenNow strings={t.openNow} days={t.days} />
        <table className="hours">
          <caption className="sr-only">{t.visit.hours}</caption>
          <tbody><HoursRows t={t} /></tbody>
        </table>
        <p className="actions">
          <a className="btn btn-fill" data-directions href={SHOP.googleDirections} lang={enLang(locale)}>{t.visit.google}</a>
          <a className="btn" data-directions href={SHOP.appleDirections} lang={enLang(locale)}>{t.visit.apple}</a>
          <a className="btn" href={SHOP.phoneHref}>{t.visit.call}: {SHOP.phone}</a>
          <a className="btn" href={SHOP.instagram} lang={enLang(locale)}>{t.visit.instagram}</a>
        </p>
      </div>
      <div className="map">
        <iframe
          src={SHOP.mapEmbed(locale)}
          title={t.visit.mapTitle}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </section>
  )
}
