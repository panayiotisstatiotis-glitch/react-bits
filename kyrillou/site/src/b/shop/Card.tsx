import { Glasses } from 'lucide-react'
import type { Frame } from '../../content/frames.ts'
import { enLang, type Dict, type Locale } from '../../i18n/index.ts'
import FramePicture from './FramePicture.tsx'
import { Off, Price } from './Price.tsx'
import { SoldOutBadge } from './Buy.tsx'
import { frameKey } from './key.ts'

/** A frame in its own gold-rimmed arch, like the shop's shelves: its first photo, or until that arrives, its name. */
export default function Card({ f, t, locale }: { f: Frame; t: Dict; locale: Locale }) {
  const latin = enLang(locale)
  const photo = f.photos[0]
  return (
    <a href={`/b/${locale}/shop/${f.slug}/`} className="group block">
      <div className="relative grid aspect-[4/5] place-items-center overflow-hidden rounded-t-[50%_40%] rounded-b-[14px] rim-gold transition-[filter,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:brightness-110 motion-safe:group-active:scale-[0.98]">
        {photo ? (
          // The card's text names the frame, so the photo needs no description of its own.
          <div className="absolute inset-0" style={{ backgroundColor: photo.bg }}>
            <FramePicture slug={f.slug} photo={photo} alt="" sizes="(min-width: 64rem) 250px, (min-width: 48rem) 30vw, 45vw" className="block size-full object-contain" />
          </div>
        ) : (
          <div aria-hidden="true" className="grid justify-items-center gap-1 p-4 text-center">
            <Glasses className="mb-1 size-7 text-taupe" strokeWidth={1.75} />
            <span lang={latin} className="text-xs font-bold text-accent">{f.brand}</span>
            <span lang={latin} className="text-[1.05rem] font-extrabold tracking-tight break-words">{f.model}</span>
            <span className="text-xs leading-snug text-taupe">{t.shop.photoSoon}</span>
          </div>
        )}
        {/* On a photo the badge sits like a sticker; without one it goes by the price, clear of "Photo coming soon". */}
        {photo && <Off f={f} className="absolute bottom-2.5 left-1/2 -translate-x-1/2 border border-accent/55 bg-obsidian text-accent" />}
      </div>
      <p lang={latin} className="mt-3.5 text-[0.8125rem] font-bold text-accent">{f.brand}</p>
      <h2 lang={latin} className="mt-0.5 font-extrabold leading-snug tracking-tight break-words text-pretty">
        {f.model}
        {f.name && <span className="font-semibold text-taupe"> {f.name}</span>}
      </h2>
      <p lang={f.colour ? latin : undefined} className="mt-1 line-clamp-2 text-sm leading-snug text-taupe">{f.colour || `${t.shop.colourCode} ${f.code}`}</p>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <Price f={f} t={t} locale={locale} />
        {!photo && <Off f={f} className="border border-accent/55 text-accent" />}
        <SoldOutBadge k={frameKey(f.brand, f.model, f.code)} label={t.shop.soldOut} />
      </p>
    </a>
  )
}
