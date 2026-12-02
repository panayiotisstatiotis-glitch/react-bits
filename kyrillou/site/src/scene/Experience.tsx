'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import * as THREE from 'three'
import { Component, useEffect, useState, type ReactNode } from 'react'
import OpeningScene from './OpeningScene.tsx'
import { journey } from './journey.ts'
import { declineTier, useTier } from './useTier.ts'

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

/** Mounts the opening while its journey, or the first fifth of Collections' (the window light handover), is on screen. */
function Gate({ low }: { low: boolean }) {
  const [on, setOn] = useState(true)
  useFrame(() => {
    const s = journey.sections
    const next = s.top.active || s.collections.progress < 0.2
    if (next !== on) setOn(next)
  })
  return on ? <OpeningScene low={low} /> : null
}

class Boundary extends Component<{ onError: () => void; children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') ?? c.getContext('webgl')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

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
              <Gate low={low} />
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
