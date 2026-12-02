import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import { journey } from './journey.ts'
import { streetFrame, withinRadius, type MapData } from './map.ts'
import { buildingGeometry, roadGeometry, windowTextures } from './mapGeometry.ts'
import { motionPaused } from './motion.ts'
import { clear, look, styled, type Styled } from './CollectionsScene.tsx'
import { clamp01, easeInOut, easeOut, range } from './scroll.ts'
import Shopfront from './Shopfront.tsx'
import { discTexture } from './textures.ts'

// Dusk: a low warm sun from the south-west, a cool sky above, haze the colour of the horizon.
const SUN = new THREE.Vector3(-0.8, 0.2, 0.55).normalize()
const HORIZON = '#e9a06a'
const HEIGHT = 400 // the rise, m
const BACK = 260 // where the dive starts along the street, m
const EYE = 2.8 // arrival height, m
const SHOP_Y = 3.4 // what the camera ends up looking at, m up the shopfront

/** Phases of the visit journey's progress. */
const FADE_IN = [0.0, 0.08] // dark -> the town; the pin's glow collapses to a point
const RISE = [0.04, 0.3]
const DIVE = [0.34, 0.76]
const PANEL = [0.6, 0.72] // the panel enters once, as the camera arrives
const SWAY_FROM = 0.76

