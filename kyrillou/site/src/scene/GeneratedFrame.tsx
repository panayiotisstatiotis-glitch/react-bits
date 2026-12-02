import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import { ASSETS } from '../content/assets.ts'
import type { FrameId } from '../content/frames.ts'
import { lensMaterial } from './Glasses.tsx'

const WHITE = new THREE.Color('#ffffff')
const users = new Map<string, number>()

/**
 * Called when an instance unmounts. Once a model has no users left, frees its GPU memory and drops
 * it from the loader cache, so only the frames on screen (and the next one) stay resident; scrolling
 * back loads it again. Deferred a tick, so a remount in the same commit keeps it.
 */
function release(url: string, scene: THREE.Object3D) {
  users.set(url, (users.get(url) ?? 1) - 1)
  setTimeout(() => {
    if (users.get(url)) return
    users.delete(url)
    scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.geometry.dispose()
      for (const m of [o.material].flat() as THREE.Material[]) {
        for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose()
        m.dispose()
      }
    })
    useGLTF.clear(url)
  })
}

/**
 * A generated frame (front +z, 1.4 units wide, centred). scripts/optimize-assets.mjs splits the
 * model into the frame mesh and a clean rebuilt "lens" mesh; this gives the latter real glass.
 * Tinted lenses (sunglasses) keep their baked vertex colours.
 *
 * Trade-off for Task 8: clear glass is transmission on the high tier (refracts the scene, needs the
 * scene behind it). Tinted glass is alpha-blended on both tiers, because transmission would multiply
 * the already dark lens colour and go black; it is drawn after the opaque frame, never writes depth
 * (so it cannot hide the frame or the far temples) and relies on renderOrder 2 to sort after the
 * frame. Two transparent frames in one view would need their own ordering.
 *
 * Materials are per instance (disposed with it), so `tint` never leaks into another view of the
 * same model. `tint` multiplies the frame's baked texture; lenses are never tinted.
 */
export function GeneratedFrame({ id, low, tint, visible = true }: { id: FrameId; low: boolean; tint?: THREE.Color; visible?: boolean }) {
  const a = ASSETS[id]
  const url = low ? a.modelLow : a.model
  const { scene } = useGLTF(url, false, true)
  const { root, own, body } = useMemo(() => {
    const group = scene.clone(true)
    const tinted = a.lens === 'tinted'
    const own: THREE.Material[] = []
    const body: THREE.MeshStandardMaterial[] = []
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      if (o.name !== 'lens') {
        const m = (o.material as THREE.MeshStandardMaterial).clone()
        o.material = m
        own.push(m)
        body.push(m)
        return
      }
      const glass = lensMaterial(low || tinted ? 'clear' : 'glass')
      glass.side = THREE.DoubleSide
      if (tinted) {
        glass.vertexColors = true
        glass.transparent = true
        glass.opacity = 0.74
        glass.depthWrite = false
      }
      o.material = glass
      o.renderOrder = 2
      own.push(glass)
    })
    return { root: group, own, body }
  }, [scene, a.lens, low])
  useEffect(() => {
    users.set(url, (users.get(url) ?? 0) + 1)
    return () => release(url, scene)
  }, [url, scene])
  useEffect(() => () => own.forEach((m) => m.dispose()), [own])
  useEffect(() => body.forEach((m) => m.color.copy(tint ?? WHITE)), [body, tint])
  return <primitive object={root} visible={visible} />
}
