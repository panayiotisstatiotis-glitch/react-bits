import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useMemo, useRef } from 'react'
import { Glasses, LENS_X } from '../Glasses'
import { Stage, journey } from '../Stage'
import { discTexture, poolTexture, rng } from '../textures'
import { range } from '../scroll'
import { useFogClear } from './useFogClear'

/** Warm out-of-focus lights waiting on the other side of the lens. */
export function Bokeh({ count = 46, colors = ['#d8c29d', '#b08d57', '#f0d9b0', '#8a5a2b'], from = 0.5, to = 0.62 }) {
  const { geo, mat } = useMemo(() => {
    const r = rng(21)
    const pos: number[] = []
    const col: number[] = []
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      pos.push(-LENS_X + (r() - 0.5) * 5, (r() - 0.5) * 3, -2 - r() * 6)
      c.set(colors[Math.floor(r() * colors.length)])
      col.push(c.r, c.g, c.b)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    const mat = new THREE.PointsMaterial({
      size: 0.55,
      map: discTexture(),
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    return { geo, mat }
  }, [count, colors])
  useFrame(() => {
    mat.opacity = 0.55 * range(journey.p, from, to)
  })
  return <points geometry={geo} material={mat} />
}

function Scene() {
  const group = useRef<THREE.Group>(null)
  const fog = useFogClear()
  const pool = useMemo(() => poolTexture('rgba(92,64,40,1)', 'rgba(14,12,10,1)'), [])

  useFrame((state) => {
    const g = group.current
    if (!g) return
    // Turns slightly toward the cursor (≤6°); floats a millimetre or two.
    g.rotation.y = journey.pointerX * 0.1
    g.rotation.x = -journey.pointerY * 0.06
    g.position.y = journey.reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.6) * 0.012 * (1 - journey.dolly)
    g.visible = !journey.passed || journey.reduced
  })

  return (
    <>
      <color attach="background" args={['#0e0c0a']} />
      <mesh position={[0, 0.6, -12]} scale={[34, 22, 1]}>
        <planeGeometry />
        <meshBasicMaterial map={pool} toneMapped={false} />
      </mesh>
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" color="#ffd7a3" intensity={3} position={[-3, 2.5, 3]} scale={[4, 2.5, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#ffe9cc" intensity={1.2} position={[0, 4, 0]} rotation-x={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="rect" color="#9fb6ff" intensity={1.4} position={[4, 0.5, -2]} scale={[1, 4, 1]} target={[0, 0, 0]} />
      </Environment>
      <Glasses ref={group} lens="glass" fogMaterials={fog} />
      <Bokeh />
    </>
  )
}

export function Darkroom() {
  return (
    <Stage
      name="A · Darkroom"
      className="concept-darkroom"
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