const SKY = {
  vertex: /* glsl */ `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragment: /* glsl */ `
    uniform vec3 uSun; uniform vec3 uHorizon; uniform vec3 uMid; uniform vec3 uZenith;
    varying vec3 vDir;
    void main() {
      vec3 d = normalize(vDir);
      float h = max(d.y, 0.0);
      vec3 c = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
      c = mix(c, uZenith, smoothstep(0.18, 0.75, h));
      float s = max(dot(d, uSun), 0.0);
      c += vec3(1.0, 0.62, 0.3) * (pow(s, 6.0) * 0.5 + pow(s, 80.0) * 1.2);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
}

type Dom = { section: HTMLElement; panel: Styled; canvas: Styled }

/**
 * The Find us journey (Visit.tsx, pinned stage): the pin's glow collapses to a point, the camera
 * rises over stylised Paphos at dusk, then dives down Nikodimou Mylona to the shopfront. The Visit
 * panel is the destination and enters once, as one container, as the camera arrives. Scroll-driven
 * throughout; only the idle sway at the end is ambient, and it stops when motion is paused.
 */
export default function MapScene({ low }: { low: boolean }) {
  const { camera: cam, scene, gl, size } = useThree()
  const camera = cam as THREE.PerspectiveCamera
  const [data, setData] = useState<MapData | null>(null)
  const dom = useRef<Dom | null>(null)
  const sky = useRef<THREE.Mesh>(null)
  const pin = useRef<THREE.Sprite>(null)
  const phone = size.width < size.height

  useEffect(() => {
    const ac = new AbortController()
    fetch('/map/paphos.json', { signal: ac.signal })
      .then((r) => r.json())
      .then(setData, () => {})
    return () => ac.abort()
  }, [])

  const map = useMemo(() => (data && low ? withinRadius(data, 300) : data), [data, low])
  const frame = useMemo(() => streetFrame(map?.roads ?? [{ line: [[-720, 9], [720, 9]], name: 'Nikodimou Mylona' }]), [map])
  const buildings = useMemo(() => map && buildingGeometry(map.buildings, (c) => Math.hypot(c[0], c[1]) < 14), [map])
  const roads = useMemo(() => map && roadGeometry(map.roads), [map])
  const win = useMemo(windowTextures, [])
  const glow = useMemo(discTexture, [])
  const skyMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uSun: { value: SUN },
          uHorizon: { value: new THREE.Color(HORIZON) },
          uMid: { value: new THREE.Color('#7b6a99') },
          uZenith: { value: new THREE.Color('#1d2a55') },
        },
        vertexShader: SKY.vertex,
        fragmentShader: SKY.fragment,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [],
  )
  useEffect(() => () => [buildings, roads].forEach((g) => g?.dispose()), [buildings, roads])
  useEffect(() => () => [win.map, win.emissiveMap, glow, skyMat].forEach((x) => x.dispose()), [win, glow, skyMat])

  // Borrow the shared camera and scene; give them back as they were.
  useEffect(() => {
    const saved = { fov: camera.fov, near: camera.near, far: camera.far, fog: scene.fog, env: scene.environmentIntensity }
    const pos = camera.position.clone()
    const quat = camera.quaternion.clone()
    camera.near = 0.5
    camera.far = 2400
    scene.fog = new THREE.Fog(HORIZON, 200, low ? 900 : 1500)
    scene.environmentIntensity = 0.12
    return () => {
      Object.assign(camera, { fov: saved.fov, near: saved.near, far: saved.far })
      camera.position.copy(pos)
      camera.quaternion.copy(quat)
      camera.updateProjectionMatrix()
      scene.fog = saved.fog
      scene.environmentIntensity = saved.env
    }
  }, [camera, scene, low])
  useEffect(() => {
    camera.fov = phone ? 62 : 40
    camera.updateProjectionMatrix()
  }, [camera, phone])

  useEffect(() => {
    const section = document.getElementById('visit')!
    const d: Dom = { section, panel: styled(section.querySelector<HTMLElement>('.panel')!), canvas: styled(gl.domElement) }
    dom.current = d
    // Tabbing into the panel before it has arrived scrolls to where it is shown, so focus is never invisible.
    const onFocus = () => {
      if (journey.sections.visit.progress > PANEL[1]) return
      const top = section.getBoundingClientRect().top + scrollY
      scrollTo({ top: top + 0.85 * (section.offsetHeight - innerHeight), behavior: 'instant' })
    }
    section.addEventListener('focusin', onFocus)
    return () => {
      section.removeEventListener('focusin', onFocus)
      ;[d.panel, d.canvas].forEach(clear)
      dom.current = null
    }
  }, [gl])

  const v = useMemo(
    () => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), at: new THREE.Vector3(), t: new THREE.Vector3(), e: new THREE.Vector3(), ax: new THREE.Vector3() }),
    [],
  )

  useFrame((state) => {
    const d = dom.current
    if (!d) return
    const p = journey.sections.visit.progress
    const r = d.section.getBoundingClientRect()
    const H = size.height
    // The canvas fades in as the section rises and out as the footer comes up.
    const enter = easeInOut(range(1 - r.top / H, 0.25, 1))
    look(d.canvas, enter * (0.15 + 0.85 * range(r.bottom / H, 0.15, 1)))
    const pe = range(p, PANEL[0], PANEL[1])
    look(d.panel, easeOut(pe), 14 * (1 - easeOut(pe)))
    const click = pe > 0.5 ? 'auto' : ''
    if (d.panel.el.style.pointerEvents !== click) d.panel.el.style.pointerEvents = click

    // Camera: above the pin -> 400 m back along the street -> down the street -> eye level at the shop.
    const [tx, tz] = frame.t
    const [cx, cz] = frame.c
    const lateral = phone ? 18 : 15
    const rise = easeInOut(range(p, RISE[0], RISE[1]))
    const dive = easeInOut(range(p, DIVE[0], DIVE[1]))
    v.a.set(-tx * 12, 90, -tz * 12).lerp(v.b.set(cx - tx * BACK, HEIGHT, cz - tz * BACK), rise) // start -> over the town
    const fall = (1 - dive) ** 2
    v.e.set(cx - tx * lateral, EYE, cz - tz * lateral)
    v.a.x += (v.e.x - v.a.x) * dive
    v.a.z += (v.e.z - v.a.z) * dive
    v.a.y = EYE + (v.a.y - EYE) * fall
    // the idle sway only runs once there, and not while motion is paused
    const sway = motionPaused() ? 0 : range(p, SWAY_FROM, SWAY_FROM + 0.05)
    v.a.addScaledVector(v.ax.set(tx, 0, tz), Math.sin(state.clock.elapsedTime * 0.5) * 0.25 * sway)
    camera.position.copy(v.a)
    // desktop: aim off to the street so the shop sits right of the panel; phone: aim low so it sits above it
    camera.lookAt(v.at.set(-tx * (phone ? 0 : 6) * dive, (phone ? 0.2 : SHOP_Y) * dive, -tz * (phone ? 0 : 6) * dive))
    sky.current?.position.copy(camera.position)

    const pn = pin.current
    if (pn) {
      const collapse = easeOut(range(p, FADE_IN[0], FADE_IN[1]))
      pn.scale.setScalar(0.9 - 0.84 * collapse)
      pn.material.opacity = (1 - range(p, 0.28, 0.5)) * (phone ? 1 : 1)
      pn.visible = pn.material.opacity > 0.01
    }
  })

  return (
    <>
      <mesh ref={sky} material={skyMat} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[1500, 24, 12]} />
      </mesh>
      <hemisphereLight args={['#7488c4', '#4a362c', 1.1]} />
      <directionalLight
        position={SUN.clone().multiplyScalar(450).toArray()}
        color="#ffb877"
        intensity={3.6}
        castShadow={!low}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-230}
        shadow-camera-right={230}
        shadow-camera-top={230}
        shadow-camera-bottom={-230}
        shadow-camera-near={1}
        shadow-camera-far={1000}
        shadow-bias={-0.0004}
        shadow-normalBias={0.3}
        shadow-radius={5}
      />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[4000, 4000]} />
        <meshStandardMaterial color="#4b4338" roughness={1} />
      </mesh>
      {roads && (
        <mesh geometry={roads} receiveShadow>
          <meshStandardMaterial color="#35343a" roughness={0.95} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} />
        </mesh>
      )}
      {buildings && (
        <mesh geometry={buildings} castShadow={!low} receiveShadow={!low}>
          <meshStandardMaterial vertexColors map={win.map} emissiveMap={win.emissiveMap} emissive="#ffffff" emissiveIntensity={1.5} roughness={0.9} />
        </mesh>
      )}
      <group rotation-y={Math.atan2(frame.f[0], frame.f[1])}>
        <Shopfront />
      </group>
      <sprite ref={pin} position={[0, 8, 0]} renderOrder={5}>
        <spriteMaterial map={glow} color="#e6b86a" transparent depthTest={false} sizeAttenuation={false} fog={false} toneMapped={false} />
      </sprite>
    </>
  )
}
