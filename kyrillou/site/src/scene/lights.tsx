import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useRef } from 'react'
import { journey } from './journey.ts'

/** Where the late sun comes from (the opening's shutters); the room's light is built around it. */
export const SUN = new THREE.Vector3(-2.2, 1.25, 2.8)

/** The room's light as an environment map: the warm window and the cool rim. Shared by every scene. */
export function RoomEnvironment() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer form="rect" color="#ffcf96" intensity={3.5} position={SUN.toArray()} scale={[2, 2, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" color="#6b7da8" intensity={0.6} position={[4, 0, 2]} scale={[1, 4, 1]} target={[0, 0, 0]} />
    </Environment>
  )
}

/**
 * Warm key and cool rim (spec §4) for the collections and the 360° viewer; dark during the opening,
 * which has its own sun (`always` for the viewer's own canvas). Always mounted, so the light count
 * (and with it every shader) stays the same between scenes.
 */
export function StudioLight({ always = false }: { always?: boolean }) {
  const key = useRef<THREE.DirectionalLight>(null)
  const rim = useRef<THREE.DirectionalLight>(null)
  useFrame(() => {
    const on = always || (!journey.sections.top.active && !journey.sections.visit.active) ? 1 : 0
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
