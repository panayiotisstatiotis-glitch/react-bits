import * as THREE from 'three'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Glasses, LENS_X, lensGeometry } from '../Glasses'
import { Stage, journey, PASS_AT } from '../Stage'
import { chartTextures, type ChartLine } from '../textures'
import { easeInOut, range } from '../scroll'
import { useFogClear } from './useFogClear'

const CHART_Z = -4
const MAGNIFY = 1.15
// The chart spells the shop's name down its first lines; the last lines are the collections index.
const LINES: ChartLine[] = [
  { text: 'K', size: 300, label: '6/60' },
  { text: 'Y R', size: 200, label: '6/36' },
  { text: 'I L L O U', size: 140, label: '6/24' },
  { text: 'SEE THE', size: 100, label: '6/18' },
  { text: 'DIFFERENCE', size: 76, label: '6/12' },
  { text: 'ΔΕΣ ΤΗ ΔΙΑΦΟΡΑ', size: 58, label: '6/9' },
  { text: 'OPTICAL · SUNGLASSES · KIDS', size: 44, label: '6/6', font: 'sans' },
  { text: 'NIKODIMOU MYLONA 24–28 · PAPHOS', size: 34, label: '6/5', font: 'sans' },
]
const INDEX_LINE_Y = 1653 / 2048 // where the index line sits on the chart, from the top

function useChart() {
  const [tex, setTex] = useState<ReturnType<typeof chartTextures> | null>(null)
  useEffect(() => {
    let done = false
    const draw = () => {
      if (done) return
      done = true
      setTex(chartTextures(LINES))
    }
    Promise.all([
      document.fonts.load('400 100px "Noto Serif Display"', 'ΔK'),
      document.fonts.load('500 30px Commissioner', 'OΔ'),
    ]).then(draw, draw)
    const t = setTimeout(draw, 2500) // never wait forever on fonts
    return () => clearTimeout(t)
  }, [])
  return tex
}

const stencil = (ref: number, func: THREE.StencilFunc) => ({
  stencilWrite: true,
  stencilRef: ref,
  stencilFunc: func,
  stencilFail: THREE.KeepStencilOp,
  stencilZFail: THREE.KeepStencilOp,
  stencilZPass: THREE.KeepStencilOp,
})

