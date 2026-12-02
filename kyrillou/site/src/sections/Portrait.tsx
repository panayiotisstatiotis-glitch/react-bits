import { ASSETS } from '../content/assets.ts'
import type { FrameId } from '../content/frames.ts'
import type { Locale } from '../i18n/index.ts'

const srcSet = (src: string) => [480, 960, 1600].map((w) => `${src.replace('-960.', `-${w}.`)} ${w}w`).join(', ')

/** A frame's portrait: AVIF with WebP fallback, sized (4:5) so nothing shifts while it loads. */
export default function Portrait({ id, locale, sizes, eager = false }: { id: FrameId; locale: Locale; sizes: string; eager?: boolean }) {
  const p = ASSETS[id].portrait
  return (
    <picture>
      <source type="image/avif" srcSet={srcSet(p.avif)} sizes={sizes} />
      <img src={p.webp} srcSet={srcSet(p.webp)} sizes={sizes} width={960} height={1200} alt={p.alt[locale]} loading={eager ? undefined : 'lazy'} decoding="async" />
    </picture>
  )
}
