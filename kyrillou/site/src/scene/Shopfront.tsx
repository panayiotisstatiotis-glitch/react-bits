import * as THREE from 'three'
import { useEffect, useMemo } from 'react'
import { rng } from './textures.ts'

/** The shop's own sign colour (spec §4). */
export const FASCIA = '#1E2B3C'
const W = 12 // frontage, m
const GLASS_H = 3.6
const FASCIA_H = 1.1
const TOP_H = 2.6

/** "KYRILLOU eye care" in a clean light sans, drawn once and redrawn when the font arrives. */
function signTexture() {
  const c = document.createElement('canvas')
  c.width = 2048
  c.height = 190
  const g = c.getContext('2d')!
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  const draw = () => {
    g.fillStyle = FASCIA
    g.fillRect(0, 0, 2048, 190)
    g.textBaseline = 'middle'
    g.fillStyle = '#f3efe8'
    g.font = '300 96px Commissioner, Arial, sans-serif'
    g.letterSpacing = '14px'
    const a = 'KYRILLOU'
    const b = 'eye care'
    g.font = '400 96px Commissioner, Arial, sans-serif'
    const wa = g.measureText(a).width
    g.font = '200 96px Commissioner, Arial, sans-serif'
    g.letterSpacing = '8px'
    const wb = g.measureText(b).width
    const x = (2048 - (wa + 56 + wb)) / 2
    g.font = '400 96px Commissioner, Arial, sans-serif'
    g.letterSpacing = '14px'
    g.fillText(a, x, 98)
    g.font = '200 96px Commissioner, Arial, sans-serif'
    g.letterSpacing = '8px'
    g.fillText(b, x + wa + 56, 98)
    t.needsUpdate = true
  }
  draw()
  document.fonts?.load('400 96px Commissioner').then(() => document.fonts.load('200 96px Commissioner')).then(draw, () => {})
  return t
}

