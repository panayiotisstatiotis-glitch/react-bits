import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { useMemo } from 'react'
import { ASSETS } from '../content/assets.ts'
import type { FrameId } from '../content/frames.ts'
import { lensMaterial } from './Glasses.tsx'

/**
 * A generated frame (front +z, 1.4 units wide, centred). scripts/optimize-assets.mjs splits the
 * model into the frame mesh and a clean rebuilt "lens" mesh; this gives the latter real glass.
 * Tinted lenses (sunglasses) keep their baked vertex colours.
 */
export function GeneratedFrame({ id, low }: { id: FrameId; low: boolean }) {
  const a = ASSETS[id]
  const { scene } = useGLTF(low ? a.modelLow : a.model, false, true)
  const root = useMemo(() => {
    const group = scene.clone(true)
    const tinted = a.lens === 'tinted'
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.name !== 'lens') return
      const glass = lensMaterial(low || tinted ? 'clear' : 'glass')
      glass.side = THREE.DoubleSide
      if (tinted) {
        glass.vertexColors = true
        glass.opacity = 0.74
      }
      o.material = glass
      o.renderOrder = 2
    })
    return group
  }, [scene, a.lens, low])
  return <primitive object={root} />
}
