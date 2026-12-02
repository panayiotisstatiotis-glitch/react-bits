import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { useDeferredValue, useEffect, useMemo } from 'react'
import { ASSETS } from '../content/assets.ts'
import type { FrameId } from '../content/frames.ts'
import { lensMaterial } from './Glasses.tsx'

const users = new Map<string, number>()

/** Colourway: desaturate the baked colour, keep its light and dark pattern, take the swatch's colour. After the metalness map, so metal (rivets, hinges) keeps its own. */
const TINT = /* glsl */ `#include <metalnessmap_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, uTint * dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)), uTintMix * (1.0 - metalnessFactor));`

/**
 * Called when an instance unmounts. Once a model has no users left, frees its GPU memory and drops
 * it from the loader cache, so only the mounted frames (CollectionsScene keeps the previous, current
 * and next) stay resident. Deferred a tick, so a remount in the same commit keeps it.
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
 * same model. `tint` (see TINT) recolours the frame for a colourway; without it the baked texture
 * shows as generated. Lenses are never tinted.
 */
export function GeneratedFrame({ id, low, tint, visible = true }: { id: FrameId; low: boolean; tint?: THREE.Color; visible?: boolean }) {
  const a = ASSETS[id]
  // A tier change re-renders in the background; while the new model loads (suspends) the current one stays on screen.
  const shownLow = useDeferredValue(low)
  const url = shownLow ? a.modelLow : a.model
  const { scene } = useGLTF(url, false, true)
  const invalidate = useThree((s) => s.invalidate)
  const { root, own, body } = useMemo(() => {
    const group = scene.clone(true)
    const tinted = a.lens === 'tinted'
    const own: THREE.Material[] = []
    const body: THREE.MeshStandardMaterial[] = []
    group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      if (o.name !== 'lens') {
        const m = (o.material as THREE.MeshStandardMaterial).clone()
        const uniforms = { uTint: { value: new THREE.Color() }, uTintMix: { value: 0 } }
        m.onBeforeCompile = (shader) => {
          Object.assign(shader.uniforms, uniforms)
          shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform vec3 uTint;\nuniform float uTintMix;')
            .replace('#include <metalnessmap_fragment>', TINT)
        }
        m.userData.tint = uniforms
        o.material = m
        own.push(m)
        body.push(m)
        return
      }
      const glass = lensMaterial(shownLow || tinted ? 'clear' : 'glass')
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
  }, [scene, a.lens, shownLow])
  useEffect(() => {
    users.set(url, (users.get(url) ?? 0) + 1)
    return () => release(url, scene)
  }, [url, scene])
  useEffect(() => () => own.forEach((m) => m.dispose()), [own])
  useEffect(() => {
    for (const m of body) {
      const u = m.userData.tint
      u.uTintMix.value = tint ? 1 : 0
      if (tint) u.uTint.value.copy(tint)
    }
    invalidate() // the viewer's own canvas renders on demand
  }, [body, tint, invalidate])
  return <primitive object={root} visible={visible} />
}