function Scene() {
  const group = useRef<THREE.Group>(null)
  const soft = useRef<THREE.Mesh>(null)
  const sharp = [useRef<THREE.Mesh>(null), useRef<THREE.Mesh>(null)]
  const fog = useFogClear()
  const tex = useChart()
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const size = useThree((s) => s.size)

  const { maskGeo, maskMats, plane } = useMemo(
    () => ({
      maskGeo: lensGeometry(),
      plane: new THREE.PlaneGeometry(1, 1),
      maskMats: [1, 2].map(
        (id) =>
          new THREE.MeshBasicMaterial({
            colorWrite: false,
            depthWrite: false,
            stencilWrite: true,
            stencilRef: id,
            stencilFunc: THREE.AlwaysStencilFunc,
            stencilZPass: THREE.ReplaceStencilOp,
          }),
      ),
    }),
    [],
  )

  const v = useMemo(() => ({ lens: new THREE.Vector3(), lensR: new THREE.Vector3() }), [])

  useFrame((state) => {
    const g = group.current
    if (!g || !tex) return
    g.rotation.y = journey.pointerX * 0.12
    g.rotation.x = -journey.pointerY * 0.07
    g.position.y = journey.reduced ? 0 : Math.sin(state.clock.elapsedTime * 0.6) * 0.012 * (1 - journey.dolly)
    g.visible = !journey.passed

    // Fit the chart to the opening view.
    const fovT = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const visH = 2 * (journey.startZ - CHART_Z) * fovT
    const visW = visH * (size.width / size.height)
    const h = Math.min(visH * 0.95, (visW * 0.94) / tex.aspect)
    const w = h * tex.aspect
    soft.current!.scale.set(w, h, 1)

    // Each lens shows a sharp, slightly magnified copy of the chart behind it.
    const lensNames = ['lens-left', 'lens-right']
    sharp.forEach((ref, i) => {
      const m = ref.current!
      if (journey.passed) {
        // Through the lens: the left copy becomes the whole, sharp world.
        ;(m.material as THREE.MeshBasicMaterial).stencilFunc = THREE.AlwaysStencilFunc
        m.visible = i === 0
        if (journey.reduced) {
          m.position.set(0, 0, CHART_Z)
          m.scale.set(w, h, 1)
        }
        return
      }
      ;(m.material as THREE.MeshBasicMaterial).stencilFunc = THREE.EqualStencilFunc
      m.visible = true
      const lensObj = g.getObjectByName(lensNames[i])
      if (!lensObj) return
      const lens = i === 0 ? v.lens : v.lensR
      lensObj.getWorldPosition(lens)
      const dz = lens.z - camera.position.z
      if (Math.abs(dz) < 1e-3) return
      const k = (CHART_Z - lens.z) / dz
      const px = lens.x + (lens.x - camera.position.x) * k
      const py = lens.y + (lens.y - camera.position.y) * k
      m.position.set(px * (1 - MAGNIFY), py * (1 - MAGNIFY), CHART_Z + 0.001)
      m.scale.set(w * MAGNIFY, h * MAGNIFY, 1)
    })
    soft.current!.visible = !journey.passed

    // Once through, glide down the chart to its smallest lines: the collections index.
    if (journey.passed && !journey.reduced) {
      const a = easeInOut(range(journey.p, PASS_AT + 0.02, 1))
      const idxY = h * MAGNIFY * (0.5 - INDEX_LINE_Y)
      const x = THREE.MathUtils.lerp(-LENS_X, sharp[0].current!.position.x, a)
      const y = THREE.MathUtils.lerp(0, idxY, a)
      // End where the index line fits the screen width (phones end a little further back).
      const lineW = w * MAGNIFY * 0.62
      const fit = (lineW * 1.12) / (2 * fovT * (size.width / size.height))
      const z = THREE.MathUtils.lerp(-0.05, CHART_Z + Math.max(3.1, fit), a)
      camera.position.set(x, y, z)
      camera.lookAt(x, y, z - 1)
    }
  })

  return (
    <>
      <color attach="background" args={['#0e0c0a']} />
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" color="#ffe2b8" intensity={2.6} position={[-3, 2.5, 3]} scale={[4, 2.5, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" color="#ffffff" intensity={1} position={[0, 4, 1]} rotation-x={Math.PI / 2} scale={[6, 2, 1]} />
        <Lightformer form="rect" color="#a8bbff" intensity={1.2} position={[4, 0.5, -2]} scale={[1, 4, 1]} target={[0, 0, 0]} />
      </Environment>
      {tex && (
        <>
          <mesh ref={soft} geometry={plane} position={[0, 0, CHART_Z]}>
            <meshBasicMaterial map={tex.soft} toneMapped={false} {...stencil(0, THREE.EqualStencilFunc)} />
          </mesh>
          {sharp.map((ref, i) => (
            <mesh key={i} ref={ref} geometry={plane}>
              <meshBasicMaterial map={tex.sharp} toneMapped={false} {...stencil(i + 1, THREE.EqualStencilFunc)} />
            </mesh>
          ))}
        </>
      )}
      <Glasses ref={group} lens="clear" fogMaterials={fog}>
        {/* Stencil windows: where the lenses are, the chart is in focus. */}
        <mesh geometry={maskGeo} material={maskMats[0]} position={[-LENS_X, 0, 0.002]} renderOrder={-10} />
        <mesh geometry={maskGeo} material={maskMats[1]} position={[LENS_X, 0, 0.002]} renderOrder={-10} />
      </Glasses>
    </>
  )
}

export function EyeChart() {
  return (
    <Stage
      name="B · Eye chart"
      className="concept-chart"
      stencil
      headline={
        <>
          See the difference.
          <span className="el" lang="el">Δες τη διαφορά.</span>
        </>
      }
      beyond={<p className="sr-only">Collections: Optical, Sunglasses, Kids</p>}
    >
      <Scene />
    </Stage>
  )
}
