'use client'
import { useEffect, useRef } from 'react'
import { AMBIENT_VIDEO } from '../content/assets.ts'

/**
 * The optometrist backdrop: a silent loop in soft focus that plays only while it is on screen, on
 * the high tier, with motion allowed. Otherwise (low tier, reduced motion, no JS) it stays the
 * poster, and with preload="none" nothing else is fetched.
 */
export default function AmbientVideo() {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current!
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let observers: IntersectionObserver[] = []
    let gone = false
    // The tier lives with the scroll engine; a lazy import shares SceneLoader's chunk instead of adding three.js here.
    import('./journey.ts').then(({ journey }) => {
      if (gone) return
      video.muted = true // autoplay policy: muted playback needs no gesture
      const near = new IntersectionObserver(([e]) => {
        if (e.isIntersecting && journey.tier === 'high') video.preload = 'auto'
      }, { rootMargin: '100% 0px' })
      const seen = new IntersectionObserver(([e]) => {
        if (e.isIntersecting && journey.tier === 'high') video.play().catch(() => {})
        else video.pause()
      })
      near.observe(video)
      seen.observe(video)
      observers = [near, seen]
    })
    return () => {
      gone = true
      observers.forEach((o) => o.disconnect())
      video.pause()
    }
  }, [])
  return (
    <video ref={ref} className="ambient" muted loop playsInline preload="none" poster={AMBIENT_VIDEO.poster} aria-hidden="true">
      <source src={AMBIENT_VIDEO.webm} type="video/webm" />
      <source src={AMBIENT_VIDEO.mp4} type="video/mp4" />
    </video>
  )
}
