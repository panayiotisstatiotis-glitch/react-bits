import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer, Sparkles } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import { Glasses } from '../Glasses'
import { Stage, journey } from '../Stage'
import { causticTexture, plasterTexture, shutterTexture } from '../textures'
import { Bokeh } from './Darkroom'
import { useFogClear } from './useFogClear'

const WALL_Z = -0.85
const SUN = new THREE.Vector3(-2.2, 1.25, 2.8)

function Sun({ target }: { target: THREE.Object3D }) {
  const light = useRef<THREE.SpotLight>(null)
  const gobo = useMemo(shutterTexture, [])
  useEffect(() => {
    const l = light.current!
    l.target = target
    l.map = gobo
    l.shadow.mapSize.set(2048, 2048)
    l.shadow.bias = -0.0004
    l.shadow.normalBias = 0.02
    l.shadow.radius = 6
  }, [target, gobo])
  return (
    <spotLight
      ref={light}
      position={SUN.toArray()}
      color="#ffc98c"
      intensity={95}
      angle={0.4}
      penumbra={0.45}
      decay={2}
      distance={14}
      castShadow
    />
  )
}

function Scene() {
  const group = useRef<THREE.Group>(null)
  const caustics = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)]
  const fog = useFogClear()
  const target = useMemo(() => {
    const o = new THREE.Object3D()
    o.position.set(0.3, -0.15, WALL_Z)
    return o
  }, [])
  const tex = useMemo(() => ({ plaster: plasterTexture(), caustic: causticTexture() }), [])
  const wall = useRef<THREE.Mesh>(null)
  const v = useMemo(() => new THREE.Vector3(), [])


  useFrame((state) => {
    const g = group.current
    if (!g) return
    g.rotation.y = journey.pointerX * 0.1
    g.rotation.x = -journey.pointerY * 0.06
    g.position.y = journey.reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.5) * 0.01 * (1 - journey.dolly)
    g.visible = !journey.passed
    // Through the lens the room falls away and only warm, defocused light remains.
    if (wall.current) wall.current.visible = !journey.passed

    // Where sunlight through each lens lands on the wall: a bright, slightly prismatic patch.
    ;['lens-left', 'lens-right'].forEach((name, i) => {
      const m = caustics[i].current
      const lens = g.getObjectByName(name)
      if (!m || !lens) return
      lens.getWorldPosition(v)
      const k = (WALL_Z + 0.002 - SUN.z) / (v.z - SUN.z)
      m.position.set(SUN.x + (v.x - SUN.x) * k, SUN.y + (v.y - SUN.y) * k, WALL_Z + 0.002)
      m.visible = !journey.passed
    })
  })

  return (
    <>
      <color attach="background" args={['#0b0907']} />
      <hemisphereLight args={['#4a3a2c', '#0b0907', 0.35]} />
      <primitive object={target} />
      <Sun target={target} />
      <mesh ref={wall} position={[0, 0, WALL_Z]} receiveShadow>
        <planeGeometry args={[10, 7]} />
        <meshStandardMaterial color="#4a3a2d" map={tex.plaster} roughness={0.95} />
      </mesh>
      {caustics.map((ref, i) => (
        <mesh key={i} ref={ref} scale={[0.6, 0.48, 1]} rotation={[0, 0, -0.2]}>
          <planeGeometry />
          <meshBasicMaterial map={tex.caustic} transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" color="#ffcf96" intensity={3.5} position={SUN.toArray()} scale={[2, 2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#6b7da8" intensity={0.6} position={[4, 0, 2]} scale={[1, 4, 1]} target={[0, 0, 0]} />
      </Environment>
      <Glasses ref={group} lens="glass" fogMaterials={fog} shadows />
      <Sparkles
        count={70}
        scale={[2.6, 2.2, 2.2]}
        position={[-1.2, 1.1, 0.9]}
        size={1.6}
        speed={journey.reduced ? 0 : 0.18}
        opacity={0.55}
        noise={0.6}
        color="#ffd9a8"
      />
      <Bokeh colors={['#ffcf96', '#f2b46b', '#ffe6c2', '#c97a3a']} />
    </>
  )
}

export function PaphosLight() {
  return (
    <Stage
      name="C · Paphos light"
      className="concept-sun"
      flood
      shadows
      headline={
        <>
          See the difference.
          <span className="el" lang="el">Δες τη διαφορά.</span>
        </>
      }
      beyond={
        <div className="index">
          <p className="eyebrow">Collections</p>
          <ul>
            <li style={{ fontSize: 'clamp(2.4rem, 7vw, 5.5rem)' }}>Optical</li>
            <li style={{ fontSize: 'clamp(1.8rem, 5vw, 3.8rem)' }}>Sunglasses</li>
            <li style={{ fontSize: 'clamp(1.3rem, 3.4vw, 2.6rem)' }}>Kids</li>
          </ul>
          <p className="note">Next section · placeholder</p>
        </div>
      }
    >
      <Scene />
    </Stage>
  )
}
