'use client'
import { useEffect, useRef } from 'react'
import { AMBIENT_VIDEO } from '../content/assets.ts'
import { MOTION_EVENT, motionPaused } from './motion.ts'

/**
 * The optometrist backdrop: a silent loop in soft focus that plays only while it is on screen, on
 * the high tier, with motion allowed and not paused (MotionToggle). Otherwise (low tier, reduced
 * motion, no JS) it stays the poster, and with preload="none" nothing else is fetched.
 */
export default function AmbientVideo() {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const video = ref.current!
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let observers: IntersectionObserver[] = []
    let off: (() => void) | undefined
    let gone = false
    // The tier lives with the scroll engine; a lazy import shares SceneLoader's chunk instead of adding three.js here.
    import('./journey.ts').then(({ journey }) => {
      if (gone) return
      video.muted = true // autoplay policy: muted playback needs no gesture
      const near = new IntersectionObserver(([e]) => {
        if (e.isIntersecting && journey.tier === 'high') video.preload = 'auto'
      }, { rootMargin: '100% 0px' })
      let visible = false
      const sync = () => {
        if (visible && journey.tier === 'high' && !motionPaused()) video.play().catch(() => {})
        else video.pause()
      }
      const seen = new IntersectionObserver(([e]) => ((visible = e.isIntersecting), sync()))
      near.observe(video)
      seen.observe(video)
      observers = [near, seen]
      window.addEventListener(MOTION_EVENT, sync)
      off = () => window.removeEventListener(MOTION_EVENT, sync)
    })
    return () => {
      gone = true
      observers.forEach((o) => o.disconnect())
      off?.()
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
