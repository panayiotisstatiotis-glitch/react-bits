import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import { Glasses, LENS_X } from './Glasses.tsx'
import { journey } from './journey.ts'
import { SUN } from './lights.tsx'
import { motionPaused } from './motion.ts'
import { damp, easeInOut, easeOut, finePointer, range } from './scroll.ts'
import { causticTexture, plasterTexture, shutterTexture } from './textures.ts'
import { useFogClear } from './useFogClear.ts'

const WALL_Z = -0.85
const LENS = ['lens-left', 'lens-right']
const PASS_AT = 0.6 // share of the #top journey where the camera crosses the lens plane

/** Per-frame rig output the scene meshes read. Module state, never React state. */
const view = { dolly: 0, passed: false, pointerX: 0, pointerY: 0 }

function Sun({ target, shadows }: { target: THREE.Object3D; shadows: boolean }) {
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
    <spotLight ref={light} position={SUN.toArray()} color="#ffc98c" intensity={95} angle={0.4} penumbra={0.45} decay={2} distance={14} castShadow={shadows} />
  )
}

/** The world beyond the lens: the same window light, far behind and out of focus. */
function WindowLight() {
  const mesh = useRef<THREE.Mesh>(null)
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uAspect: { value: 1 }, uOpacity: { value: 0 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform float uAspect; uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            vec2 uv = (vUv - 0.5) * vec2(uAspect, 1.0);
            float pool = exp(-2.4 * length((uv - vec2(-0.4, 0.34)) * vec2(0.75, 1.05)));
            vec2 r = mat2(0.906, 0.423, -0.423, 0.906) * uv; // bands at the shutter angle
            float bands = smoothstep(0.1, 0.95, 0.5 + 0.5 * sin(r.y * 8.0 + uTime * 0.05));
            float light = pool * (0.4 + 0.6 * bands) * (0.92 + 0.08 * sin(uTime * 0.15));
            vec3 base = vec3(0.0058, 0.0044, 0.0033);
            vec3 sun = vec3(0.90, 0.52, 0.22);
            gl_FragColor = vec4(base + sun * light * 0.2, uOpacity);
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  )
  const fade = useRef(0)
  useFrame((state, dt) => {
    const u = mat.uniforms
    if (!motionPaused()) u.uTime.value += dt // the shutter light drifts unless motion is paused
    u.uAspect.value = state.size.width / state.size.height
    // Fades in on the beyond clock (λ 5). The Collections stage slides its veil over it, and this
    // scene unmounts once that stage is pinned (Experience).
    fade.current = damp(fade.current, view.passed ? 1 : 0, 5, dt)
    u.uOpacity.value = fade.current
    if (mesh.current) mesh.current.visible = u.uOpacity.value > 0.002
  })
  return (
    <mesh ref={mesh} material={mat} frustumCulled={false} renderOrder={-1}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}

/**
 * Drives the camera: hold → dolly into the left lens → cross → the world beyond starts blurred and
 * snaps into focus. Also writes the few DOM nodes the shot touches (canvas blur, wash, headline).
 */
function Rig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const st = useRef({ blur: 0, flood: 0, head: 0, tiltX: 0, tiltY: 0 })
  const ptr = useRef({ x: 0, y: 0 })
  const fine = useRef(false) // read once: the pointer type does not change mid-journey
  const dom = useRef<{ canvas?: HTMLElement | null; flood?: HTMLElement | null; head: HTMLElement[]; cue?: HTMLElement | null; heading?: HTMLElement | null }>({ head: [] })

  useEffect(() => {
    const q = (s: string) => document.querySelector<HTMLElement>(s)
    dom.current = {
      canvas: q('.canvas'),
      flood: q('.flood'),
      head: [...document.querySelectorAll<HTMLElement>('#top .pin > :not(.skip)')],
      cue: q('#top .skip'),
      heading: q('#collections-h'),
    }
    const move = (e: PointerEvent) => (ptr.current = { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2 })
    fine.current = finePointer()
    if (fine.current) window.addEventListener('pointermove', move, { passive: true })
    return () => {
      window.removeEventListener('pointermove', move)
      const d = dom.current
      if (d.canvas) d.canvas.style.filter = ''
      if (d.flood) d.flood.style.opacity = '0'
      if (d.heading) d.heading.style.filter = ''
      d.head.forEach((el) => (el.style.opacity = el.style.transform = ''))
      if (d.cue) d.cue.style.opacity = d.cue.style.pointerEvents = ''
    }
  }, [])

  useFrame((_, dt) => {
    const p = journey.sections.top.progress
    const aspect = size.width / size.height
    // Fit the 1.4-unit-wide frame on narrow screens.
    const startZ = Math.max(3.4, 0.9 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect))

    const dolly = easeInOut(range(p, 0.06, PASS_AT))
    const after = range(p, PASS_AT, 1)
    const x = -LENS_X * dolly
    // Frame sits in the upper part of the shot (headline below it), easing to the lens centre as we dolly in.
    const y = -0.12 * 2 * startZ * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (1 - dolly)
    const z = dolly < 1 ? THREE.MathUtils.lerp(startZ, -0.04, dolly) : -0.04 - after * 0.5
    camera.position.set(x, y, z)
    camera.lookAt(x, y, z - 1)
    const passed = z < 0
    view.dolly = dolly
    view.passed = passed

    // Cursor attention: fine pointer only, fades out as the camera leaves.
    const influence = fine.current ? 1 - dolly : 0
    st.current.tiltX = damp(st.current.tiltX, ptr.current.x * influence, 4, dt)
    st.current.tiltY = damp(st.current.tiltY, ptr.current.y * influence, 4, dt)
    view.pointerX = st.current.tiltX
    view.pointerY = st.current.tiltY

    // Too close to the glass blurs and washes the view; once through, autofocus snaps it sharp.
    const closeness = passed ? 0 : 1 - Math.min(1, Math.max(0, z / 0.9))
    st.current.blur = damp(st.current.blur, passed ? 0 : closeness * 14, passed ? 6.5 : 18, dt)
    st.current.flood = damp(st.current.flood, passed ? 0 : closeness ** 2 * 0.8, passed ? 2.6 : 18, dt)
    const d = dom.current
    const b = st.current.blur
    if (d.canvas) d.canvas.style.filter = b > 0.05 ? `blur(${b.toFixed(2)}px)` : ''
    if (d.flood) d.flood.style.opacity = st.current.flood.toFixed(3)

    // Headline leaves with the camera's first move: fade plus a small rise.
    const h = range(p, 0.03, 0.15)
    d.head.forEach((el) => {
      el.style.opacity = String(1 - h)
      el.style.transform = `translate3d(0, ${(-12 * easeOut(h)).toFixed(2)}px, 0)`
    })
    if (d.cue) {
      const c = 1 - range(p, 0, 0.05)
      d.cue.style.opacity = String(c)
      d.cue.style.pointerEvents = c < 0.5 ? 'none' : '' // stays keyboard-reachable
    }
    // The Collections heading arrives through the same autofocus: soft until the section is in view.
    if (d.heading) {
      st.current.head = damp(st.current.head, p > 0.995 ? 0 : 10, p > 0.995 ? 6.5 : 18, dt)
      d.heading.style.filter = st.current.head > 0.05 ? `blur(${st.current.head.toFixed(2)}px)` : ''
    }
  })
  return null
}

