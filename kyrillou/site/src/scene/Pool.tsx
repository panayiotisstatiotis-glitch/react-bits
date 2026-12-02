import * as THREE from 'three'
import { forwardRef, useEffect, useMemo } from 'react'
import { poolTexture } from './textures.ts'

/**
 * A warm light pool far behind a frame: the room beyond, out of focus. Opaque, so transmission
 * lenses refract it and read as clear glass instead of going black. Its edge is the page colour.
 * The caller places and scales it each frame.
 */
export const Pool = forwardRef<THREE.Mesh>(function Pool(_, ref) {
  const map = useMemo(() => poolTexture('#33241a', '#0e0c0a'), [])
  useEffect(() => () => map.dispose(), [map])
  return (
    <mesh ref={ref} renderOrder={-1} visible={false}>
      <planeGeometry />
      <meshBasicMaterial map={map} toneMapped={false} depthWrite={false} />
    </mesh>
  )
})
