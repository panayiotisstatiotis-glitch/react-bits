import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { LENS_X } from './Glasses'
import { damp, easeInOut, easeOut, finePointer, range, reducedMotion, scroll, startScroll, tickScroll } from './scroll'

/** DOM nodes the render loop writes to directly (no React re-renders per frame). */
export const dom = {
  stage: null as HTMLDivElement | null,
  world: null as HTMLDivElement | null,
  headline: null as HTMLElement | null,
  beyond: null as HTMLElement | null,
  flood: null as HTMLElement | null,
  cue: null as HTMLElement | null,
}

/** Shared journey state each concept can read inside its own useFrame. */
export const journey = { p: 0, dolly: 0, passed: false, reduced: false, pointerX: 0, pointerY: 0, startZ: 3.4 }

const PASS_AT = 0.6 // scroll progress where the camera crosses the lens plane

/**
 * Drives the camera for every concept:
 * hold → dolly into the left lens → cross it → the world beyond starts blurred and snaps into focus.
 */
function Rig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const st = useRef({ blur: 0, flood: 0, beyond: 0, tiltX: 0, tiltY: 0 })
  const fine = useRef(finePointer())

  useFrame((state, dt) => {
    tickScroll(performance.now())
    const p = scroll.p
    const reduced = journey.reduced
    const aspect = size.width / size.height
    // Fit the 1.4-unit-wide frame on narrow screens.
    const startZ = Math.max(3.4, 0.9 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect))
    journey.startZ = startZ
    journey.p = p

    const dolly = reduced ? 0 : easeInOut(range(p, 0.06, PASS_AT))
    const after = reduced ? 0 : range(p, PASS_AT, 1)
    journey.dolly = dolly
    const x = THREE.MathUtils.lerp(0, -LENS_X, dolly)
    const z = dolly < 1 ? THREE.MathUtils.lerp(startZ, -0.04, dolly) : -0.04 - after * 0.5
    camera.position.set(x, 0, z)
    camera.lookAt(x, 0, z - 1)
    const passed = !reduced && z < 0
    journey.passed = reduced ? p > 0.45 : passed

    // Cursor attention: only with a real mouse, fades out as the camera leaves.
    const influence = fine.current && !reduced ? 1 - dolly : 0
    st.current.tiltX = damp(st.current.tiltX, state.pointer.x * influence, 4, dt)
    st.current.tiltY = damp(st.current.tiltY, state.pointer.y * influence, 4, dt)
    journey.pointerX = st.current.tiltX
    journey.pointerY = st.current.tiltY

    // 0 → 1 over the last stretch before the lens, where the glass fills the screen.
    const closeness = passed ? 0 : 1 - Math.min(1, Math.max(0, z / 0.9))
    // Focus: too close to the glass blurs the view; once through, autofocus snaps it sharp.
    const blurTarget = passed ? 0 : closeness * 14
    st.current.blur = damp(st.current.blur, blurTarget, passed ? 6.5 : 18, dt)
    const b = st.current.blur
    if (dom.world) dom.world.style.filter = b > 0.05 ? `blur(${b.toFixed(2)}px)` : 'none'

    if (dom.flood) {
      // Stepping into sunlight: a clean warm wash peaks at the lens, then the eyes adjust.
      const target = passed ? 0 : closeness ** 2 * 0.8
      st.current.flood = damp(st.current.flood, target, passed ? 2.6 : 18, dt)
      dom.flood.style.opacity = st.current.flood.toFixed(3)
    }

    if (!reduced) {
      const h = range(p, 0.03, 0.15)
      if (dom.headline) {
        dom.headline.style.opacity = String(1 - h)
        dom.headline.style.transform = `translate3d(0, ${(-12 * easeOut(h)).toFixed(2)}px, 0)`
      }
      if (dom.cue) dom.cue.style.opacity = String(1 - range(p, 0, 0.05))
      if (dom.beyond) {
        // Arrives with the focus snap, on time rather than scroll, so it settles even if you stop.
        st.current.beyond = damp(st.current.beyond, passed ? 1 : 0, 5, dt)
        const v = st.current.beyond
        dom.beyond.style.opacity = v.toFixed(3)
        dom.beyond.style.visibility = v > 0.002 ? 'visible' : 'hidden'
      }
    }
    dom.stage?.classList.toggle('is-beyond', journey.passed)
  })
  return null
}

type StageProps = {
  name: string
  children: ReactNode // 3D scene
  headline: ReactNode
  beyond: ReactNode
  flood?: boolean
  stencil?: boolean
  shadows?: boolean
  className?: string
}

export function Stage({ name, children, headline, beyond, flood, stencil, shadows, className }: StageProps) {
  const reduced = useMemo(reducedMotion, [])
  journey.reduced = reduced
  useEffect(() => {
    window.scrollTo(0, 0)
    return startScroll()
  }, [])

  return (
    <>
      <div className="track" aria-hidden="true" />
      <div className={`stage ${className ?? ''} ${reduced ? 'is-reduced' : ''}`} ref={(el) => void (dom.stage = el)}>
        <div className="world" ref={(el) => void (dom.world = el)}>
          <Canvas
            className="canvas"
            aria-hidden="true"
            dpr={[1, 1.75]}
            shadows={shadows ? 'percentage' : false}
            camera={{ fov: 30, near: 0.01, far: 60, position: [0, 0, 3.4] }}
            gl={{ antialias: true, stencil: !!stencil, powerPreference: 'high-performance' }}
            onCreated={({ gl }) => {
              gl.toneMapping = THREE.ACESFilmicToneMapping
              gl.toneMappingExposure = 1.05
            }}
          >
            <Rig />
            {children}
          </Canvas>
          <section className="beyond" ref={(el) => void (dom.beyond = el)} aria-label="Next section preview">
            {beyond}
          </section>
        </div>
        {flood && <div className="flood" ref={(el) => void (dom.flood = el)} aria-hidden="true" />}
        <div className="grain" aria-hidden="true" />
        <div className="opening">
          <h1 className="headline" ref={(el) => void (dom.headline = el)}>
            {headline}
          </h1>
          <p className="cue" ref={(el) => void (dom.cue = el)}>
            <span>Scroll</span>
            <i aria-hidden="true" />
          </p>
        </div>
        <p className="study-tag" aria-hidden="true">
          {name}
        </p>
      </div>
    </>
  )
}

export { PASS_AT }
