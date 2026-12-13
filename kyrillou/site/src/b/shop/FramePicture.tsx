import type { FramePhoto } from '../../content/frames.ts'

const set = (slug: string, p: FramePhoto, ext: string) => p.widths.map((w) => `/photos/frames/${slug}/${p.name}-${w}.${ext} ${w}w`).join(', ')

type Props = {
  slug: string
  photo: FramePhoto
  alt: string
  sizes: string
  /** 'high': the first thing to load; 'low': loads right away but after it; unset: loads as it nears the screen. */
  priority?: 'high' | 'low'
  className?: string
}

/** A product photo as AVIF with a WebP fallback, at the widths the export made; width and height reserve its space (no layout shift). */
export default function FramePicture({ slug, photo, alt, sizes, priority, className }: Props) {
  return (
    <picture>
      <source type="image/avif" srcSet={set(slug, photo, 'avif')} sizes={sizes} />
      <img
        src={`/photos/frames/${slug}/${photo.name}-${photo.widths.at(-1)}.webp`}
        srcSet={set(slug, photo, 'webp')}
        sizes={sizes}
        width={photo.w}
        height={photo.h}
        alt={alt}
        loading={priority ? undefined : 'lazy'}
        decoding={priority === 'high' ? undefined : 'async'}
        fetchPriority={priority}
        className={className}
      />
    </picture>
  )
}
