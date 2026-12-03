'use client'
import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'

const Experience = dynamic(() => import('./Experience.tsx'), { ssr: false })
const ViewerCanvas = dynamic(() => import('./ViewerCanvas.tsx'), { ssr: false })

/** Starts the scroll engine and mounts the canvas after first paint, so the h1 stays the LCP. */
export default function SceneLoader() {
  const [mount, setMount] = useState<'journey' | 'viewer' | null>(null)
  useEffect(() => {
    let stop: (() => void) | undefined
    let gone = false
    // Hold the 3D/GSAP chunks until the headline has painted (it is the LCP), then until the browser is idle.
    // Never wait forever: no paint timing (old browsers), a tab opened in the background (FCP waits for it
    // to be shown) and a slow paint all fall through to a start after 3 s at the latest.
    const painted = new Promise<void>((done) => {
      const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(() => done(), { timeout: 1500 }) : setTimeout(done, 200))
      setTimeout(done, 3000)
      if (document.visibilityState === 'hidden') return done()
      if (performance.getEntriesByType?.('paint').some((e) => e.name === 'first-contentful-paint')) return idle()
      try {
        new PerformanceObserver((l, o) => (o.disconnect(), idle())).observe({ type: 'paint', buffered: true })
      } catch {} // unsupported entry type: the timeout above starts it
    })
    painted.then(() => (gone ? undefined : import('./journey.ts'))).then((j) => {
      if (!j || gone) return
      stop = j.startJourney()
      // Reduced motion: no journey canvas, sections just crossfade; only the 360° viewer gets a canvas.
      requestAnimationFrame(() => setMount(j.journey.reduced ? 'viewer' : 'journey'))
    })
    return () => ((gone = true), stop?.())
  }, [])
  return mount === 'journey' ? <Experience /> : mount === 'viewer' ? <ViewerCanvas /> : null
}
