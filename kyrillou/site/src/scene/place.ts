import * as THREE from 'three'

// Placing 3D content over HTML boxes. The canvas is fixed and full-viewport, so CSS pixels from
// getBoundingClientRect() are canvas pixels. Everything is camera-relative, so it holds whatever
// pose the opening left the camera in.

const tanHalf = (cam: THREE.PerspectiveCamera) => Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
const euler = new THREE.Euler()
const v = new THREE.Vector3()

/** Depth at which `units` world units span `px` CSS pixels on a canvas `h` pixels tall. */
export const depthFor = (cam: THREE.PerspectiveCamera, units: number, px: number, h: number) => (units * h) / (2 * tanHalf(cam) * px)

/** Camera-space point at depth d that projects onto CSS pixel (x, y) of a w × h canvas. */
export function toCamera(out: THREE.Vector3, cam: THREE.PerspectiveCamera, x: number, y: number, d: number, w: number, h: number) {
  const k = (2 * d * tanHalf(cam)) / h
  return out.set((x - w / 2) * k, (h / 2 - y) * k, -d)
}

/** Turns g by yaw (its own vertical axis) then pitch, relative to the camera, and moves it so its local point `focus` lands on camera-space `at`. Allocation-free. */
export function pose(g: THREE.Object3D, cam: THREE.Camera, at: THREE.Vector3, focus: THREE.Vector3, yaw: number, pitch: number) {
  euler.set(pitch, yaw, 0, 'XYZ')
  g.quaternion.setFromEuler(euler).premultiply(cam.quaternion)
  g.position.copy(at).applyQuaternion(cam.quaternion).add(cam.position).sub(v.copy(focus).applyQuaternion(g.quaternion))
}

/** Puts a unit plane at camera depth d over the CSS-pixel rect (x, y, w, h) of a cw × ch canvas, facing the camera. */
export function cover(m: THREE.Object3D, cam: THREE.PerspectiveCamera, x: number, y: number, w: number, h: number, d: number, cw: number, ch: number) {
  toCamera(m.position, cam, x + w / 2, y + h / 2, d, cw, ch).applyQuaternion(cam.quaternion).add(cam.position)
  m.quaternion.copy(cam.quaternion)
  const k = (2 * d * tanHalf(cam)) / ch
  m.scale.set(w * k, h * k, 1)
}
