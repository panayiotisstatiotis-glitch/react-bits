import * as THREE from 'three'
import { useGLTF, useTexture } from '@react-three/drei'
import { useMemo } from 'react'
import { lensMaterial } from './Glasses.tsx'

/**
 * A generated frame. The model bakes its lenses into the frame mesh and texture, so the mesh is
 * drawn twice from one geometry: the frame where the lens mask is 0, real glass where it is 1.
 * The masks are written by scripts/optimize-assets.mjs and share the model's UVs.
 */
export function GeneratedFrame({ id, low }: { id: string; low: boolean }) {
  const { scene } = useGLTF(`/models/${id}${low ? '-low' : ''}.glb`, false, true)
  const [lensMask, frameMask] = useTexture([`/models/${id}-lens.webp`, `/models/${id}-frame.webp`])
  const root = useMemo(() => {
    for (const t of [lensMask, frameMask]) {
      t.flipY = false // glTF UV convention
      t.colorSpace = THREE.NoColorSpace
    }
    const glass = lensMaterial(low ? 'clear' : 'glass')
    glass.alphaMap = lensMask
    glass.alphaTest = 0.5
    glass.side = THREE.DoubleSide
    const group = scene.clone(true)
    const meshes: THREE.Mesh[] = []
    group.traverse((o) => o instanceof THREE.Mesh && meshes.push(o))
    for (const mesh of meshes) {
      const frame = (mesh.material as THREE.MeshStandardMaterial).clone()
      frame.alphaMap = frameMask
      frame.alphaTest = 0.5
      mesh.material = frame
      const lens = new THREE.Mesh(mesh.geometry, glass)
      lens.renderOrder = 2
      mesh.add(lens)
    }
    return group
  }, [scene, lensMask, frameMask, low])
  return <primitive object={root} />
}
