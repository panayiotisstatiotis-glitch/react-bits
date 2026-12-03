import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ASSETS } from '../content/assets.ts'
import { FRAMES, type FrameId } from '../content/frames.ts'
import { GeneratedFrame } from './GeneratedFrame.tsx'
import { journey } from './journey.ts'
import { inPin, view } from './rects.ts'
import { cover, depthFor, pose, toCamera } from './place.ts'
import { Pool } from './Pool.tsx'
import { clamp01, easeInOut, easeOut, range } from './scroll.ts'

const N = FRAMES.length
const DEG = Math.PI / 180

/**
 * Per-frame cinematography, in frame space (front +z at z = 0, 1.4 wide, temples towards -z).
 * Macros stay on hinges, rivets, temples and acetate; they avoid the known model defects (panto's
 * inner rim lip, cat-eye's upper rim edge, aviator's lower-right lens edge).
 */
type Shot = {
  /** Macro: the detail the camera starts on, its slow drift, how the frame is turned and how close it is (units). */
  at: [number, number, number]
  drift: [number, number, number]
  yaw: number
  pitch: number
  dist: number
  /** Where the glasses sit in the portrait: centre x, centre y and width as shares of the portrait box, and the head's turn. */
  face: [number, number, number, number]
}
const SHOTS: Record<FrameId, Shot> = {
  panto: { at: [0.71, 0.115, -0.45], drift: [0, 0, -0.08], yaw: -75 * DEG, pitch: 30 * DEG, dist: 0.42, face: [0.5, 0.38, 0.51, 0] }, // temple grain
  line: { at: [-0.69, -0.02, -0.75], drift: [0, 0, -0.08], yaw: 75 * DEG, pitch: 10 * DEG, dist: 0.42, face: [0.49, 0.36, 0.53, 0] }, // gold into tortoise tips
  'cat-eye': { at: [0.7, 0.06, -0.65], drift: [0, 0, -0.08], yaw: -125 * DEG, pitch: 20 * DEG, dist: 0.45, face: [0.53, 0.37, 0.56, 0] }, // temple edge, from behind
  aviator: { at: [0, 0.2, -0.01], drift: [-0.06, 0, 0], yaw: 15 * DEG, pitch: 15 * DEG, dist: 0.45, face: [0.51, 0.34, 0.5, 0] }, // top bar and bridge
  round: { at: [0.62, 0, 0], drift: [-0.04, 0.01, 0], yaw: -30 * DEG, pitch: -5 * DEG, dist: 0.5, face: [0.53, 0.42, 0.53, 0] }, // rivet
  flex: { at: [-0.69, 0.11, -0.1], drift: [0, 0, -0.08], yaw: 105 * DEG, pitch: 40 * DEG, dist: 0.45, face: [0.49, 0.38, 0.54, 0] }, // hinge, from above
}

// Phases of one frame's share of the scroll (f in 0..1).
const REVEAL = [0.04, 0.14] // the veil lifts off the macro
const MACRO_END = 0.3
const PULL_END = 0.47 // pulled back to the full frame
const INFO = [0.42, 0.52] // the info panel follows the frame's arrival, overlapping its last moment
const ORBIT_END = 0.65
const LAND_END = 0.79 // settled on the portrait's glasses
const HIDE_AT = 0.8 // the portrait is in focus and covers it
const EXIT_AT = 0.93
const ORBIT = 12.5 * DEG // ±12.5° = the 25° orbit
const ORBIT_PITCH = 5 * DEG
const FIT = 1.7 // silhouette width (units) of a frame turned 12.5°
const FIT_PX = 1.15 // ...shown a little wider than the portrait box (the box is 4:5, the frame is wide)
const PIVOT = new THREE.Vector3(0, 0, -0.25)
const FRONT = new THREE.Vector3(0, 0, 0)

