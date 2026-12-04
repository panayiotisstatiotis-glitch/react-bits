import { STAR } from '../sections/Reviews.tsx'
import { cn } from '../lib/utils.ts'

/** Five stars (site A's star), a picture of the rating the text beside it states. Sized by font-size. */
export default function Stars({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 24" aria-hidden="true" className={cn('h-[1em] w-[5em] shrink-0 fill-accent', className)}>
      {[0, 24, 48, 72, 96].map((x) => <path key={x} d={STAR} transform={`translate(${x})`} />)}
    </svg>
  )
}
