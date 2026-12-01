import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { easeOut } from './scroll.ts'

/**
 * The loading moment: lenses start fogged and clear like breath evaporating.
 * Rare, first-view only, so it gets a long ease-out (1.6 s) after a short beat.
 * Opacity-only, so it also runs under reduced motion.
 */
export function useFogClear(delay = 0.35, duration = 1.6) {
  const fog = useMemo<THREE.MeshBasicMaterial[]>(() => [], [])
  const start = useRef<number | null>(null)
  useFrame((state) => {
    if (start.current === null) start.current = state.clock.elapsedTime
    const t = Math.min(1, Math.max(0, (state.clock.elapsedTime - start.current - delay) / duration))
    const v = 1 - easeOut(t)
    for (const m of fog) m.opacity = 0.9 * v
  })
  return fog
}
