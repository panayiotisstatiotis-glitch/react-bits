'use client'
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Photo as PhotoData } from '../content/photos.ts'
import type { Locale } from '../i18n/index.ts'
import Photo from './Photo.tsx'

type Group = { id: string; name: string; photos: PhotoData[] }
type Labels = { viewer: string; prev: string; next: string; close: string }

const DRAG = 4 // px a mouse press travels before it becomes a drag (less is still a click)
const THROW = 300 // ms: a fling carries on for its release speed × THROW, then lands on the nearest photo
const LENS = 160 // px, the magnifier's diameter
const ZOOM = 2

/**
 * The displays as a strip: native scroll and snap (touch and trackpads get the platform's own swipe and
 * momentum), plus a mouse drag that flings and lands on a photo, arrow keys, the group links, a lens on
 * desktop and a lightbox. The lightbox is a native modal <dialog> whose photos sit on a snap track, so a
 * swipe follows the finger and springs back or moves on by itself.
 */
export default function Gallery({ groups, locale, labels, children }: { groups: Group[]; locale: Locale; labels: Labels; children: ReactNode }) {
  const strip = useRef<HTMLDivElement>(null)
  const lens = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const track = useRef<HTMLUListElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const [index, setIndex] = useState(0)
  const photos = groups.flatMap((g) => g.photos)

  useEffect(() => {
    const s = strip.current!
    const l = lens.current!
    const reduce = matchMedia('(prefers-reduced-motion: reduce)')
    const fine = matchMedia('(hover: hover) and (pointer: fine)')
    let press: { x: number; left: number } | null = null
    let dragging = false
    let dragged = false // the click that ends a drag must not open the lightbox
    let samples: { t: number; x: number }[] = []
    let raf = 0
    let lensSrc = ''

    const hideLens = () => l.removeAttribute('data-on')
    const stop = () => {
      cancelAnimationFrame(raf)
      s.removeAttribute('data-dragging')
    }
    // Leaves the hand at the release speed and slows to a stop exactly on a photo: no overshoot, no bounce.
    const settle = (v: number) => {
      const items = [...s.querySelectorAll('li')]
      const max = s.scrollWidth - s.clientWidth
      const from = s.scrollLeft
      const aim = from + v * THROW
      let to = 0
      for (const li of items) {
        const p = Math.min(li.offsetLeft - items[0].offsetLeft, max)
        if (Math.abs(p - aim) < Math.abs(to - aim)) to = p
      }
      const tau = v && (to - from) / v > 0 ? Math.min(Math.max((to - from) / v, 80), 400) : 100
      const t0 = performance.now()
      const step = (now: number) => {
        const rest = (to - from) * Math.exp(-(now - t0) / tau)
        if (Math.abs(rest) < 0.5) {
          s.scrollLeft = to
          return stop()
        }
        s.scrollLeft = to - rest
        raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }

    const down = (e: PointerEvent) => {
      stop()
      dragged = false
      if (e.pointerType !== 'mouse' || e.button !== 0) return
      press = { x: e.clientX, left: s.scrollLeft }
      samples = [{ t: e.timeStamp, x: e.clientX }]
    }
    const move = (e: PointerEvent) => {
      if (press && !(e.buttons & 1)) press = null // released outside the strip before it became a drag
      if (press) {
        if (!dragging) {
          if (Math.abs(e.clientX - press.x) < DRAG) return
          dragging = true
          s.setPointerCapture(e.pointerId)
          s.setAttribute('data-dragging', '') // snap off while the hand moves the strip
          hideLens()
        }
        s.scrollLeft = press.left - (e.clientX - press.x)
        samples.push({ t: e.timeStamp, x: e.clientX })
        while (e.timeStamp - samples[0].t > 100) samples.shift()
        return
      }
      const img = e.target instanceof HTMLImageElement ? e.target : null
      if (!img || e.pointerType !== 'mouse' || !fine.matches || reduce.matches) return hideLens()
      const r = img.getBoundingClientRect()
      const box = l.offsetParent!.getBoundingClientRect() // the section: a size container also holds fixed boxes, so the lens is absolute
      if (lensSrc !== img.currentSrc) {
        lensSrc = img.currentSrc
        l.style.backgroundImage = `url("${lensSrc}")`
      }
      l.style.backgroundSize = `${r.width * ZOOM}px ${r.height * ZOOM}px`
      l.style.backgroundPosition = `${LENS / 2 - (e.clientX - r.left) * ZOOM}px ${LENS / 2 - (e.clientY - r.top) * ZOOM}px`
      l.style.transform = `translate(${e.clientX - box.left - LENS / 2}px, ${e.clientY - box.top - LENS / 2}px)`
      l.setAttribute('data-on', '')
    }
    const up = (e: PointerEvent) => {
      if (!press) return
      press = null
      if (!dragging) return
      dragging = false
      dragged = true
      const a = samples[0]
      const b = samples.at(-1)!
      // Held still before letting go, or reduced motion: no fling, just the nearest photo.
      const v = reduce.matches || e.timeStamp - b.t > 50 || b.t === a.t ? 0 : (a.x - b.x) / (b.t - a.t)
      settle(v)
    }
    const click = (e: MouseEvent) => {
      if (!dragged) return
      dragged = false
      e.preventDefault()
      e.stopPropagation()
    }
    const noDrag = (e: DragEvent) => e.preventDefault()

    s.addEventListener('pointerdown', down)
    s.addEventListener('pointermove', move)
    s.addEventListener('pointerup', up)
    s.addEventListener('pointercancel', up)
    s.addEventListener('pointerleave', hideLens)
    s.addEventListener('click', click, true)
    s.addEventListener('dragstart', noDrag)
    s.addEventListener('wheel', stop, { passive: true })
    s.addEventListener('scroll', hideLens, { passive: true })
    addEventListener('scroll', hideLens, { passive: true })
    return () => {
      stop()
      s.removeEventListener('pointerdown', down)
      s.removeEventListener('pointermove', move)
      s.removeEventListener('pointerup', up)
      s.removeEventListener('pointercancel', up)
      s.removeEventListener('pointerleave', hideLens)
      s.removeEventListener('click', click, true)
      s.removeEventListener('dragstart', noDrag)
      s.removeEventListener('wheel', stop)
      s.removeEventListener('scroll', hideLens)
      removeEventListener('scroll', hideLens)
    }
  }, [])

  const shots = () => [...strip.current!.querySelectorAll<HTMLButtonElement>('.shot')]
  const go = (i: number) => track.current!.scrollTo({ left: i * track.current!.clientWidth }) // smooth or not: site.css
  const open = (i: number) => {
    lens.current!.removeAttribute('data-on')
    dialog.current!.showModal()
    track.current!.scrollTo({ left: i * track.current!.clientWidth, behavior: 'instant' })
    setIndex(i)
    closeButton.current!.focus()
  }
  const jump = (id: string) => {
    const s = strip.current!
    const first = s.querySelector<HTMLElement>('.group')!
    // Not CSS smooth scrolling on the strip: it would make the drag's scrollLeft writes lag behind the hand.
    const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
    s.scrollTo({ left: document.getElementById(`c-${id}`)!.offsetLeft - first.offsetLeft, behavior })
  }

  let n = 0
  return (
    <>
      <div className="head">
        {children}
        <p className="title jump">
          {groups.map((g, i) => (
            <Fragment key={g.id}>
              {i > 0 && <span aria-hidden="true">·</span>}
              <a href={`#c-${g.id}`} onClick={(e) => { e.preventDefault(); jump(g.id) }}>{g.name}</a>
            </Fragment>
          ))}
        </p>
      </div>
      <div
        ref={strip}
        className="gallery"
        // Left and right move between photos; focusing one scrolls it into view.
        onKeyDown={(e) => {
          if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
          const all = shots()
          const i = all.indexOf(document.activeElement as HTMLButtonElement)
          if (i < 0) return
          e.preventDefault()
          all[Math.min(Math.max(i + (e.key === 'ArrowRight' ? 1 : -1), 0), all.length - 1)].focus()
        }}
      >
        {groups.map((g) => (
          <div key={g.id} id={`c-${g.id}`} className="group">
            <h3 className="label">{g.name}</h3>
            <ul>
              {g.photos.map((p) => {
                const i = n++
                return (
                  <li key={p.id}>
                    <button type="button" className="shot" aria-haspopup="dialog" onClick={() => open(i)}>
                      <Photo photo={p} locale={locale} sizes="(min-width: 48rem) 15rem, 40vw" reveal />
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
      <div ref={lens} className="lens" aria-hidden="true" />
      <dialog
        ref={dialog}
        className="lightbox"
        aria-label={labels.viewer}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(index + 1)
          else if (e.key === 'ArrowLeft') go(index - 1)
        }}
        // Back in the strip, the photo last seen has focus and is in view.
        onClose={() => shots()[index]?.focus()}
        onClick={(e) => {
          if (!(e.target as Element).closest('img, button, p')) dialog.current!.close()
        }}
      >
        <ul ref={track} className="lb-track" onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {photos.map((p) => (
            <li key={p.id}>
              <Photo photo={p} locale={locale} sizes="(min-width: 48rem) 25rem, 100vw" />
            </li>
          ))}
        </ul>
        <div className="lb-bar">
          <button type="button" className="lb-btn" aria-label={labels.prev} aria-disabled={index === 0} onClick={() => go(index - 1)}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
          </button>
          <p className="lb-caption" aria-live="polite">
            <span>{index + 1} / {photos.length}</span> {photos[index].alt[locale]}
          </p>
          <button type="button" className="lb-btn" aria-label={labels.next} aria-disabled={index === photos.length - 1} onClick={() => go(index + 1)}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.5" /></svg>
          </button>
        </div>
        <button type="button" ref={closeButton} className="lb-btn lb-close" aria-label={labels.close} onClick={() => dialog.current!.close()}>
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.5" /></svg>
        </button>
      </dialog>
    </>
  )
}
