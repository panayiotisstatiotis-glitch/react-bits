'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import * as THREE from 'three'
import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import OpeningScene from './OpeningScene.tsx'
import CollectionsScene from './CollectionsScene.tsx'
import MapScene from './MapScene.tsx'
import SpinViewer from './SpinViewer.tsx'
import { journey } from './journey.ts'
import { MapLight, RoomEnvironment, StudioLight, visitNear } from './lights.tsx'
import { preloadMap } from './mapAssets.ts'
import { declineTier, useTier } from './useTier.ts'
import { Boundary, hasWebGL } from './webgl.tsx'

const MAX_DT = 0.1

/**
 * Renders R3F from the shared gsap clock instead of its own rAF loop. Keep Lenis's tick (journey.ts)
 * registered before this one so the camera reads same-frame scroll. With frameloop="never" R3F takes
 * the timestamp as clock.elapsedTime and the useFrame delta, so it must be in seconds, like gsap's.
 */
function Clock() {
  const advance = useThree((s) => s.advance)
  useEffect(() => {
    // R3F's delta is timestamp - elapsed, so feeding it an own clock that never steps more than
    // MAX_DT keeps the first frame (t = time since gsap started) and tab-return gaps from jumping.
    let now = 0
    let last = gsap.ticker.time
    const tick = (t: number) => {
      now += Math.min(t - last, MAX_DT)
      last = t
      journey.frame++
      advance(now)
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [advance])
  return null
}

/** Mounts its scene only while `when()` holds, checked every frame (journey state never lives in React). */
function Mount({ when, children }: { when: () => boolean; children: ReactNode }) {
  const [on, setOn] = useState(when)
  useFrame(() => {
    const next = when()
    if (next !== on) setOn(next)
  })
  return on ? children : null
}

const s = journey.sections
let aimed = false

export default function Experience() {
  const tier = useTier()
  const [failed, setFailed] = useState(() => !hasWebGL())
  const low = tier === 'low'
  // Fetch and build the map while the browser is idle, long before Find us arrives.
  useEffect(() => preloadMap(low), [low])
  // Tall journey heights apply only while the canvas journey really runs (CSS keys off this class).
  useEffect(() => {
    if (failed) return
    const root = document.documentElement
    root.classList.add('has-journey')
    // The class changes the layout: re-measure now (this also drops the cached boxes in rects.ts) and once the fonts have swapped in.
    ScrollTrigger.refresh()
    let live = true
    document.fonts?.ready.then(() => live && ScrollTrigger.refresh())
    // The tall journey heights (and late images) move a #hash target after the browser placed it: keep
    // aiming at it until the reader scrolls themselves, or for 4 s. #visit lands on its destination (scroll-margin).
    let stop = () => {}
    if (!aimed && location.hash) {
      aimed = true
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)))
      if (el) {
        const aim = () => el.scrollIntoView({ behavior: 'instant' })
        const ro = new ResizeObserver(aim)
        ro.observe(document.querySelector('main')!)
        const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const
        const timer = setTimeout(() => stop(), 4000)
        stop = () => (ro.disconnect(), clearTimeout(timer), events.forEach((e) => removeEventListener(e, stop)))
        events.forEach((e) => addEventListener(e, stop, { passive: true }))
        aim()
      }
    }
    return () => {
      live = false
      stop()
      root.classList.remove('has-journey')
      ScrollTrigger.refresh()
    }
  }, [failed])
  return (
    <>
      <div className="canvas" aria-hidden="true">
        {failed ? (
          // The still lives inside #top (a fixed child of its clipped box), so it never sits behind later sections.
          createPortal(<img className="still" src="/stills/opening.webp" alt="" width={1600} height={1000} />, document.getElementById('top')!)
        ) : (
          <Boundary onError={() => setFailed(true)}>
            <Canvas
              frameloop="never"
              dpr={low ? [1, 1.5] : [1, 2]}
              shadows={!low}
              gl={{ antialias: !low }}
              camera={{ fov: 30, near: 0.01, far: 60, position: [0, 0, 3.4] }}
              onCreated={({ gl }) => {
                gl.toneMapping = THREE.ACESFilmicToneMapping
                gl.toneMappingExposure = 1.05
                gl.domElement.addEventListener('webglcontextlost', () => setFailed(true))
              }}
            >
              <color attach="background" args={['#0e0c0a']} />
              <PerformanceMonitor onDecline={declineTier} />
              <RoomEnvironment />
              <StudioLight />
              <MapLight low={low} />
              {/* The opening until the Collections stage pins (its veil covers the hand-over); each later scene a little before it is on screen, so its frame has loaded. */}
              <Mount when={() => s.top.active || s.collections.progress === 0}>
                <OpeningScene low={low} />
              </Mount>
              <Mount when={() => s.collections.active || (s.top.progress > 0.7 && s.collections.progress === 0)}>
                <CollectionsScene low={low} />
              </Mount>
              <Mount when={() => s['view-360'].active || s.collections.progress > 0.97}>
                <SpinViewer low={low} />
              </Mount>
              {/* Find us: from a screen before the section arrives until its bottom has left. */}
              <Mount when={visitNear}>
                <MapScene low={low} />
              </Mount>
              <Clock />
            </Canvas>
          </Boundary>
        )}
      </div>
      {!failed && <div className="flood" aria-hidden="true" />}
      <div className="grain" aria-hidden="true" />
    </>
  )
}