function Scene({ low }: { low: boolean }) {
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
  const dust = useRef<THREE.Points>(null)
  const idle = useRef(0) // time for the idle bob and the dust; stands still while motion is paused
  const v = useMemo(() => new THREE.Vector3(), [])
  const lenses = useRef<THREE.Object3D[]>([])

  useFrame((_, dt) => {
    const g = group.current
    if (!g) return
    if (!motionPaused()) idle.current += dt
    // Runs after drei's own Sparkles frame hook (a child subscribes first), so this clock wins.
    if (dust.current) (dust.current.material as unknown as { time: number }).time = idle.current
    g.rotation.y = view.pointerX * 0.1
    g.rotation.x = -view.pointerY * 0.06
    g.position.y = Math.sin(idle.current * 0.5) * 0.01 * (1 - view.dolly)
    g.visible = !view.passed
    // Through the lens the room falls away and only warm, defocused light remains.
    if (wall.current) wall.current.visible = !view.passed
    // Where sunlight through each lens lands on the wall: a bright, slightly prismatic patch.
    if (lenses.current.length < 2) lenses.current = LENS.flatMap((name) => g.getObjectByName(name) ?? [])
    for (let i = 0; i < lenses.current.length; i++) {
      const m = caustics[i].current
      if (!m) continue
      lenses.current[i].getWorldPosition(v)
      const k = (WALL_Z + 0.002 - SUN.z) / (v.z - SUN.z)
      m.position.set(SUN.x + (v.x - SUN.x) * k, SUN.y + (v.y - SUN.y) * k, WALL_Z + 0.002)
      m.visible = !view.passed
    }
  })

  return (
    <>
      <color attach="background" args={['#0b0907']} />
      <hemisphereLight args={['#4a3a2c', '#0b0907', 0.35]} />
      <primitive object={target} />
      <Sun target={target} shadows={!low} />
      <mesh ref={wall} position={[0, 0, WALL_Z]} receiveShadow={!low}>
        <planeGeometry args={[10, 7]} />
        <meshStandardMaterial color="#4a3a2d" map={tex.plaster} roughness={0.95} />
      </mesh>
      {caustics.map((ref, i) => (
        <mesh key={i} ref={ref} scale={[0.6, 0.48, 1]} rotation={[0, 0, -0.2]}>
          <planeGeometry />
          <meshBasicMaterial map={tex.caustic} transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
      <Glasses ref={group} lens={low ? 'clear' : 'glass'} fogMaterials={fog} shadows={!low} />
      <Sparkles ref={dust} count={low ? 40 : 70} scale={[2.6, 2.2, 2.2]} position={[-1.2, 1.1, 0.9]} size={1.6} speed={0.18} opacity={0.55} noise={0.6} color="#ffd9a8" />
      <WindowLight />
    </>
  )
}

export default function OpeningScene({ low }: { low: boolean }) {
  return (
    <>
      <Rig />
      <Scene low={low} />
    </>
  )
}
