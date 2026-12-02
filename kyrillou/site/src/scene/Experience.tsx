'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import * as THREE from 'three'
import { useEffect, useState, type ReactNode } from 'react'
import OpeningScene from './OpeningScene.tsx'
import CollectionsScene from './CollectionsScene.tsx'
import SpinViewer from './SpinViewer.tsx'
import { journey } from './journey.ts'
import { RoomEnvironment, StudioLight } from './lights.tsx'
import { declineTier, useTier } from './useTier.ts'
import { Boundary, hasWebGL } from './webgl.tsx'

/**
 * Renders R3F from the shared gsap clock instead of its own rAF loop. Keep Lenis's tick (journey.ts)
 * registered before this one so the camera reads same-frame scroll. With frameloop="never" R3F takes
 * the timestamp as clock.elapsedTime and the useFrame delta, so it must be in seconds, like gsap's.
 */
function Clock() {
  const advance = useThree((s) => s.advance)
  useEffect(() => {
    const tick = (t: number) => (journey.frame++, advance(t))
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

export default function Experience() {
  const tier = useTier()
  const [failed, setFailed] = useState(() => !hasWebGL())
  const low = tier === 'low'
  // Tall journey heights apply only while the canvas journey really runs (CSS keys off this class).
  useEffect(() => {
    if (failed) return
    const root = document.documentElement
    root.classList.add('has-journey')
    ScrollTrigger.refresh()
    return () => {
      root.classList.remove('has-journey')
      ScrollTrigger.refresh()
    }
  }, [failed])
  return (
    <>
      <div className="canvas" aria-hidden="true">
        {failed ? (
          <img className="still" src="/stills/opening.webp" alt="" width={1600} height={1000} />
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