/** A DOM node whose opacity, rise (px) and blur (px) are written only when they change. */
export type Styled = { el: HTMLElement; o: number; y: number; b: number }
export const styled = (el: HTMLElement): Styled => ({ el, o: NaN, y: NaN, b: NaN })
export function look(s: Styled, o: number, y = 0, b = 0) {
  o = Math.round(o * 1000) / 1000
  y = Math.round(y * 10) / 10
  b = Math.round(b * 10) / 10
  if (o !== s.o) s.el.style.opacity = String((s.o = o))
  if (y !== s.y) s.el.style.transform = (s.y = y) ? `translate3d(0, ${y}px, 0)` : ''
  if (b !== s.b) s.el.style.filter = (s.b = b) ? `blur(${b}px)` : ''
}
export const clear = (s: Styled) => (s.el.style.opacity = s.el.style.transform = s.el.style.filter = s.el.style.pointerEvents = '')

type Dom = { section: HTMLElement; pin: Element; veil: Styled; chart: Styled; canvas: Styled; labels: Styled[]; infos: Styled[]; medias: Styled[] }

/**
 * The collections journey on the pinned stage (Collections.tsx). Per frame: a macro emerges from the
 * dark and racks into focus (Lead) → it pulls back into the portrait box with a slow 25° orbit while
 * the info panel enters as one container → the frame settles onto the portrait's glasses as the
 * portrait comes into focus over it, then both leave. The previous, current and next frames stay
 * loaded (so scrolling back one frame never waits); GeneratedFrame frees what leaves that window.
 */
