import * as THREE from 'three'
import { Canvas } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { journey } from './journey.ts'
import { RoomEnvironment, StudioLight } from './lights.tsx'
import SpinViewer from './SpinViewer.tsx'
import { Boundary, hasWebGL } from './webgl.tsx'

/**
 * Reduced motion: no journey canvas (no camera flight), but the 360° viewer still turns under the
 * user's hand (spec §5). It gets a small canvas of its own inside the stage, mounted once the stage
 * is near and rendered only on demand: drag and arrow keys turn it, nothing coasts or idles.
 * html.has-viewer shows the viewer's controls; without WebGL the stage keeps its portrait.
 */
export default function ViewerCanvas() {
  const [stage, setStage] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const el = document.querySelector<HTMLElement>('#view-360 .stage')
    if (!el || !hasWebGL()) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) (io.disconnect(), setStage(el))
    }, { rootMargin: '50% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    if (stage) return () => document.documentElement.classList.remove('has-viewer')
  }, [stage])
  if (!stage) return null
  return createPortal(
    <Boundary onError={() => setStage(null)}>
      <Canvas
        aria-hidden="true"
        frameloop="demand"
        dpr={[1, 2]}
        camera={{ fov: 30, near: 0.01, far: 60, position: [0, 0, 5] }}
        onCreated={({ gl }) => {
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.05
          gl.domElement.addEventListener('webglcontextlost', () => setStage(null))
          document.documentElement.classList.add('has-viewer')
        }}
      >
        <RoomEnvironment />
        <StudioLight always />
        <SpinViewer low={journey.tier === 'low'} local coast={false} />
      </Canvas>
    </Boundary>,
    stage,
  )
}
