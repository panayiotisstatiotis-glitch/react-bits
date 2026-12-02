'use client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import * as THREE from 'three'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import OpeningScene, { RoomEnvironment } from './OpeningScene.tsx'
import CollectionsScene from './CollectionsScene.tsx'
import SpinViewer from './SpinViewer.tsx'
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

/** Mounts its scene only while `when()` holds, checked every frame (journey state never lives in React). */
function Mount({ when, children }: { when: () => boolean; children: ReactNode }) {
  const [on, setOn] = useState(when)
  useFrame(() => {
    const next = when()
    if (next !== on) setOn(next)
  })
  return on ? children : null
}

/**
 * Warm key and cool rim (spec §4) for the collections and the 360° viewer; dark during the opening,
 * which has its own sun. Always mounted, so the light count (and with it every shader) stays the same
 * between scenes.
 */
function StudioLight() {
  const key = useRef<THREE.DirectionalLight>(null)
  const rim = useRef<THREE.DirectionalLight>(null)
  useFrame(() => {
    const on = journey.sections.top.active ? 0 : 1
    key.current!.intensity = 2.4 * on
    rim.current!.intensity = 1.6 * on
  })
  return (
    <>
      <directionalLight ref={key} position={[-2.5, 2.5, 3]} color="#ffd9b0" intensity={0} />
      <directionalLight ref={rim} position={[3, 1.5, -3]} color="#9fb3dc" intensity={0} />
    </>
  )
}

const s = journey.sections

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