export default function CollectionsScene({ low }: { low: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)
  const rig = useRef<THREE.Group>(null)
  const pool = useRef<THREE.Mesh>(null)
  const dom = useRef<Dom | null>(null)
  const [cur, setCur] = useState(0)
  const v = useMemo(() => ({ focus: new THREE.Vector3(), at: new THREE.Vector3(), tmp: new THREE.Vector3(), drift: new THREE.Vector3() }), [])
  const window3 = FRAMES.slice(Math.max(0, cur - 1), cur + 2)

  // Pre-warm the loader cache for the window, for this tier (a tier drop starts every load at once).
  useEffect(() => {
    for (const f of window3) useGLTF.preload(low ? ASSETS[f.id].modelLow : ASSETS[f.id].model, false, true)
  }, [cur, low]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const section = document.getElementById('collections')!
    const all = (sel: string) => [...section.querySelectorAll<HTMLElement>(sel)].map(styled)
    const d: Dom = {
      section,
      pin: section.querySelector('.pin')!,
      veil: styled(section.querySelector<HTMLElement>('.veil')!),
      chart: styled(section.querySelector<HTMLElement>('.chart')!),
      canvas: styled(gl.domElement),
      labels: all('.group-name'),
      infos: all('.info'),
      medias: all('.media'),
    }
    dom.current = d
    // Tabbing into a frame that is not on stage scrolls to it (its portrait and info), so focus is never invisible.
    const arts = [...section.querySelectorAll('article')]
    const onFocus = (e: FocusEvent) => {
      const j = arts.findIndex((a) => a.contains(e.target as Node))
      const f = journey.sections.collections.progress * N - j
      if (j < 0 || (f > INFO[1] && f <= 1)) return
      const top = section.getBoundingClientRect().top + scrollY
      scrollTo({ top: top + ((j + 0.86) / N) * (section.offsetHeight - innerHeight), behavior: 'instant' })
    }
    section.addEventListener('focusin', onFocus)
    return () => {
      section.removeEventListener('focusin', onFocus)
      ;[d.veil, d.chart, d.canvas, ...d.labels, ...d.infos, ...d.medias].forEach(clear)
      dom.current = null
    }
  }, [gl])

  useFrame(() => {
    const d = dom.current
    const g = rig.current
    const p = pool.current
    if (!d || !g || !p) return
    const t = journey.sections.collections.progress * N
    const j = Math.min(N - 1, Math.floor(t))
    if (j !== cur) setCur(j)
    const started = t > 0
    const f = started ? clamp01(t - j) : 0

    // HTML (Support): veil, eye chart, collection labels, info panels, portraits. The veil (fixed,
    // under the stage text) darkens the room as the stage comes up, then lifts off each macro.
    const entry = started ? 1 : range(1 - view(d.section).top / size.height, 0.2, 0.9)
    const down = j < N - 1 ? range(f, EXIT_AT, 1) : 0 // lights down as a frame leaves
    look(d.veil, started ? Math.max(1 - range(f, REVEAL[0], REVEAL[1]), down) : easeInOut(entry))
    look(d.chart, 1 - range(t, 0.02, 0.12))
    for (let k = 0; k < d.labels.length; k++) {
      const exit = k < d.labels.length - 1 ? range(t, 2 * k + 1.93, 2 * k + 2) : 0
      look(d.labels[k], range(t, 2 * k + 0.05, 2 * k + 0.15) * (1 - exit))
    }
    for (let k = 0; k < N; k++) {
      const fk = clamp01(t - k)
      const exit = k < N - 1 ? range(fk, EXIT_AT, 1) : 0
      const enter = range(fk, INFO[0], INFO[1])
      const info = d.infos[k]
      look(info, enter * (1 - exit), 12 * (1 - enter) - 12 * exit)
      const pe = info.o > 0.5 ? 'auto' : ''
      if (info.el.style.pointerEvents !== pe) info.el.style.pointerEvents = pe
      const shown = range(fk, 0.66, HIDE_AT) * (1 - exit)
      const focus = range(fk, 0.66, 0.82)
      look(d.medias[k], shown, 0, shown > 0 && focus < 1 ? 10 * (1 - easeOut(focus)) : 0)
    }
    // Rack focus as the macro emerges.
    const rack = range(f, REVEAL[0], 0.24)
    look(d.canvas, 1, 0, started && rack < 1 ? 10 * (1 - easeOut(rack)) : 0)

    // 3D (Lead), in front of the room's light pool.
    const W = size.width
    const H = size.height
    p.visible = started
    if (started) cover(p, camera, -0.02 * W, -0.02 * H, 1.04 * W, 1.04 * H, 12, W, H)
    g.visible = started && f > REVEAL[0] && f < HIDE_AT
    if (!g.visible) return
    const sh = SHOTS[FRAMES[j].id]
    const side = Math.sign(sh.yaw)
    const orbitYaw = side * ORBIT * (1 - 2 * range(f, MACRO_END, ORBIT_END))
    // macro: the detail at the centre of the screen, drifting slowly
    v.focus.fromArray(sh.at).addScaledVector(v.drift.fromArray(sh.drift), range(f, 0, MACRO_END))
    toCamera(v.at, camera, W / 2, H / 2, sh.dist * (low ? 1.4 : 1), W, H)
    let yaw = sh.yaw
    let pitch = sh.pitch
    if (f > MACRO_END) {
      const r = inPin(d.medias[j].el, d.pin, d.section)
      // pull back into the portrait box and orbit
      const e1 = easeInOut(range(f, MACRO_END, PULL_END))
      toCamera(v.tmp, camera, r.left + r.width / 2, r.top + r.height / 2, depthFor(camera, FIT, r.width * FIT_PX, H), W, H)
      v.at.lerp(v.tmp, e1)
      v.focus.lerp(PIVOT, e1)
      yaw = THREE.MathUtils.lerp(sh.yaw, orbitYaw, e1)
      pitch = THREE.MathUtils.lerp(sh.pitch, ORBIT_PITCH, e1)
      // land on the glasses in the portrait
      const e2 = easeInOut(range(f, ORBIT_END, LAND_END))
      if (e2 > 0) {
        const face = sh.face // x, y, width, head turn
        toCamera(v.tmp, camera, r.left + face[0] * r.width, r.top + face[1] * r.height, depthFor(camera, 1.4, face[2] * r.width, H), W, H)
        v.at.lerp(v.tmp, e2)
        v.focus.lerp(FRONT, e2)
        yaw = THREE.MathUtils.lerp(yaw, face[3], e2)
        pitch = THREE.MathUtils.lerp(pitch, 0, e2)
      }
    }
    pose(g, camera, v.at, v.focus, yaw, pitch)
  })

  return (
    <>
      <Pool ref={pool} />
      <group ref={rig} visible={false}>
        {window3.map((frame) => (
          <Suspense key={frame.id} fallback={null}>
            <GeneratedFrame id={frame.id} low={low} visible={frame === FRAMES[cur]} />
          </Suspense>
        ))}
      </group>
    </>
  )
}
