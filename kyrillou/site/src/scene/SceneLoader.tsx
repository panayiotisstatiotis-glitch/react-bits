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
    const painted = new Promise<void>((done) => {
      const idle = () => ('requestIdleCallback' in window ? requestIdleCallback(() => done(), { timeout: 1500 }) : setTimeout(done, 200))
      if (performance.getEntriesByName('first-contentful-paint').length) idle()
      else new PerformanceObserver((l, o) => (o.disconnect(), idle())).observe({ type: 'paint', buffered: true })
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
