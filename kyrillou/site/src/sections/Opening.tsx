import { Fragment, type CSSProperties } from 'react'
import { SHOP } from '../lib/shop.ts'
import { CLIP, photo } from '../content/photos.ts'
import { enLang, type Dict, type Locale } from '../i18n/index.ts'
import Clip from './Clip.tsx'
import OpenNow from './OpenNow.tsx'
import Photo from './Photo.tsx'
import Veil from './Prelude.tsx'

// The strip reads as a walk through the shop, front door first.
const STRIP = ['shopfront', CLIP.id, 'best-seller-wall', 'optical-columns', 'kids-sunglasses', 'prada-shelves', 'ferragamo-cubes', 'red-unit-sunglasses', 'optical-red-unit', 'mirror-lens-column']
// Focus travels left to right and speeds up as it goes (the frames past the screen edge settle together).
const DELAYS = [0, 90, 170, 240, 300, 350, 390, 420, 440, 450]

/** Each word comes into focus in turn (see .word in site.css). */
function Words({ text }: { text: string }) {
  const words = text.split(' ')
  return words.map((w, i) => (
    <Fragment key={i}>
      <span className="word" style={{ '--i': i } as CSSProperties}>{w}</span>
      {i < words.length - 1 && ' '}
    </Fragment>
  ))
}

export default function Opening({ t, locale }: { t: Dict; locale: Locale }) {
  return (
    // The wrapper gives the prelude its scroll distance (site.css, "Prelude").
    <div className="prelude">
      <section id="top" className="hero sheet" aria-labelledby="top-h">
        <div className="strip">
          {STRIP.map((id, i) => {
            const style = { '--d': `${DELAYS[i]}ms` } as CSSProperties
            return id === CLIP.id ? (
              <Clip key={id} pause={t.hero.pause} play={t.hero.play} style={style} />
            ) : (
              <Photo key={id} className="frame focus" photo={photo(id)} locale={locale} sizes="(min-width: 48rem) 20rem, 40vw" priority={i === 0} style={style} />
            )
          })}
          <Veil cue={t.hero.scroll} lang={enLang(locale)} />
        </div>
        <div className="hero-body">
          <p className="label">{t.hero.label}</p>
          <h1 id="top-h" className="display"><Words text={t.tagline} /></h1>
          <div className="hero-info">
            <div>
              <OpenNow strings={t.openNow} days={t.days} />
              <address>{t.hero.address}</address>
            </div>
            <a className="btn btn-fill" data-directions href={SHOP.googleDirections}>{t.hero.directions}</a>
          </div>
        </div>
      </section>
    </div>
  )
}
