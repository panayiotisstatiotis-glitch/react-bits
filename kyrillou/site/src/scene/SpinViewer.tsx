import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { FRAMES } from '../content/frames.ts'
import { GeneratedFrame } from './GeneratedFrame.tsx'
import { inPin } from './rects.ts'
import { cover, depthFor, pose, toCamera } from './place.ts'
import { Pool } from './Pool.tsx'
import { KEY_STEP, RAD_PER_PX, releaseVelocity, stepSpin } from './spin.ts'

const FRAME = FRAMES[0]
const PIVOT = new THREE.Vector3(0, 0, -0.7) // halfway back along the temples, so it turns in place
const FIT = 2.05 // widest silhouette over a full turn: the diagonal of a 1.4 × 1.45 footprint
const PITCH = 6 * Math.PI / 180

/** Survives remounts (scrolling away and back keeps the angle). Read in useFrame, never React state. */
const spin = { angle: 0, velocity: 0, dragging: false }

/**
 * The first colourway is the model as generated (no tint). For the others the frame's shader
 * desaturates the baked colour and multiplies by this: the swatch scaled by 1 / the original
 * colourway's luminance, so the texture's light and dark pattern averages to the swatch (Blue reads
 * navy, Black reads black; keeping the texture's own luminance would turn Black grey).
 */
function tintFor(i: number) {
  if (i <= 0) return undefined
  const o = new THREE.Color(FRAME.colorways[0].hex)
  return new THREE.Color(FRAME.colorways[i].hex).multiplyScalar(1 / (0.2126 * o.r + 0.7152 * o.g + 0.0722 * o.b))
}

function show(el: HTMLElement, aria: boolean) {
  el.dataset.angle = spin.angle.toFixed(4)
  if (!aria) return
  const deg = Math.round(THREE.MathUtils.euclideanModulo(THREE.MathUtils.radToDeg(spin.angle), 360)) % 360
  el.setAttribute('aria-valuenow', String(deg))
  el.setAttribute('aria-valuetext', `${deg}°`)
}

/**
 * The 360° viewer in #view-360: the frame is drawn on the shared canvas, fitted to the HTML
 * .stage, which takes the input. While the pointer is down the frame turns 1:1 with it; on release
 * it coasts with the speed of the last 100 ms and decays (spin.ts). Arrow keys turn 15°
 * (role="slider"). touch-action: pan-y (CSS) keeps vertical page scrolling native.
 * `local`: the canvas is the stage itself (ViewerCanvas, reduced motion), rendered on demand;
 * `coast` off there, as a fling is motion the user did not directly make.
 */
export default function SpinViewer({ low, local = false, coast = true }: { low: boolean; local?: boolean; coast?: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const rig = useRef<THREE.Group>(null)
  const pool = useRef<THREE.Mesh>(null)
  const stage = useRef<HTMLElement | null>(null)
  const host = useRef<{ pin: Element; section: Element } | null>(null)
  const [tint, setTint] = useState<THREE.Color>()
  const v = useMemo(() => ({ at: new THREE.Vector3() }), [])

  useEffect(() => {
    const el = document.querySelector<HTMLElement>('#view-360 .stage')!
    const hint = document.querySelector<HTMLElement>('#view-360 .hint')
    const buttons = [...document.querySelectorAll<HTMLButtonElement>('#view-360 .swatch-buttons button')]
    stage.current = el
    host.current = { pin: el.parentElement!, section: document.getElementById('view-360')! }
    const attrs: Record<string, string> = { role: 'slider', tabindex: '0', 'aria-label': el.dataset.label ?? '', 'aria-valuemin': '0', 'aria-valuemax': '359' }
    for (const [k, val] of Object.entries(attrs)) el.setAttribute(k, val)
    show(el, true)
    setTint(tintFor(buttons.findIndex((b) => b.getAttribute('aria-pressed') === 'true')))

    let samples: { t: number; x: number }[] = []
    let lastX = 0
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return
      el.setPointerCapture(e.pointerId)
      spin.dragging = true
      spin.velocity = 0
      lastX = e.clientX
      samples = [{ t: e.timeStamp, x: e.clientX }]
      invalidate()
    }
    const move = (e: PointerEvent) => {
      if (!spin.dragging || e.clientX === lastX) return
      spin.angle += (e.clientX - lastX) * RAD_PER_PX
      lastX = e.clientX
      samples.push({ t: e.timeStamp, x: e.clientX })
      if (samples.length > 64) samples.shift()
      if (hint && !hint.hasAttribute('data-done')) hint.setAttribute('data-done', '') // the hint fades once you drag
      show(el, false)
      invalidate()
    }
    const up = (e: PointerEvent) => {
      if (!spin.dragging) return
      spin.dragging = false
      samples.push({ t: e.timeStamp, x: e.clientX })
      // A cancelled pointer (the browser took a vertical pan) gets no fling.
      spin.velocity = coast && e.type === 'pointerup' ? releaseVelocity(samples, e.timeStamp) : 0
      show(el, spin.velocity === 0)
      invalidate()
    }
    const key = (e: KeyboardEvent) => {
      const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
      if (!dir) return
      e.preventDefault()
      spin.velocity = 0
      spin.angle += dir * KEY_STEP
      show(el, true)
      invalidate()
    }
    const pick = (e: MouseEvent) => {
      const i = buttons.findIndex((b) => b.contains(e.target as Node))
      if (i < 0) return
      buttons.forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)))
      setTint(tintFor(i))
    }
    const group = buttons[0]?.parentElement
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('keydown', key)
    group?.addEventListener('click', pick)
    return () => {
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('keydown', key)
      group?.removeEventListener('click', pick)
      for (const k of [...Object.keys(attrs), 'aria-valuenow', 'aria-valuetext', 'data-angle']) el.removeAttribute(k)
      spin.dragging = false
      stage.current = null
    }
  }, [coast, invalidate])

  useFrame((_, dt) => {
    const g = rig.current
    const p = pool.current
    const el = stage.current
    if (!g || !p || !el) return
    if (!spin.dragging && spin.velocity !== 0) {
      const s = stepSpin(spin, dt) // allocates only while coasting (≤ 2 s after a flick)
      spin.angle = s.angle
      spin.velocity = s.velocity
      show(el, s.velocity === 0)
    }
    const W = size.width
    const H = size.height
    let x = 0
    let y = 0
    let w = W
    let h = H
    if (!local) {
      const r = inPin(el, host.current!.pin, host.current!.section)
      x = r.left
      y = r.top
      w = r.width
      h = r.height
    }
    g.visible = p.visible = y + h > 0 && y < H
    if (!g.visible) return
    const d = depthFor(camera, FIT, Math.min(w, h * 3) * 0.92, H)
    toCamera(v.at, camera, x + w / 2, y + h / 2, d, W, H)
    pose(g, camera, v.at, PIVOT, spin.angle, PITCH)
    cover(p, camera, x, y, w, h, d + 2.5, W, H) // the stage glows like a display case
  })

  return (
    <>
      <Pool ref={pool} />
      <group ref={rig} visible={false}>
        <Suspense fallback={null}>
          <GeneratedFrame id={FRAME.id} low={low} tint={tint} />
        </Suspense>
      </group>
    </>
  )
}
