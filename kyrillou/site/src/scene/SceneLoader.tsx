'use client'
import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'

const Experience = dynamic(() => import('./Experience.tsx'), { ssr: false })

/** Starts the scroll engine and mounts the canvas after first paint, so the h1 stays the LCP. */
export default function SceneLoader() {
  const [mount, setMount] = useState(false)
  useEffect(() => {
    let stop: (() => void) | undefined
    let gone = false
    import('./journey.ts').then((j) => {
      if (gone) return
      stop = j.startJourney()
      // Reduced motion: no canvas, sections just crossfade.
      if (!j.journey.reduced) requestAnimationFrame(() => setMount(true))
    })
    return () => ((gone = true), stop?.())
  }, [])
  return mount ? <Experience /> : null
}
