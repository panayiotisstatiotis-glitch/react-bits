import Photo from '../sections/Photo.tsx'
import type { Photo as PhotoData } from '../content/photos.ts'
import type { Locale } from '../i18n/index.ts'
import { cn } from '../lib/utils.ts'

type Props = { photo: PhotoData; locale: Locale; sizes: string; priority?: boolean; className?: string }

/** A real shop photo in an arch-topped frame, like a whitewashed doorway. Callers set its width (300px at most: the photos are 268px wide). */
export default function Arch({ photo, locale, sizes, priority, className }: Props) {
  return (
    <Photo
      photo={photo}
      locale={locale}
      sizes={sizes}
      priority={priority}
      className={cn('block aspect-[3/5] overflow-hidden rounded-t-full rounded-b-3xl bg-foam [&_img]:size-full [&_img]:object-cover', className)}
    />
  )
}