/** Warm shop interior: amber wall, shelves of frames, a lit ceiling. */
function interiorTexture() {
  const c = document.createElement('canvas')
  c.width = 1024
  c.height = 512
  const g = c.getContext('2d')!
  const r = rng(5)
  const bg = g.createLinearGradient(0, 0, 0, 512)
  bg.addColorStop(0, '#fff0d2')
  bg.addColorStop(1, '#e9b777')
  g.fillStyle = bg
  g.fillRect(0, 0, 1024, 512)
  for (const y of [150, 270, 390]) {
    g.fillStyle = 'rgba(80,45,20,.55)'
    g.fillRect(40, y, 944, 6)
    g.strokeStyle = 'rgba(50,30,15,.7)'
    g.lineWidth = 4
    for (let x = 60; x < 950; x += 64) {
      if (r() < 0.15) continue
      g.beginPath()
      g.ellipse(x + 14, y - 14, 11, 9, 0, 0, 7)
      g.ellipse(x + 40, y - 14, 11, 9, 0, 0, 7)
      g.stroke()
    }
  }
  // vignette: the room falls off towards its edges, so the plane reads as depth, not a flat card
  const v = g.createRadialGradient(512, 256, 120, 512, 256, 620)
  v.addColorStop(0, 'rgba(40,20,5,0)')
  v.addColorStop(1, 'rgba(40,20,5,.6)')
  g.fillStyle = v
  g.fillRect(0, 0, 1024, 512)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** A dim, warm room behind an upper window: a lamp glow low on one side and a soft ceiling. */
function windowTexture() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 96
  const g = c.getContext('2d')!
  const bg = g.createLinearGradient(0, 0, 0, 96)
  bg.addColorStop(0, '#2a1d14')
  bg.addColorStop(1, '#5a3d24')
  g.fillStyle = bg
  g.fillRect(0, 0, 128, 96)
  const lamp = g.createRadialGradient(34, 70, 0, 34, 70, 60)
  lamp.addColorStop(0, 'rgba(255,190,110,.55)')
  lamp.addColorStop(1, 'rgba(255,190,110,0)')
  g.fillStyle = lamp
  g.fillRect(0, 0, 128, 96)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function glowTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grd.addColorStop(0, 'rgba(255,196,120,.9)')
  grd.addColorStop(1, 'rgba(255,196,120,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

/**
 * A stylised model of the real shop, origin at the middle of its front on the pavement, front facing +z:
 * white building, a large glass front with warm light inside, a navy fascia with the shop's name.
 */
export default function Shopfront() {
  const m = useMemo(
    () => ({
      sign: signTexture(),
      inside: interiorTexture(),
      glow: glowTexture(),
      room: windowTexture(),
      wall: new THREE.MeshStandardMaterial({ color: '#f1eee8', roughness: 0.9 }),
      fascia: new THREE.MeshStandardMaterial({ color: FASCIA, roughness: 0.6 }),
      frame: new THREE.MeshStandardMaterial({ color: '#2a2e33', roughness: 0.5, metalness: 0.4 }),
      pane: new THREE.MeshStandardMaterial({ color: '#9db0c4', transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.7, depthWrite: false }),
    }),
    [],
  )
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m])
  const mullions = [-W / 2, -2, 2.2, W / 2] // the door sits between the two on the right
  return (
    <group>
      {/* body: ground floor behind the glass, upper storey above the fascia */}
      <mesh position={[0, GLASS_H / 2, -5.5]} material={m.wall} castShadow receiveShadow>
        <boxGeometry args={[W, GLASS_H, 9]} />
      </mesh>
      <mesh position={[0, GLASS_H + (FASCIA_H + TOP_H) / 2, -5]} material={m.wall} castShadow receiveShadow>
        <boxGeometry args={[W, FASCIA_H + TOP_H, 10]} />
      </mesh>
      {/* warm interior, seen through the glass */}
      <mesh position={[0, GLASS_H / 2, -0.4]}>
        <planeGeometry args={[W - 0.3, GLASS_H]} />
        <meshBasicMaterial map={m.inside} toneMapped={false} />
      </mesh>
      {/* glass: a faint cool tint and sheen over the interior */}
      <mesh position={[0, GLASS_H / 2, 0.06]}>
        <planeGeometry args={[W - 0.3, GLASS_H]} />
        <meshStandardMaterial color="#8fa4b8" transparent opacity={0.16} roughness={0.05} metalness={0.6} depthWrite={false} />
      </mesh>
      {mullions.map((x) => (
        <mesh key={x} position={[x, GLASS_H / 2, 0.1]} material={m.frame}>
          <boxGeometry args={[0.07, GLASS_H, 0.1]} />
        </mesh>
      ))}
      <mesh position={[0, GLASS_H, 0.1]} material={m.frame}>
        <boxGeometry args={[W, 0.08, 0.1]} />
      </mesh>
      <mesh position={[0.1, 2.2, 0.12]} material={m.frame}>
        <boxGeometry args={[4.2, 0.05, 0.08]} />
      </mesh>
      {/* fascia */}
      <mesh position={[0, GLASS_H + FASCIA_H / 2, 0.2]} material={m.fascia} castShadow>
        <boxGeometry args={[W + 0.4, FASCIA_H, 0.4]} />
      </mesh>
      <mesh position={[0, GLASS_H + FASCIA_H / 2, 0.41]}>
        <planeGeometry args={[W, FASCIA_H * 0.9]} />
        <meshBasicMaterial map={m.sign} toneMapped={false} />
      </mesh>
      {/* upper storey windows: a dim warm room behind a pane with a thin frame and one transom */}
      {[-3.4, 0, 3.4].map((x) => (
        <group key={x} position={[x, GLASS_H + FASCIA_H + TOP_H / 2, 0.02]}>
          <mesh position={[0, 0, 0.01]}>
            <planeGeometry args={[1.9, 1.3]} />
            <meshBasicMaterial map={m.room} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 0.04]} material={m.pane}>
            <planeGeometry args={[1.9, 1.3]} />
          </mesh>
          {(
            [[0, 0.675, 2.04, 0.07], [0, -0.675, 2.04, 0.07], [-0.985, 0, 0.07, 1.4], [0.985, 0, 0.07, 1.4], [0, 0.1, 1.9, 0.04], [0, 0, 0.04, 1.3]] as const
          ).map(([px, py, w, h], i) => (
            <mesh key={i} position={[px, py, 0.05]} material={m.frame}>
              <boxGeometry args={[w, h, 0.07]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* parapet */}
      <mesh position={[0, GLASS_H + FASCIA_H + TOP_H + 0.2, -0.1]} material={m.wall} castShadow>
        <boxGeometry args={[W + 0.2, 0.4, 0.5]} />
      </mesh>
      {/* the shop's light spilling onto the pavement */}
      <mesh position={[0, 0.04, 3.2]} rotation-x={-Math.PI / 2} renderOrder={2}>
        <planeGeometry args={[W + 4, 7]} />
        <meshBasicMaterial map={m.glow} transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} opacity={0.55} />
      </mesh>
      {/* pavement */}
      <mesh position={[0, 0.02, 2.5]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[W + 4, 5]} />
        <meshStandardMaterial color="#8d867c" roughness={1} />
      </mesh>
    </group>
  )
}
