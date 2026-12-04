import { Star } from 'lucide-react'

/** Five stars, a picture of the rating the text beside it states. */
export default function Stars({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex gap-0.5 text-sun ${className ?? ''}`}>
      {[0, 1, 2, 3, 4].map((i) => <Star key={i} className="size-[1em] fill-current" strokeWidth={0} />)}
    </span>
  )
}
