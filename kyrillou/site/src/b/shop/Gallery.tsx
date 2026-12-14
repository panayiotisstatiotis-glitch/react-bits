'use client'
import { useRef, useState, type KeyboardEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { FramePhoto } from '../../content/frames.ts'
import FramePicture from './FramePicture.tsx'

type Props = {
  slug: string
  photos: (FramePhoto & { alt: string })[]
  labels: { list: string; prev: string; next: string; photoOf: string }
}

const press = 'transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-safe:active:scale-[0.97]'
const arrow = `absolute top-1/2 hidden size-11 -translate-y-1/2 place-items-center rounded-full gloss text-bone pointer-fine:grid hover:text-accent aria-disabled:pointer-events-none aria-disabled:opacity-35 ${press}`

/**
 * The frame's photos on a native scroll track: a finger moves them 1:1 and the browser snaps to each one.
 * A mouse gets arrows; everyone gets thumbnails and the arrow keys. A single photo shows on its own.
 */
export default function Gallery({ slug, photos, labels }: Props) {
  const track = useRef<HTMLUListElement>(null)
  const want = useRef<number | null>(null) // where a button sent the track, while it is still on its way there
  const shown = useRef(0) // the photo in view as of the last scroll: a key can land before React redraws with it
  const [i, setI] = useState(0)
  const n = photos.length
  const from = () => want.current ?? shown.current

  const go = (to: number, instant = false) => {
    const t = track.current
    if (!t) return
    want.current = Math.max(0, Math.min(n - 1, to))
    // Keys jump (no motion on keyboard actions) and reduced motion means still; otherwise the browser's own
    // smooth scroll, the same path a swipe takes.
    const still = instant || matchMedia('(prefers-reduced-motion: reduce)').matches
    t.scrollTo({ left: want.current * t.clientWidth, behavior: still ? 'instant' : 'smooth' })
  }
  const onKey = (e: KeyboardEvent) => {
    const to = ({ ArrowLeft: from() - 1, ArrowRight: from() + 1, Home: 0, End: n - 1 } as Record<string, number | undefined>)[e.key]
    if (to === undefined || n < 2) return
    e.preventDefault()
    go(to, true)
  }
  const release = () => { want.current = null } // a finger, mouse or trackpad takes over

  return (
    <div onKeyDown={onKey}>
      <div className="relative aspect-[3/2] overflow-hidden rounded-[1.75rem] rim-gold">
        <ul
          ref={track}
          tabIndex={0}
          aria-label={labels.list}
          onScroll={(e) => {
            const at = e.currentTarget.scrollLeft / e.currentTarget.clientWidth
            shown.current = Math.round(at)
            setI(shown.current)
            if (want.current !== null && Math.abs(at - want.current) < 0.02) want.current = null
          }}
          onPointerDown={release}
          onWheel={release}
          className="flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent [&::-webkit-scrollbar]:hidden"
        >
          {photos.map((p, k) => (
            <li key={p.name} className="size-full shrink-0 snap-center snap-always" style={{ backgroundColor: p.bg }}>
              <FramePicture
                slug={slug}
                photo={p}
                alt={p.alt}
                sizes="(min-width: 72rem) 644px, (min-width: 56.25rem) 58vw, 100vw"
                priority={k === 0 ? 'high' : 'low'}
                className="block size-full object-contain"
              />
            </li>
          ))}
        </ul>
        {n > 1 && (
          <>
            <button type="button" aria-label={labels.prev} aria-disabled={i === 0} onClick={() => go(from() - 1)} className={`${arrow} left-3`}>
              <ChevronLeft aria-hidden="true" className="size-5" />
            </button>
            <button type="button" aria-label={labels.next} aria-disabled={i === n - 1} onClick={() => go(from() + 1)} className={`${arrow} right-3`}>
              <ChevronRight aria-hidden="true" className="size-5" />
            </button>
            <p aria-hidden="true" className="pointer-events-none absolute right-3 bottom-3 rounded-full bg-obsidian/75 px-2.5 py-1 text-xs font-bold tabular-nums text-bone">
              {i + 1} / {n}
            </p>
          </>
        )}
      </div>
      {n > 1 && (
        <>
          <p aria-live="polite" className="sr-only">{labels.photoOf.replace('{n}', String(i + 1)).replace('{total}', String(n))}</p>
          <ul className="mt-3 flex gap-2 overflow-x-auto overscroll-x-contain p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {photos.map((p, k) => (
              <li key={p.name} className="shrink-0">
                <button
                  type="button"
                  aria-label={p.alt}
                  aria-current={k === i}
                  onClick={() => go(k)}
                  style={{ backgroundColor: p.bg }}
                  className={`block aspect-[3/2] w-16 overflow-hidden rounded-xl opacity-70 ring-1 ring-accent/20 hover:opacity-100 aria-[current=true]:opacity-100 aria-[current=true]:ring-2 aria-[current=true]:ring-accent md:w-20 ${press}`}
                >
                  <FramePicture slug={slug} photo={p} alt="" sizes="80px" className="block size-full object-contain" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
