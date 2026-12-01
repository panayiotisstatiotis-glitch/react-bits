import * as THREE from 'three'
import { forwardRef, useMemo } from 'react'
import { fogTexture, templePrintTexture, tortoiseTexture } from './textures.ts'

// Units: 1 = 100 mm. A 52□18 145 panto frame.
export const LENS_A = 0.26 // half lens width (52 mm lens)
export const LENS_B = 0.21 // half lens height
export const DBL = 0.18 // bridge, 18 mm
export const LENS_X = DBL / 2 + LENS_A // lens centre offset from the nose
const RIM_SIDE = 0.042
const RIM_TOP = 0.058
const RIM_BOTTOM = 0.04
const FRONT_DEPTH = 0.045

/** Panto outline: flatter brow, rounder bottom. Superellipse with separate top/bottom exponents. */
function outline(a: number, bTop: number, bBottom: number, n = 96) {
  const pts: THREE.Vector2[] = []
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2
    const c = Math.cos(t)
    const s = Math.sin(t)
    const top = s >= 0
    const e = top ? 2 / 3.0 : 2 / 2.3
    const x = a * Math.sign(c) * Math.abs(c) ** e
    const y = (top ? bTop : bBottom) * Math.sign(s) * Math.abs(s) ** e
    // Nasal side tucks in slightly towards the bottom, like a real panto.
    const nasal = c < 0 && s < 0 ? 1 - 0.12 * -s * -c : 1
    pts.push(new THREE.Vector2(x * nasal, y))
  }
  return pts
}

function rimGeometry() {
  const shape = new THREE.Shape(outline(LENS_A + RIM_SIDE, LENS_B + RIM_TOP, LENS_B + RIM_BOTTOM))
  shape.holes.push(new THREE.Path(outline(LENS_A, LENS_B, LENS_B).reverse()))
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: FRONT_DEPTH,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 4,
    curveSegments: 1,
  })
  geo.translate(0, 0, -FRONT_DEPTH / 2)
  return geo
}

function bridgeGeometry() {
  const s = new THREE.Shape()
  s.moveTo(-0.13, 0.12)
  s.quadraticCurveTo(0, 0.2, 0.13, 0.12)
  s.lineTo(0.13, 0.05)
  s.quadraticCurveTo(0, 0.11, -0.13, 0.05)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: FRONT_DEPTH * 0.9,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 24,
  })
  geo.translate(0, 0, -FRONT_DEPTH * 0.45)
  return geo
}

/** Side profile of a temple: tapers towards the tip, bends down behind the ear. */
function templeGeometry() {
  const L = 1.45
  const bendStart = 1.05
  const centre = (u: number) => (u < bendStart ? -0.015 * u : -0.015 * u - ((u - bendStart) / (L - bendStart)) ** 2 * 0.22)
  const half = (u: number) => THREE.MathUtils.lerp(0.038, 0.019, u / L)
  const top: THREE.Vector2[] = []
  const bottom: THREE.Vector2[] = []
  for (let i = 0; i <= 60; i++) {
    const u = (i / 60) * L
    top.push(new THREE.Vector2(u, centre(u) + half(u)))
    bottom.push(new THREE.Vector2(u, centre(u) - half(u)))
  }
  const s = new THREE.Shape([...top, ...bottom.reverse()])
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 3,
    curveSegments: 1,
  })
  geo.translate(0, 0, -0.016)
  geo.rotateY(Math.PI / 2) // shape x (length) now runs towards -z, thickness along x
  return geo
}

/** Lens: inner outline, slightly oversized to sit in the groove, with a gentle base curve. */
export function lensGeometry() {
  const shape = new THREE.Shape(outline(LENS_A * 1.02, LENS_B * 1.02, LENS_B * 1.02))
  const geo = new THREE.ShapeGeometry(shape, 1)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    pos.setZ(i, 0.012 - 0.22 * (x * x + y * y))
  }
  geo.computeVertexNormals()
  return geo
}

/** 'glass' = refractive (transmission); 'clear' = cheap reflective glass. */
export function lensMaterial(lens: 'glass' | 'clear') {
  return (
    lens === 'glass'
      ? new THREE.MeshPhysicalMaterial({
          transmission: 1,
          thickness: 0.06,
          ior: 1.5,
          roughness: 0,
          metalness: 0,
          color: '#fbf8f2',
          specularIntensity: 1,
          envMapIntensity: 1.2,
          // Anti-reflective coating: the faint green-violet sheen real optical lenses have.
          iridescence: 0.35,
          iridescenceIOR: 1.35,
          iridescenceThicknessMinimum: 180,
          iridescenceThicknessMaximum: 420,
        })
      : new THREE.MeshPhysicalMaterial({
          transparent: true,
          opacity: 0.14,
          roughness: 0.04,
          metalness: 0,
          color: '#ffffff',
          envMapIntensity: 1.6,
          depthWrite: false,
        })
  )
}

