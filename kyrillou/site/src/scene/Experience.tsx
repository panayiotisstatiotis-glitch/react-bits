'use client'
import { Canvas, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import gsap from 'gsap'
import { Component, useEffect, useState, type ReactNode } from 'react'
import { journey } from './journey.ts'
import { declineTier, useTier } from './useTier.ts'

/** Renders R3F from the shared gsap clock instead of its own rAF loop. */
function Clock() {
  const advance = useThree((s) => s.advance)
  useEffect(() => {
    const tick = (t: number) => (journey.frame++, advance(t * 1000))
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [advance])
  return null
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
              onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', () => setFailed(true))}
            >
              <color attach="background" args={['#0e0c0a']} />
              <PerformanceMonitor onDecline={declineTier} />
              <Clock />
            </Canvas>
          </Boundary>
        )}
      </div>
      <div className="grain" aria-hidden="true" />
    </>
  )
}
