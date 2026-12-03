import type { CSSProperties } from 'react'
import { photoSize, photoSrcSet, photoWidths, type Photo as PhotoData } from '../content/photos.ts'
import type { Locale } from '../i18n/index.ts'

type Props = {
  photo: PhotoData
  locale: Locale
  sizes: string
  /** The opening's photo: fetched first, never lazy. */
  priority?: boolean
  /** Wipes in and sharpens when it scrolls into view (Reveal.tsx). */
  reveal?: boolean
  className?: string
  style?: CSSProperties
}

/** A real shop photo as AVIF with a WebP fallback; width and height reserve its space (no layout shift). */
export default function Photo({ photo, locale, sizes, priority = false, reveal = false, className, style }: Props) {
  const { width, height } = photoSize(photo.crop)
  return (
    <picture className={className} style={style} data-reveal={reveal ? '' : undefined}>
      <source type="image/avif" srcSet={photoSrcSet(photo.id, photo.crop, 'avif')} sizes={sizes} />
      <img
        src={`/photos/${photo.id}-${photoWidths(photo.crop).at(-1)}.webp`}
        srcSet={photoSrcSet(photo.id, photo.crop, 'webp')}
        sizes={sizes}
        width={width}
        height={height}
        alt={photo.alt[locale]}
        loading={priority ? undefined : 'lazy'}
        decoding={priority ? undefined : 'async'}
        fetchPriority={priority ? 'high' : undefined}
      />
    </picture>
  )
}