export type GlassesProps = {
  /** 'glass' = refractive (transmission); 'clear' = cheap reflective glass. */
  lens: 'glass' | 'clear'
  /** Fog overlay materials, so the caller can animate the "fog clearing". */
  fogMaterials?: THREE.MeshBasicMaterial[]
  lensMaterials?: THREE.MeshPhysicalMaterial[]
  shadows?: boolean
  children?: React.ReactNode
}

/** A hand-modelled acetate panto frame: front, bridge, endpieces, metal hinges, temples, lenses. */
export const Glasses = forwardRef<THREE.Group, GlassesProps>(function Glasses(
  { lens, fogMaterials, lensMaterials, shadows = false, children },
  ref,
) {
  const parts = useMemo(() => {
    const acetate = new THREE.MeshPhysicalMaterial({
      map: tortoiseTexture(),
      roughness: 0.32,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
      sheen: 0.3,
      sheenColor: new THREE.Color('#e0a45c'),
    })
    const metal = new THREE.MeshStandardMaterial({ color: '#d9cfbf', metalness: 1, roughness: 0.22 })
    const print = new THREE.MeshBasicMaterial({
      map: templePrintTexture('KYRILLOU   52□18 145   HANDMADE ACETATE'),
      transparent: true,
      depthWrite: false,
    })
    const fogMap = fogTexture()
    return {
      rim: rimGeometry(),
      bridge: bridgeGeometry(),
      temple: templeGeometry(),
      lensGeo: lensGeometry(),
      endpiece: new THREE.BoxGeometry(0.05, 0.1, 0.1),
      hinge: new THREE.CylinderGeometry(0.017, 0.017, 0.08, 20),
      printGeo: new THREE.PlaneGeometry(0.62, 0.039),
      acetate,
      metal,
      print,
      fogMap,
    }
  }, [])

  const makeLens = () => {
    const m = lensMaterial(lens)
    lensMaterials?.push(m)
    return m
  }
  const makeFog = () => {
    const m = new THREE.MeshBasicMaterial({ map: parts.fogMap, transparent: true, opacity: 0, depthWrite: false, color: '#e8e1d6' })
    fogMaterials?.push(m)
    return m
  }
  const lensMats = useMemo(() => [makeLens(), makeLens()], []) // eslint-disable-line react-hooks/exhaustive-deps
  const fogMats = useMemo(() => [makeFog(), makeFog()], []) // eslint-disable-line react-hooks/exhaustive-deps

  const outerX = LENS_X + LENS_A + RIM_SIDE
  return (
    <group ref={ref}>
      {[-1, 1].map((side, i) => (
        <group key={side}>
          <mesh geometry={parts.rim} material={parts.acetate} position={[side * LENS_X, 0, 0]} castShadow={shadows} receiveShadow={shadows} />
          <group position={[side * LENS_X, 0, 0]} name={side < 0 ? 'lens-left' : 'lens-right'}>
            <mesh geometry={parts.lensGeo} material={lensMats[i]} renderOrder={2} />
            <mesh geometry={parts.lensGeo} material={fogMats[i]} position={[0, 0, 0.004]} renderOrder={3} />
          </group>
          <mesh geometry={parts.endpiece} material={parts.acetate} position={[side * (outerX - 0.02), 0.11, -0.04]} castShadow={shadows} />
          <mesh geometry={parts.hinge} material={parts.metal} position={[side * (outerX - 0.012), 0.11, -0.1]} castShadow={shadows} />
          <group position={[side * (outerX - 0.018), 0.11, -0.1]} rotation={[0, side * -0.06, 0]}>
            <mesh geometry={parts.temple} material={parts.acetate} castShadow={shadows} receiveShadow={shadows} />
            {side < 0 && (
              // Print on the inside of the left temple, facing the wearer.
              <mesh geometry={parts.printGeo} material={parts.print} position={[0.027, 0.004, -0.55]} rotation={[0, Math.PI / 2, 0]} />
            )}
          </group>
        </group>
      ))}
      <mesh geometry={parts.bridge} material={parts.acetate} castShadow={shadows} />
      {children}
    </group>
  )
})
